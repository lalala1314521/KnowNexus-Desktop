"""Grounding and QA boundaries, offline with an isolated history store."""
from pathlib import Path
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from app.config import config
from app.memory.database import init_db
from app.services import knowledge, longtext
from app.services.evidence_context import Sentences, restore_points, restore_single_contract


def grounded(body, quotes, claim, base=0):
    return {
        "text": claim, "evidence": quotes,
        "spans": [{"start": body.index(q) + base, "end": body.index(q) + base + len(q),
                   "quote": q} for q in quotes],
    }


class GroundingTests(unittest.TestCase):
    def test_conditional_pair_and_decimal_preserve_global_offsets(self):
        text = "背景。浓度降至0.15毫克。只有复检合格，才允许解除限制。另有安排。"
        anchor = grounded(text, ["允许解除限制"], "允许解除限制", 517)
        point, = restore_points([anchor], [], text, 517)
        span, = point["spans"]
        self.assertEqual(point["text"], "只有复检合格，才允许解除限制。")
        self.assertEqual(text[span["start"] - 517:span["end"] - 517], point["text"])
        self.assertEqual(len(Sentences.split(text).starts), 4)

    def test_causal_paraphrase_and_missing_modality_use_the_actual_words(self):
        text = "雨水增加。土壤湿度通常上升。"
        for quote, claim in [(text, "雨水增加导致土壤湿度上升"), ("土壤湿度通常上升。", "湿度上升")]:
            with self.subTest(claim=claim):
                point, = restore_points([grounded(text, [quote], claim)], [], text)
                self.assertEqual(point["text"], quote)
                self.assertNotIn("导致", point["text"])

    def test_reversed_anchors_only_bridge_linked_sentences(self):
        text = "前言。检测时没有空白组。这意味着不能直接归因。下一条。"
        anchors = grounded(text, ["不能直接归因", "没有空白组"], "存在因果")
        point, = restore_points([anchors], [], text)
        self.assertEqual(point["text"], "检测时没有空白组。这意味着不能直接归因。")
        self.assertEqual(len(point["spans"]), 1)
        disjoint = grounded(text, ["前言。", "下一条。"], "两个标题")
        self.assertEqual(restore_points([disjoint], [], text), [disjoint])

    def test_paragraph_and_oversize_boundaries_do_not_pull_in_neighbors(self):
        for text in ("甲方案有预算。\n因此应复查。", "甲" * 350 + "。因此应复查。"):
            point, = restore_points([grounded(text, ["应复查"], "应复查")], [], text)
            self.assertEqual(point["text"], "因此应复查。")

    def test_continuous_anchor_can_span_sentences_without_growing_into_next_topic(self):
        text = "现场暂未供电。因此控制台不能启动。办公室正常运行。"
        point, = restore_points([grounded(text, ["未供电。因此控制台"], "可启动")], [], text)
        self.assertEqual(point["text"], "现场暂未供电。因此控制台不能启动。")

    def test_invalid_or_ambiguous_short_evidence_is_not_repaired_by_guessing(self):
        for evidence in (["是甲"], ["是甲。", "不存在的内容"], ["是甲。", "是乙。", "缺失"]):
            contract = {"key_points": [{"id": "a", "text": "结论", "evidence": evidence}]}
            self.assertIs(restore_single_contract(contract, "是甲。是甲。是乙。"), contract)

    def test_short_contract_keeps_existing_id_and_adds_only_locatable_node_evidence(self):
        text = "这个实验不保证成功。预检需要单独申请。"
        contract = {
            "key_points": [{"id": "a", "text": "保证成功", "evidence": ["保证成功"]}],
            "nodes": [{"label": "预检", "note": "自动通过", "evidence": "预检需要单独申请。"},
                      {"label": "无关", "note": "永远成立", "evidence": "预检需要单独申请。"}],
        }
        one, two = restore_single_contract(contract, text)["key_points"]
        self.assertEqual((one["id"], one["text"]), ("a", "这个实验不保证成功。"))
        self.assertEqual(two["text"], "预检需要单独申请。")
        self.assertNotEqual(one["id"], two["id"])
        self.assertEqual(contract["key_points"][0]["text"], "保证成功")

    def test_directory_requires_real_titles_and_preserves_newlines(self):
        text = "\n目录\r\n一、设计\r\n二、实现\r\n附录：注释\n"
        labels = [{"label": "设计"}, {"label": "实现"}]
        result, = restore_points([], labels, text)
        self.assertEqual(result["text"], "一、设计\r\n二、实现\r\n附录：注释")
        self.assertFalse(restore_points([], labels[:1], text))
        self.assertFalse(restore_points([], labels, text + "另有正文。"))

    def test_misplaced_verbatim_statement_cannot_override_its_own_evidence(self):
        text = "一组的预算还有剩余。二组的预算已经耗尽。"
        result, = restore_points([grounded(text, ["一组的预算还有剩余。"], "二组的预算已经耗尽")], [], text)
        self.assertEqual(result["text"], "一组的预算还有剩余。")

    def test_only_fabricated_concepts_cannot_pass_as_complete(self):
        model = SimpleNamespace(context_window=16384, max_tokens=2048)
        payload = [([{"label": "虚构对象", "evidence": ["伪引文"]}], [], "", [])]
        with patch.object(longtext, "_parallel_extract_payloads", return_value=payload), \
             patch.object(longtext, "invoke_structured", return_value={}), \
             patch.object(longtext, "embed_texts_detailed", return_value={"semantic_available": False, "backend": "off"}):
            result = longtext.map_reduce("样本的测量值保持稳定。", llm=model)
        self.assertEqual(result["report"]["incomplete_chunks"], [0])
        self.assertEqual(result["knowledge_contract"]["key_points"], [])


class OrdinaryAskTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory(prefix="ask-history-")
        self.addCleanup(folder.cleanup)
        self.enterContext(patch.object(config, "DATABASE_PATH", str(Path(folder.name) / "temp.db")))
        self.enterContext(patch.object(config, "LLM_CONTEXT_WINDOW", 16384))
        self.enterContext(patch.object(config, "LLM_OUTPUT_TOKENS", 512))
        self.enterContext(patch.object(knowledge, "_active_model_descriptor", return_value=("local", "test")))
        init_db()

    def test_history_counts_only_whole_recent_turns_and_respects_byte_cap(self):
        knowledge._remember_ask_turn("a", "旧主题", "旧" * 100)
        knowledge._remember_ask_turn("a", "新主题", "新回答")
        meta = {}
        history, count = knowledge._conversation_context_with_count("a", max_bytes=100, meta=meta)
        self.assertEqual(count, 1)
        self.assertTrue(meta["omitted"])
        self.assertNotIn("旧", history)
        self.assertIn("新主题", history)
        self.assertTrue(history.endswith("新回答"))
        knowledge._remember_ask_turn("a", "长回答", "字" * 6100)
        self.assertEqual(knowledge._conversation_context_with_count("a"), ("", 0))

    def test_followup_uses_question_for_scoped_search_but_not_for_web(self):
        body = "[资料]\n线路甲办理方式与线路乙不同。"
        data = (body, [{"type": "node", "id": "a", "context_excerpt": body}], {})
        with patch.object(knowledge, "build_knowledge_context_detailed", return_value=data), \
             patch.object(knowledge, "_web_retrieval", return_value=([], [])) as web, \
             patch.object(knowledge, "ask_llm", return_value="不要检索这段回答") as model:
            knowledge.answer_question("线路甲与线路乙有何区别？", thread_id="pair", web_fallback=False)
            followup = knowledge.answer_question("前者如何申请？", thread_id="pair", web_fallback=True)
            self.assertIn("线路甲", followup["retrieval_queries"][0])
            self.assertNotIn("不要检索", str(followup["retrieval_queries"]))
            self.assertNotIn("线路甲", str(web.call_args))
            self.assertEqual(followup["context_usage"]["breakdown"]["history_turns"], 1)
            self.assertEqual(model.call_args.args[0], "前者如何申请？")
            self.assertIn("线路甲", model.call_args.kwargs["conversation_context"])
            other = knowledge.answer_question("前者如何申请？", thread_id="other", web_fallback=False)
            self.assertNotIn("线路甲", str(other["retrieval_queries"]))

    def test_focus_slice_matches_body_and_keeps_antecedent(self):
        selected = "东线受暴雨影响。因此暂时停止售票。"
        text = "前文无关。" + selected + "后面是附录。"
        passage = dict(text=text, char_start=40, source_version_id="v", title="线路",
                       source_id="s", version_number=1)
        context, sources = knowledge._focused_evidence(passage, "停止售票", len("[聚焦原文]\n" + selected))
        self.assertEqual(len(sources), 1)
        source = sources[0]
        loc = source["locator"]
        self.assertEqual(context, source["context_excerpt"])
        self.assertEqual(source["snippet"], selected)
        self.assertEqual(text[loc["char_start"] - 40:loc["char_end"] - 40], selected)

    def test_overlong_sentence_never_discards_the_only_hit(self):
        text = "前" * 500 + "站点编号" + "后" * 500
        offset, excerpt = knowledge._evidence_window(text, 24, "站点编号")
        self.assertIn("站点编号", excerpt)
        self.assertEqual(excerpt, text[offset:offset + 24])

    def test_reasoning_without_answer_falls_back_without_remembering(self):
        llm = SimpleNamespace(stream=lambda messages: iter([
            SimpleNamespace(content="<think>内部推理</think>", response_metadata={"finish_reason": "stop"}),
        ]))
        with patch("app.services.model_profiles.model_available", return_value=True), \
             patch.object(knowledge, "get_llm", return_value=llm):
            result = knowledge.answer_question("问题", use_database=False, web_fallback=False,
                                               thread_id="empty", on_token=lambda text: None)
        self.assertIn("调用诊断", result["answer"])
        self.assertNotIn("内部推理", result["answer"])
        self.assertEqual(result["turn_count"], 0)

    def test_local_fallback_does_not_cut_the_last_delivered_citation(self):
        context = "资料" * 900 + "\n第二条原文必须保留。"
        self.assertIn(context, knowledge.local_answer("问题", context))
