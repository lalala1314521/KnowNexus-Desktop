"""Advisory plans and execution feedback. No step here dispatches a business tool."""
from __future__ import annotations

from typing import Literal

from pydantic import Field, model_validator

from app.services.agent_stream import ProtocolError
from app.services.agent_tools import Arguments


class Step(Arguments):
    title: str = Field(min_length=1, max_length=48, pattern=r"^[^\r\n\t]+$")
    status: Literal["pending", "in_progress", "completed", "skipped"]


class UpdatePlan(Arguments):
    steps: list[Step] = Field(min_length=1, max_length=8)
    reason: str = Field(default="", max_length=96, pattern=r"^[^\r\n\t]*$")

    @classmethod
    def tool_schema(cls):
        return {"type": "object", "required": ["steps"], "additionalProperties": False,
                "properties": {"steps": {"type": "array", "minItems": 1, "maxItems": 8,
                                         "items": {"type": "string", "maxLength": 49}},
                               "reason": {"type": "string", "maxLength": 96}}}

    @model_validator(mode="after")
    def check_steps(self):
        if (len({step.title for step in self.steps}) < len(self.steps)
                or sum(step.status == "in_progress" for step in self.steps) > 1):
            raise ValueError("步骤需唯一，同时只可有一项进行中。")
        return self


_AREAS = {
    "organize_current_note": "笔记",
    "read_annotations": "批注", "inspect_concept": "星图",
    "find_notes": "笔记", "read_note": "笔记", "find_spaces": "专题", "read_board": "白板",
    "list_operations": "操作记录", "search_web": "网络", "find_sources": "资料库",
    "read_source": "资料库", "source_versions": "资料库", "search_passages": "资料库",
}


def effect_areas(effects):
    areas = []
    for effect in effects:
        op = effect.get("op")
        if op in ("create_note", "patch_note", "organize_note", "attach_source") or effect.get("kind") == "note":
            areas.append("笔记")
        if op in ("create_space", "add_member", "remove_member"):
            areas.append("专题")
        if op in ("add_card", "add_asset", "patch_card"):
            areas.append("白板")
        if op == "attach_source" or effect.get("kind") == "source":
            areas.append("资料库")
    return list(dict.fromkeys(areas))


def tool_event(library, name, call_id, result, args):
    error = "助手给出的操作参数无效，请核对后重试。" if result.get("invalid_arguments") else result.get("error")
    status = "failed" if error else result.get("status", "read")
    label = library.tools[name][1].split("。")[0] if name in library.tools else "未开放的工具"
    action = {"committed": "已提交", "unchanged": "无需变更", "undone": "已撤销",
              "failed": "未完成"}.get(status, "已读取")
    event = {"type": "tool", "tool": name, "tool_name": name, "ok": not error,
             "text": f"{label} · {action}", "detail": error or name, "call_id": call_id,
             "status": status, "areas": [_AREAS[name]] if name in _AREAS else []}
    if status in ("failed", "unchanged") and name == "change_workspace":
        changes = args.get("changes")
        if isinstance(changes, list):
            event["areas"] = effect_areas(e for e in changes if isinstance(e, dict))
    elif status in ("committed", "undone"):
        receipt = next((r for r in library.task.report() if r["id"] == result["receipt_id"]), None)
        if receipt:
            event.update(summary=receipt["summary"], areas=library.last_areas)
    return event


class Progress:
    """Bound retries and extensions independently of model-declared completion."""
    def __init__(self, emit, public_text=str):
        self.emit = emit
        self.public_text = public_text
        self.steps = []
        self.version = 0
        self.updates = 0
        self.observed = set()
        self.attempts = {}
        self.failed = set()
        self.failed_writes = 0

    def expand(self, raw):
        if not isinstance(raw, str):
            return raw  # A5 structured clients
        prefix = raw[:1]
        status = {">": "in_progress", "+": "completed", "~": "skipped"}.get(prefix)
        title = (raw[1:] if status else raw).strip()
        if title.isdecimal():
            if len(title) != 1 or title not in "12345678" or int(title) > len(self.steps):
                raise ValueError("未知步骤")
            title = self.steps[int(title) - 1]["title"]
        return {"title": title, "status": status or "pending"}

    def update(self, args):
        self.updates += 1
        if self.updates > 9:
            raise ProtocolError("计划更新次数过多，已停止，请缩小任务范围。")
        if self.updates > 8:
            return self.feedback("计划更新已达上限，请使用当前结果继续或说明阻碍。")
        try:
            if isinstance(args.get("steps"), list):
                args = dict(args, steps=[self.expand(s) for s in args["steps"]])
            plan = UpdatePlan.model_validate(args)
            plan = UpdatePlan.model_validate({
                "steps": [dict(title=self.public_text(s.title), status=s.status) for s in plan.steps],
                "reason": self.public_text(plan.reason),
            })
        except ValueError:
            return self.feedback("计划未更新。请提供 1 至 8 个不重名的简短步骤，最多一项进行中。")
        steps = [s.model_dump() for s in plan.steps]
        if steps != self.steps:
            self.version += 1
            self.steps = steps
            self.emit({"type": "agent_plan", "steps": steps, "plan_version": self.version,
                       "text": plan.reason or ("执行计划" if self.version == 1 else "调整执行计划")})
        return {"plan_version": self.version}

    @property
    def extra_turns(self):
        # A plan alone cannot buy more inference. Reuse and failures don't count.
        return min(8, len(self.observed)) if len(self.steps) > 1 else 0

    def feedback(self, error, *, writing=False):
        hint = ("核对未提交原因及已有回执，仅在用户授权内纠正。遇到冲突或歧义请停止并询问。"
                if writing else "根据已有结果调整查询、改用其他工具或向用户说明缺少的信息。")
        self.emit({"type": "recovery", "text": "操作未提交，正在核对原因" if writing
                   else "请求未完成，正在评估其他做法"})
        return {"error": error, "recovery": hint}

    def check(self, identity, writing):
        if writing and self.failed_writes >= 2:
            raise ProtocolError("连续两次变更均未提交，缺少新的核对结果。请检查目标或参数后重试。")
        count = self.attempts.get(identity, 0) + 1
        self.attempts[identity] = count
        if count > 3:
            raise ProtocolError("相同请求未取得进展，已停止，请补充目标或缩小范围。")
        if count > 2 or (writing and identity in self.failed):
            return self.feedback("相同请求没有新依据，已跳过，勿原样重试。", writing=writing)
        return None

    def observe(self, identity, result, writing):
        if result.get("error"):
            if writing:
                self.failed_writes += 1
                self.failed.add(identity)
            result.update(self.feedback(result["error"], writing=writing))
        elif not writing or result.get("status") in ("committed", "undone"):
            self.failed_writes = 0
            self.observed.add(identity)
            for key in self.failed:
                self.attempts.pop(key, None)
            self.failed.clear()
            if writing:
                self.attempts.clear()
