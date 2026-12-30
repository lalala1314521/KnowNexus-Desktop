"""Durable task identity and commit fence. Never hold a database lock during inference."""
from __future__ import annotations

import json
import re
import time
from contextlib import closing, contextmanager

from app.config import config
from app.memory import database, generation_runtime
from app.services.action_history import ActionConflict, fingerprint
from app.services.agent_planning import UpdatePlan
from app.services.jobs import JobCancelled

_OWNER = generation_runtime.new_runtime_id()

# A task may be amended while an older worker is still reading. Keep only
# literal user messages from this revision chain, never history or tool text.
_STOP = re.compile(
    r"^(?:请)?(?:先)?(?:停下|停止|暂停|取消|算了|不用了|住手|别做了|停(?:[吧了]|$))"
    r"|^(?:请)?(?:先)?(?:别|不要|不用|无需|禁止|不)(?:再|继续)?(?:写入|保存|建|创建|新建|提交|执行|修改|改动|删除|添加|操作|做|写(?:笔记|了|$))"
    r"|^只(?:读$|回答|解释|给草稿|要草稿|核对)|^(?:stop|cancel|read.only|do not write)\b", re.I,
)
_REPLACE = re.compile(r"^(?:请)?(?:改为|改成|换成|换个任务|忽略之前|重新开始)|^instead\b", re.I)


def _write_instructions(question, amendments):
    active = [question]
    for text in amendments:
        # A clear stop or replacement fences earlier quotes. If the user
        # continues in the same message, keep its exact suffix (no splicing).
        start = 0
        for clause in re.finditer(r"[^，。；！,;!\n]+", text):
            value = clause[0].strip()
            if _STOP.search(value):
                active.clear()
                start = clause.end()
            elif _REPLACE.search(value):
                active.clear()
                start = clause.start()
        if tail := text[start:].strip("，。；！,;! \t\n"):
            active.append(text if start == 0 else tail)
    return tuple(active)


def _receipts(conn, task_id):
    return [dict(row) for row in conn.execute(
        """SELECT id,summary,undone_at FROM agent_action_receipts
           WHERE task_id=? OR undo_request IN (SELECT request_id FROM agent_runs WHERE task_id=?)
           ORDER BY rowid""", (task_id, task_id))]


def _report(rows):
    return [{"id": r["id"], "summary": r["summary"], "undone": r.get("undone_at") is not None}
            for r in rows]


def _goal_hash(question, scope, amendments, target):
    # Preserve the exact identity of pre-A8 tasks without a window locator.
    parts = [question, scope, amendments]
    if target is not None:
        parts.append(target)
    return fingerprint(parts)


def _interrupted(conn, thread, storage):
    # A later request, including a completed one, supersedes all older intentions.
    row = conn.execute("SELECT * FROM agent_runs WHERE thread_id=? ORDER BY rowid DESC LIMIT 1",
                       (thread,)).fetchone()
    if not row or not row["checkpoint_json"] or not storage[1]:
        return None
    if row["state"] != "interrupted" and not (
            row["state"] == "active" and generation_runtime.confirmed_exit(row["owner"])):
        return None
    try:
        saved = json.loads(row["checkpoint_json"])
        goal = saved["goal"]
        if (saved["format"] != 1 or saved["database"] != fingerprint(storage[:2])
                or not isinstance(goal, dict) or set(goal) - {"agent_target"} != {
                    "question", "amendments", "source_version_ids", "source_scope_id",
                    "web_search_enabled", "reasoning_effort"}
                or row["goal_hash"] != _goal_hash(goal["question"], goal["source_version_ids"]
                                                  or goal["source_scope_id"], goal["amendments"],
                                                  goal.get("agent_target"))
                or type(saved["version"]) is not int or saved["version"] < 0
                or (saved["pinned"] is not None and not isinstance(saved["pinned"], str))
                or not isinstance(saved["steps"], list)):
            return None
        if saved["steps"]:
            UpdatePlan.model_validate({"steps": saved["steps"]})
    except (ValueError, KeyError, TypeError):
        return None
    return row, saved


def resume_info(thread):
    if not (config.AGENT_ENABLED and config.AGENT_WRITES and thread):
        return None
    with database.storage_lock, closing(database.get_connection(load_vector=False)) as conn:
        item = _interrupted(conn, thread, database.storage_identity())
        if not item:
            return None
        row, saved = item
        return dict(**saved["goal"], thread_id=thread, agent_task_id=row["task_id"],
                    request_id=row["request_id"], steps=saved["steps"],
                    receipts=_report(_receipts(conn, row["task_id"])))


class Task:
    def __init__(self, task_id, request_id, thread, question, amendments, scope, active, storage,
                 *, resume_request_id=None, web=False, effort=None, target=None):
        self.id = task_id
        self.request = request_id
        self.thread = thread
        self.revision = len(amendments)
        self.hashes = [_goal_hash(question, scope, amendments[:i], target) for i in range(self.revision + 1)]
        self.instructions = _write_instructions(question, amendments)
        self.active = active
        self.storage = storage
        self.epoch = fingerprint(storage)
        self.receipts = []
        self.replayed = False
        self.resume = resume_request_id
        self.partial = False
        self.checkpoint = {
            "format": 1, "database": fingerprint(storage[:2]), "steps": [], "version": 0, "pinned": None,
            "goal": dict(question=question, amendments=amendments,
                         source_version_ids=scope if isinstance(scope, list) else None,
                         source_scope_id=scope if isinstance(scope, str) else None,
                         web_search_enabled=web, reasoning_effort=effort,
                         **({"agent_target": target} if target is not None else {})),
        }

    def save_progress(self, steps, version, pinned, connection):
        if self.replayed or (version, pinned) == (self.checkpoint["version"], self.checkpoint["pinned"]):
            return
        self.checkpoint.update(steps=steps, version=version, pinned=pinned)
        # Use the passive observer for this short metadata-only write. Its
        # data_version still detects every external commit across the update.
        with database.storage_lock, connection:
            self.check_storage()
            self.active()
            changed = connection.execute("""UPDATE agent_runs SET checkpoint_json=?
                WHERE request_id=? AND state='active' AND owner=? AND checkpoint_json IS NOT NULL""",
                (json.dumps(self.checkpoint, ensure_ascii=False), self.request, _OWNER))
            if not changed.rowcount:
                raise JobCancelled()

    def check_storage(self):
        if not self.storage[1] or database.storage_identity() != self.storage:
            raise ActionConflict("资料库已切换或恢复，请在当前库重新发起任务。")

    @contextmanager
    def transaction(self):
        with database.storage_lock:
            self.check_storage()
            self.active()
            with database.write_transaction() as conn:
                row = conn.execute("SELECT * FROM agent_runs WHERE request_id=?", (self.request,)).fetchone()
                if (not row or row["state"] != "active" or row["owner"] != _OWNER
                        or row["db_epoch"] != self.epoch or row["task_id"] != self.id):
                    raise ActionConflict("此任务已被替代，未执行操作。")
                yield conn
                if not config.AGENT_WRITES or not config.AGENT_ENABLED:
                    raise ActionConflict("助手写入已停用。")
                self.check_storage()
                self.active()

    def start(self):
        with database.storage_lock:
            self.check_storage()
            with database.write_transaction() as conn:
                self.active()
                if self.resume:
                    item = _interrupted(conn, self.thread, self.storage)
                    if (not item or item[0]["request_id"] != self.resume or item[0]["task_id"] != self.id
                            or item[1]["goal"] != self.checkpoint["goal"]):
                        raise ActionConflict("该任务已变化或已被接续，请刷新会话。")
                    self.checkpoint = item[1]
                prior = conn.execute(
                    "SELECT * FROM agent_runs WHERE task_id=? ORDER BY revision DESC,rowid DESC LIMIT 1",
                    (self.id,),
                ).fetchone()
                if prior and (prior["thread_id"] != self.thread or prior["revision"] > self.revision
                              or prior["goal_hash"] != self.hashes[prior["revision"]]):
                    raise ActionConflict("任务已更新或不属于本次请求，请刷新会话。")
                if (not self.resume and prior and prior["revision"] == self.revision
                        and prior["checkpoint_json"] and _interrupted(conn, self.thread, self.storage)):
                    raise ActionConflict("该任务保存了中断进度，请选择「继续未完成任务」。")
                if conn.execute("SELECT 1 FROM agent_runs WHERE request_id=?", (self.request,)).fetchone():
                    raise ActionConflict("该请求已处理，请在操作记录中核对。")
                old = conn.execute("SELECT * FROM agent_runs WHERE thread_id=? AND state='active'",
                                   (self.thread,)).fetchone()
                if old:
                    replaced = old["task_id"] == self.id and old["revision"] < self.revision
                    if not (old["owner"] == _OWNER and (replaced or old["db_epoch"] != self.epoch)
                            or generation_runtime.confirmed_exit(old["owner"])):
                        raise ActionConflict("会话仍有执行中的操作。")
                    conn.execute("UPDATE agent_runs SET state='interrupted' WHERE request_id=?", (old["request_id"],))
                conn.execute("UPDATE agent_runs SET checkpoint_json=NULL WHERE thread_id=? AND checkpoint_json IS NOT NULL",
                             (self.thread,))
                conn.execute("""INSERT INTO agent_runs
                    (request_id,task_id,thread_id,owner,db_epoch,revision,goal_hash,state,started_at,checkpoint_json)
                    VALUES (?,?,?,?,?,?,?,'active',?,?)""",
                    (self.request, self.id, self.thread, _OWNER, self.epoch, self.revision,
                     self.hashes[-1], int(time.time() * 1000), json.dumps(self.checkpoint, ensure_ascii=False)))
                self.receipts = _receipts(conn, self.id)
                self.replayed = bool(self.receipts and prior and prior["revision"] == self.revision and not self.resume)
                if self.replayed:
                    conn.execute("UPDATE agent_runs SET checkpoint_json=NULL WHERE request_id=?", (self.request,))

    @contextmanager
    def session(self):
        self.start()
        state = "interrupted"
        try:
            yield self
            self.active()
            if not self.partial:
                state = "completed"
        except JobCancelled:
            state = "cancelled"
            raise
        finally:
            with database.storage_lock:
                if self.storage == database.storage_identity():
                    with database.write_transaction() as conn:
                        conn.execute("""UPDATE agent_runs SET state=?,
                            checkpoint_json=CASE WHEN ?='interrupted' THEN checkpoint_json END
                            WHERE request_id=? AND owner=? AND state='active'""",
                            (state, state, self.request, _OWNER))

    def report(self):
        return _report(self.receipts)
