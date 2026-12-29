"""A1 uses isolated storage and deterministic providers, including broken streams."""
import asyncio
import json
import tempfile
import threading
import time
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from langchain_core.messages import AIMessage, AIMessageChunk, HumanMessage, ToolMessage

from app.config import config
from app.main import _manual_command
from app.memory.database import get_connection, init_db
from app.memory.repos import source_repo, source_scope_repo as scopes, workspace_repo
from app.services import agent_runtime as agent, jobs, knowledge
from app.services.agent_stream import ProtocolError
from app.services.agent_tools import Library
from app.services.token_budget import BudgetExceeded
from app.web.server import app


def chunk(text="", reason=None, **kwargs):
    return AIMessageChunk(content=text, response_metadata={"finish_reason": reason} if reason else {}, **kwargs)


def fragment(name, args, call_id="t1", index=0):
    return {"name": name, "args": args, "id": call_id, "index": index}


def call(name, args, call_id="t1"):
    return chunk(reason="tool_calls", tool_call_chunks=[fragment(name, json.dumps(args), call_id)])


class Script:
    def __init__(self, *steps):
        self.steps = iter(steps)
        self.requests = []
        self._tools = []

    def bind_tools(self, tools):
        self._tools = tools
        return self

    async def astream(self, messages):
        self.requests.append(messages)
        yield_from = next(self.steps)
        for item in yield_from:
            yield item


class AgentTests(unittest.TestCase):
    def setUp(self):
        tmp = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.object(config, "DATABASE_PATH", str(Path(tmp) / "library.db")))
        self.enterContext(patch.object(config, "AGENT_ENABLED", True))
        init_db()
        self.enterContext(patch.object(agent, "model_available", return_value=True))
        self.enterContext(patch.object(knowledge, "_active_model_descriptor", return_value=("test", "fake")))
        self.factory = self.enterContext(patch.object(knowledge, "get_llm"))
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    def document(self, name="计划", body="甲乙丙丁", previous=None):
        source = source_repo.get_or_create_source(canonical_key=name, title=name, source_type="text")
        version = source_repo.create_version(source_id=source["id"], content_hash=body,
                                             parsed_content=body, parse_status="ready")
        conn = get_connection()
        try:
            conn.execute("UPDATE source_documents SET current_version_id=? WHERE id=?", (version["id"], source["id"]))
            if previous:
                conn.execute("UPDATE source_versions SET parent_version_id=? WHERE id=?", (previous, version["id"]))
            conn.commit()
        finally:
            conn.close()
        return version

    def ask(self, model, question="测试", **kwargs):
        self.factory.return_value = model
        return agent.answer_question(question, agent_mode=True, **kwargs)

    def test_free_text_never_forces_tools_or_freezes_library(self):
        model = Script([chunk("先回答"), chunk("。", "stop")])
        tokens = []
        with patch.object(scopes, "create_all_latest_scope", side_effect=AssertionError):
            result = self.ask(model, "把这句话翻译成英文", on_token=tokens.append, thread_id="free")
        self.assertEqual("".join(tokens), result["answer"])
        self.assertIsNone(result["source_scope_id"])
        self.assertFalse(result["has_sources"])
        self.assertNotIn("search_web", str(model._tools))
        self.assertNotIn("create_note", str(model._tools))
        self.assertFalse(_manual_command("列出所有笔记"))
        self.assertTrue(_manual_command("/open graphid"))

    def test_read_after_observation_and_followup_pins_once(self):
        v = self.document()
        self.ask(Script([chunk("前轮约定", "stop")]), thread_id="thread")
        model = Script([call("find_sources", {})],
                       [call("read_source", {"source_version_id": v["id"], "start": 1, "length": 2}, "t2")],
                       [chunk("乙丙 [1]", "stop")])
        events = []
        with patch.object(scopes, "create_all_latest_scope", wraps=scopes.create_all_latest_scope) as freeze:
            result = self.ask(model, thread_id="thread", on_event=events.append)
            freeze.assert_called_once()
        self.assertIn(v["id"], model.requests[1][-1].content)
        self.assertEqual([e["tool"] for e in events if "tool" in e], ["find_sources", "read_source"])
        source = result["sources"][0]
        self.assertEqual((source["snippet"], source["locator"]["char_start"], source["locator"]["char_end"]),
                         ("乙丙", 1, 3))
        follow = Script([chunk("好的", "stop")])
        self.ask(follow, thread_id="thread", source_scope_id=result["source_scope_id"])
        self.assertIn("前轮约定", str(follow.requests))
        self.assertIn("乙丙", str(follow.requests))
        with self.assertRaises(scopes.ScopeError):
            self.ask(follow, thread_id="thread", source_version_ids=[])

    def test_fragment_interleaving_resets_preamble_and_counts_usage_once(self):
        def counts():
            return chunk(usage_metadata={"input_tokens": 6, "output_tokens": 2, "total_tokens": 8})
        model = Script([
            chunk("让我看看", tool_call_chunks=[fragment("find_notes", '{"query":'), fragment("find_spaces", "{", "t2", 1)]),
            chunk(reason="tool_calls", tool_call_chunks=[fragment(None, "}", None, 1), fragment(None, '"甲"}', None)]),
            counts(), counts(),
        ], [chunk("<thi"), chunk("nk>说明</think>结果", "stop"), counts()])
        tokens, reasoning = [], []
        result = self.ask(model, on_token=tokens.append, on_reasoning=reasoning.append, on_reset=tokens.clear)
        self.assertEqual("".join(tokens), "结果")
        self.assertEqual("".join(reasoning), "说明")
        self.assertEqual(result["context_usage"]["total_tokens"], 16)
        self.assertEqual(result["context_usage"]["context_tokens"], 8)
        self.assertEqual([m.tool_call_id for m in model.requests[1] if isinstance(m, ToolMessage)], ["t1", "t2"])

    def test_incomplete_or_duplicate_never_dispatch(self):
        one = fragment("find_notes", "{}")
        with patch.object(Library, "call") as dispatch:
            for part in [chunk(tool_call_chunks=[one]), chunk(reason="length", tool_call_chunks=[one]),
                         chunk(reason="tool_calls", tool_call_chunks=[fragment("find_notes", '{"q":')]),
                         chunk(reason="tool_calls", tool_call_chunks=[one, fragment("find_notes", "{}", "t1", 1)]),
                         chunk(reason="tool_calls")]:
                with self.subTest(part=part), self.assertRaises(ProtocolError):
                    self.ask(Script([part]))
            self.ask(Script([chunk('{"name":"find_notes","args":{}}', "stop")]))
            dispatch.assert_not_called()

    def test_focus_and_empty_scope_cannot_expand(self):
        v = self.document()
        focus = {"quote": "甲乙", "source_version_id": v["id"], "char_start": 0}
        model = Script([chunk("解释", "stop")])
        result = self.ask(model, focus=focus, source_version_ids=[v["id"]])
        self.assertEqual(result["sources"][0]["snippet"], "甲乙")
        self.assertFalse(model._tools)
        self.assertNotIn("丙丁", str(model.requests))
        with self.assertRaises(scopes.ScopeError):
            self.ask(model, focus=focus, source_version_ids=[])
        with self.assertRaises(ProtocolError):
            self.ask(Script([call("read_source", {"source_version_id": v["id"]})]), source_version_ids=[])

    def test_history_absent_after_truncation(self):
        result = self.ask(Script([chunk("截断残片", "length")]), thread_id="partial")
        self.assertTrue(result["partial"])
        model = Script([chunk("完成", "stop")])
        self.ask(model, thread_id="partial")
        self.assertNotIn("截断残片", str(model.requests))

    def test_focus_promotes_lazy_thread_but_is_not_added_to_history(self):
        v = self.document()
        focus = {"quote": "乙丙", "source_version_id": v["id"]}
        self.ask(Script([chunk("之前的回答", "stop")]), thread_id="pinned")
        focused = Script([chunk("选区专用", "stop")])
        result = self.ask(focused, thread_id="pinned", focus=focus)
        self.assertNotIn("之前的回答", str(focused.requests))
        self.assertTrue(result["source_scope_id"])
        follow = Script([chunk("追问", "stop")])
        self.ask(follow, thread_id="pinned", source_scope_id=result["source_scope_id"])
        self.assertIn("之前的回答", str(follow.requests))
        self.assertNotIn("选区专用", str(follow.requests))
        resumed = self.ask(Script([chunk("重连", "stop")]), thread_id="pinned")
        self.assertEqual(resumed["source_scope_id"], result["source_scope_id"])
        self.ask(Script([chunk("单文档", "stop")]), thread_id="fixed", source_version_ids=[v["id"]])
        other = self.document("其他资料")
        with self.assertRaises(scopes.ScopeError):
            self.ask(Script(), thread_id="fixed", source_version_ids=[other["id"]],
                     focus=dict(focus, source_version_id=other["id"]))

    def test_cancel_at_commit_rolls_back_pin_and_answer(self):
        key = scopes.bind_ask_thread_scope("commit", agent.LAZY_LIBRARY)
        knowledge._remember_ask_turn(key, "旧问题", "上一轮")
        with self.assertRaises(jobs.JobCancelled):
            knowledge._remember_ask_turn(
                key, "已取消", "迟到的回答", pin=("commit", agent.LAZY_LIBRARY, "new"),
                check_active=lambda: self._cancel(),
            )
        self.assertEqual(scopes.bind_ask_thread_scope("commit", agent.LAZY_LIBRARY), key)
        history, count = knowledge._conversation_context_with_count(key)
        self.assertEqual(count, 1)
        self.assertIn("上一轮", history)

    @staticmethod
    def _cancel():
        raise jobs.JobCancelled()

    def test_anthropic_no_argument_tool_block_dispatches_once(self):
        from app.services.anthropic_adapter import _AnthropicStreamState

        state = _AnthropicStreamState(secret="test")
        pieces = []
        for event in [
            {"type": "message_start", "message": {"role": "assistant", "usage": {"input_tokens": 40}}},
            {"type": "content_block_start", "index": 0, "content_block": {
                "type": "tool_use", "id": "call_1", "name": "find_spaces", "input": {},
            }},
            {"type": "content_block_stop", "index": 0},
            {"type": "message_delta", "delta": {"stop_reason": "tool_use"}, "usage": {"output_tokens": 10}},
            {"type": "message_stop"},
        ]:
            pieces.extend(state.feed_line("data: " + json.dumps(event)))
            pieces.extend(state.feed_line(""))
        pieces.extend(state.finish())
        model = Script(pieces, [chunk("完成", "stop")])
        self.ask(model)
        self.assertEqual(len(model.requests), 2)
        self.assertEqual(model.requests[1][-2].tool_calls[0]["args"], {})
        self.assertEqual(model.requests[1][-1].tool_call_id, "call_1")

    def test_versions_and_workspace_boundaries(self):
        old = self.document()
        new = self.document(body="新版", previous=old["id"])
        library = Library(enabled=True, ids=[old["id"]], scope_id=None, workspace=True, web=False)
        rows = library.call("source_versions", {"source_id": old["source_id"]})["items"]
        self.assertEqual({r["source_version_id"]: r["readable"] for r in rows}, {old["id"]: 1, new["id"]: 0})
        self.assertIn("error", library.call("read_source", {"source_version_id": new["id"]}))
        self.assertIn("error", library.call("read_source", {"source_version_id": old["id"], "length": True}))
        self.assertIn("error", library.call("find_notes", {}))
        self.assertIn("error", library.call("find_sources", {"source_scope_id": "fake"}))
        self.assertIn("error", library.call("search_web", {"query": "hi"}))

    def test_cursor_is_bound_to_tool_and_query_and_exact_topic(self):
        lib = Library(enabled=True, ids=None, scope_id=None, workspace=True, web=False)
        for i in range(13):
            note = workspace_repo.create_standalone_note("笔记内容", title=f"清单{i}")
        space = workspace_repo.create_space("某专题")
        workspace_repo.replace_space_items(space["id"], [{"item_type": "note", "item_id": note["id"]}])
        page = lib.call("find_notes", {"query": "清单"})
        cursor = page["next_cursor"]
        self.assertTrue(cursor)
        self.assertIn("error", lib.call("find_spaces", {"cursor": cursor, "query": "清单"}))
        self.assertIn("error", lib.call("find_notes", {"cursor": cursor, "query": "其他"}))
        tail = lib.call("find_notes", {"cursor": cursor, "query": "清单"})
        self.assertTrue(tail["exhausted"])
        self.assertEqual(len({r["note_id"] for r in page["items"] + tail["items"]}), 13)
        member = lib.call("find_notes", {"space_id": space["id"]})["items"]
        self.assertEqual([r["note_id"] for r in member], [note["id"]])
        self.assertEqual(lib.call("read_note", {"note_id": note["id"], "length": 2})["next_start"], 2)
        self.assertIsNone(lib.scope_id)

    def test_compaction_keeps_latest_tool_group_and_goal(self):
        goal = HumanMessage(content="改为只读")
        history, pairs = [HumanMessage(content="记忆")], [[1, 2], [3, 4]]
        with patch.object(agent, "check_messages", side_effect=[BudgetExceeded(), BudgetExceeded(), 22]):
            messages, _ = agent._fit(None, [goal, goal], history, pairs)
        self.assertEqual(messages, [goal, goal, 3, 4])

    def test_openai_compatible_tool_reasoning_round_trip(self):
        from app.services.agent_providers import CompatibleAgentChat
        model = CompatibleAgentChat(api_key="test", model="test", base_url="http://127.0.0.1:1/v1")
        event = {"choices": [{"delta": {"role": "assistant", "reasoning_content": "公开字段"}}]}
        out = model._convert_chunk_to_generation_chunk(event, AIMessageChunk, {})
        assistant = AIMessage(content="", additional_kwargs=out.message.additional_kwargs,
                              tool_calls=[{"id": "a", "name": "find_notes", "args": {}}])
        payload = model._get_request_payload([assistant, ToolMessage(content="{}", tool_call_id="a")])
        self.assertEqual(payload["messages"][0]["reasoning_content"], "公开字段")

    def test_minimax_requests_stream_usage_without_changing_other_endpoints(self):
        from app.services.llm import build_llm
        for url, expected in [("https://api.minimax.cn/v1", True), ("http://127.0.0.1:11434/v1", False)]:
            model = build_llm("openai_compatible", "DeepSeek-Flash", "test", url, agent=True)
            self.assertEqual(bool(model.stream_usage), expected)

    def test_disabled_agent_never_silently_converts_a_task_to_a_search(self):
        with patch.object(config, "AGENT_ENABLED", False), patch.object(knowledge, "answer_question") as fallback:
            with self.assertRaisesRegex(ProtocolError, "停用"):
                self.ask(Script(), question="读取笔记")
            self.factory.assert_not_called()
            fallback.assert_not_called()
            agent.answer_question("旧客户端", use_database=False)
            fallback.assert_called_once()

    def test_cancel_and_amend_http_isolate_late_response(self):
        started, closed = threading.Event(), threading.Event()

        class Slow(Script):
            async def astream(self, messages):
                started.set()
                try:
                    await asyncio.Event().wait()
                finally:
                    closed.set()
                yield call("find_sources", {})

        replacement = Script([chunk("新答复", "stop")])
        self.factory.side_effect = [Slow(), replacement]
        data = {"thread_id": "replace", "question": "旧目标", "agent_mode": True, "request_id": "a1old"}
        with patch.object(scopes, "create_all_latest_scope", side_effect=AssertionError):
            job = self.client.post("/api/v1/ask/async", json=data).json()["data"]
            self.assertTrue(started.wait(3))
            # Simulate a lost client cancellation. A concurrent unrelated task
            # cannot steal the thread, an amendment must fence the old worker.
            unrelated = dict(data, request_id="another", question="无关任务")
            self.assertEqual(self.client.post("/api/v1/ask/async", json=unrelated).status_code, 409)
            updated = dict(data, request_id="a1new", amendments=["改为新目标"])
            response = self.client.post("/api/v1/ask/async", json=updated).json()["data"]
            self.assertTrue(closed.wait(2))
            self.assertEqual(self.client.post("/api/v1/ask/async", json=dict(updated, amendments=["其他"])).status_code, 409)
            self.assertEqual(self.client.post("/api/v1/ask", json=dict(updated, amendments=[" "])).status_code, 422)
            deadline = time.monotonic() + 4
            while time.monotonic() < deadline:
                snap = jobs.get_job(response["id"])
                if snap["status"] == "done":
                    break
                time.sleep(.03)
            self.assertEqual(jobs.get_job(job["id"])["status"], "cancelled")
            self.assertEqual(snap["result"]["answer"], "新答复")
            self.assertEqual(snap["result"]["turn_count"], 1)
            self.assertIn("改为新目标", str(replacement.requests))
