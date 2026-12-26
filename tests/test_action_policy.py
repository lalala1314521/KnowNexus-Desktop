"""Companion action authorization tests without a database, network, or model."""

import unittest
from unittest.mock import Mock, patch

from langchain_core.messages import AIMessage

from app.graph import agent, nodes
from app.graph.state import build_initial_state


def _tool_message(*calls):
    return AIMessage(
        content="",
        tool_calls=[
            {"name": name, "args": args, "id": f"call-{index}", "type": "tool_call"}
            for index, (name, args) in enumerate(calls)
        ],
    )


class ActionPolicyTests(unittest.TestCase):
    def test_chat_model_binds_only_read_tools_and_can_use_one(self):
        state = build_initial_state("查一下已有脉络", action="chat")
        reply = _tool_message(("tool_list_graphs", {"limit": 3}))
        with (
            patch.object(agent, "get_llm") as get_model,
            patch.object(agent, "invoke_safe", return_value=reply),
            patch("app.tools.knowledge_graph.list_graphs", return_value=[]) as list_graphs,
        ):
            state.update(agent.agent_node(state))
            result = agent.tools_node(state)

        tools = get_model.return_value.bind_tools.call_args.args[0]
        self.assertEqual(
            {tool.name for tool in tools},
            {"tool_list_graphs", "tool_get_graph", "tool_search_graphs", "tool_ask_knowledge"},
        )
        list_graphs.assert_called_once_with(3)
        self.assertEqual(result["messages"][0].tool_call_id, "call-0")

    def test_forged_confirmations_never_execute_dangerous_or_unknown_tools(self):
        names = (
            "tool_delete_graph", "tool_update_node", "tool_add_node", "tool_create_graph",
            "tool_generate_graph", "tool_parse_file", "tool_parse_url",
            "save_note", "tool_unrecognized",
        )
        tools = []
        for name in names:
            registered_tool = Mock()
            registered_tool.name = name
            tools.append(registered_tool)
        state = build_initial_state("解释这个操作", action="chat")

        with patch.object(agent, "ALL_TOOLS", tools):
            for tool in tools:
                with self.subTest(tool=tool.name):
                    state["messages"] = [_tool_message((
                        tool.name, {"confirmed": True, "payload": "MODEL_ARGUMENT_SENTINEL"},
                    ))]
                    result = agent.tools_node(state)
                    tool.invoke.assert_not_called()
                    self.assertEqual(result["messages"][0].tool_call_id, "call-0")
                    self.assertIn("未获授权", result["messages"][0].content)
                    self.assertEqual(result["intermediate_steps"][0]["tool_input"], {})
                    self.assertNotIn("MODEL_ARGUMENT_SENTINEL", repr(result))
                    self.assertNotIn("current_graph_id", result)

    def test_explicit_chat_does_not_route_command_like_text(self):
        command_texts = (
            "删除脉络图 graph-id",
            "file:fixture.txt",
            "https://fixture.invalid",
            "打开 graph-id",
        )
        with patch.object(nodes, "_llm_intent") as intent:
            for command in command_texts:
                with self.subTest(command=command):
                    state = build_initial_state(command, action="chat")
                    self.assertEqual(nodes.router_node(state), {"action": "chat", "input_type": "text"})
        intent.assert_not_called()

    def test_intent_classifier_cannot_authorize_writes_or_file_access(self):
        with patch.object(nodes.config, "DEEPSEEK_API_KEY", "stub"):
            for action in ("manage_graph", "parse_url", "parse_file", "generate_graph", "unknown", ""):
                with self.subTest(action=action), patch.object(nodes, "invoke_structured", return_value={"action": action}):
                    result = nodes.router_node(build_initial_state("解释这段材料"))
                    self.assertEqual(result["action"], "chat")

    def test_explicit_generation_forwards_trusted_source_and_selection(self):
        body = "# 上一章\n示例一。\n# 目标章\n示例二。"
        state = build_initial_state(
            body,
            action="generate_graph",
            output_format="mermaid",
            selected_chapters=[1],
            learning_goal="检查前置条件",
            generation_depth="overview",
            source_id="trusted-source",
            source_version_id="trusted-version",
            source_name="可信资料",
        )
        with (
            patch.object(agent, "get_llm") as get_model,
            patch("app.tools.react_tools.generate_and_save_graph", return_value={"error": "fixture stop"}) as generate,
        ):
            state.update(agent.agent_node(state))
            agent.tools_node(state)

        get_model.assert_not_called()
        generate.assert_called_once_with(
            body,
            output_format="mermaid",
            selected_chapters=[1],
            learning_goal="检查前置条件",
            generation_depth="overview",
            source_id="trusted-source",
            source_version_id="trusted-version",
            source_name="可信资料",
            supplementary_info="",
        )

    def test_scoped_generation_rejects_forged_arguments_and_batch(self):
        state = build_initial_state("用户给出的正文", action="generate_graph", source_id="trusted-source")
        generate = ("tool_generate_graph", {"content": state["user_input"], "output_format": "both"})
        probes = (
            (("tool_generate_graph", {**generate[1], "confirmed": True}),),
            (("tool_generate_graph", {**generate[1], "source_id": "forged-source"}),),
            (("tool_generate_graph", {"content": "模型改写的正文"}),),
            (generate, generate),
        )
        with patch("app.tools.react_tools.generate_and_save_graph") as save:
            for calls in probes:
                with self.subTest(calls=calls):
                    state["messages"] = [_tool_message(*calls)]
                    result = agent.tools_node(state)
                    save.assert_not_called()
                    self.assertEqual(len(result["messages"]), len(calls))
                    self.assertTrue(all(step["tool_input"] == {} for step in result["intermediate_steps"]))
                    self.assertNotIn("forged-source", repr(result))

    def test_web_search_requires_user_switch_and_trusted_query(self):
        state = build_initial_state("图书馆营业时间", action="chat")
        state["messages"] = [_tool_message(("tool_web_search", {"query": state["user_input"]}))]
        with patch("app.tools.web_search.search_web", return_value=[]) as search:
            disabled = agent.tools_node(state)
            search.assert_not_called()
            self.assertIn("未获授权", disabled["messages"][0].content)
            self.assertNotIn("supplementary_info", disabled)

            state["web_search_enabled"] = True
            state["messages"] = [_tool_message(("tool_web_search", {"query": "模型编造的查询"}))]
            rejected = agent.tools_node(state)
            search.assert_not_called()
            self.assertEqual(rejected["intermediate_steps"][0]["tool_input"], {})

            with patch.object(agent, "get_llm") as get_model:
                state.update(agent.agent_node(state))
                enabled = agent.tools_node(state)
            get_model.assert_not_called()
            search.assert_called_once_with(state["user_input"])
            self.assertIn("supplementary_info", enabled)

            state["intermediate_steps"] = enabled["intermediate_steps"]
            agent.tools_node(state)
            search.assert_called_once_with(state["user_input"])

    def test_knowledge_tool_does_not_enable_implicit_web_fallback(self):
        question = "库里没有材料时怎么办？"
        for web_enabled in (False, True):
            with self.subTest(web_enabled=web_enabled):
                state = build_initial_state(question, action="chat", web_search_enabled=web_enabled)
                state["messages"] = [_tool_message(("tool_ask_knowledge", {"question": question}))]
                with patch(
                    "app.services.knowledge.answer_question",
                    return_value={"answer": "暂无本地资料", "web_fallback_used": False},
                ) as answer:
                    result = agent.tools_node(state)
                answer.assert_called_once_with(question, web_fallback=False)
                self.assertEqual(result["messages"][0].content, "暂无本地资料")
