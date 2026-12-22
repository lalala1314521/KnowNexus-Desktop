import unittest
from unittest.mock import patch

from app.services import hierarchical_reduce, question_grounding
from app.services.generation_guards import is_placeholder, normalize_order


class GenerationGuardTests(unittest.TestCase):
    def test_prompt_templates_and_near_copies(self):
        for text in (
            "《标题》", "【主体】", "完整事实。", "能由材料直接回答的主问题",
            "能够由材料直接回答的主要问题？", "贯穿全文且可回答的问题",
            "材料试图回答的问题", "Main question?", "ＣＯＭＰＬＥＴＥ fact",
        ):
            with self.subTest(text=text):
                self.assertTrue(is_placeholder(text))
        for text in ("标题怎样概括地震预警的局限？", "主体结构怎样抵抗侧向荷载？",
                     "材料如何吸收声波？", "What question did Curie investigate in 1898?"):
            with self.subTest(text=text):
                self.assertFalse(is_placeholder(text))

    def test_numeric_order_requires_a_consistent_base_and_validates_all_ids(self):
        self.assertEqual(normalize_order([0], 1), [0])
        self.assertEqual(normalize_order(["2", 1, 2], 3), [1, 0])
        self.assertEqual(normalize_order([2, 0, 1], 3), [2, 0, 1])
        self.assertEqual(normalize_order(list(range(10)), 10, limit=20), list(range(8)))
        for invalid in ([0, 3], [True, 1], [1, None], [1, "P2"], [1, " 2"], [1.0], "1,2"):
            with self.subTest(invalid=invalid):
                self.assertEqual(normalize_order(invalid, 3), [])
        self.assertEqual(normalize_order(list(range(10)) + [-1], 10), [])

    def test_ground_rejects_placeholder_even_when_quoted_or_model_verified(self):
        placeholder = "材料试图回答什么问题？"
        source = placeholder + "地震预警可为人员撤离争取时间。"
        spans = [{"start": 0, "end": len(source), "quote": source}]
        with patch.object(question_grounding.native_extraction, "enabled", return_value=True), patch.object(
            question_grounding, "verify_answer", return_value="地震预警"
        ) as verify:
            question, origin = question_grounding.ground(placeholder, "地震预警", source, spans)
        self.assertEqual((question, origin), ("文中是怎样介绍“地震预警”的？", "source_topic"))
        verify.assert_not_called()

    def test_single_pass_removes_english_placeholder_even_without_points(self):
        contract = {"main_question": "Main question?", "title": "Seismic warning"}
        result = question_grounding.check_single(contract, "A warning enables evacuation.")
        self.assertEqual(result["main_question"], "")
        self.assertEqual(result["question_origin"], "withheld")
        real = {**contract, "main_question": "How does the warning enable evacuation?"}
        self.assertEqual(question_grounding.check_single(real, "A warning enables evacuation."), real)

    def test_point_order_caps_selection_and_retains_unselected_evidence(self):
        points = [{"text": f"Passage {i}", "spans": [{"start": 20 - i, "quote": f"Passage {i}"}]}
                  for i in range(12)]
        allowed = {f"P{i}" for i in range(10)}
        selected, extra = hierarchical_reduce.point_order({"order": list(range(12))}, allowed, points, limit=20)
        self.assertEqual(len(selected) + len(extra), 8)
        markdown, promoted = hierarchical_reduce.render_outline({"order": selected + extra}, allowed, points)
        self.assertEqual(promoted, 8)
        self.assertIn("- Passage 11", markdown)
        self.assertEqual(hierarchical_reduce.point_order({"order": [0, 12]}, {"P2", "P5"}, points),
                         ([], ["P2", "P5"]))
        selected, _ = hierarchical_reduce.point_order({"order": [4, 2]}, {"P1", "P3"}, points)
        self.assertEqual(selected, ["P3", "P1"])
        selected, _ = hierarchical_reduce.point_order({"order": ["P3", "P1"]}, {"P1", "P3"}, points)
        self.assertEqual(selected, ["P3", "P1"])

    def test_sparse_alias_and_retry_positions_resolve_only_visible_points(self):
        aliases = {"P0": "P7", "P1": "P3", "P2": "P15"}
        for raw in ([3, 1], [2, 0], ["P2", "P0"]):
            with self.subTest(raw=raw):
                data = {"order": raw, "links": [["P0", "C1", "C2"]]}
                restored = hierarchical_reduce.restore_order_ids(data, aliases)
                self.assertEqual(restored["order"], ["P15", "P7"])
                self.assertEqual(restored["links"], [["P7", "C1", "C2"]])
        visible = list(aliases.values())
        self.assertEqual(hierarchical_reduce.retry_order({"order": [0]}, visible), ["P7"])
        self.assertEqual(hierarchical_reduce.retry_order({"order": [3, "1"]}, visible), ["P15", "P7"])
        self.assertEqual(hierarchical_reduce.retry_order({"order": ["P15"]}, visible), ["P15"])
        self.assertEqual(hierarchical_reduce.retry_order({"order": ["P2"]}, visible), [])
        self.assertEqual(hierarchical_reduce.retry_order({"order": [0, 3]}, visible), [])
        self.assertEqual(hierarchical_reduce.restore_order_ids({"order": [0, 3]}, aliases)["order"], [])

    def test_retry_cannot_restore_an_out_of_range_number_as_a_quote(self):
        numeric_text = "1234567890123456"
        points = [{"text": f"Population: {numeric_text} in the study."}]
        self.assertEqual(hierarchical_reduce.retry_order({"order": [numeric_text]}, ["P0"], points), [])
        self.assertEqual(hierarchical_reduce.retry_order({"order": ["Population: "]}, ["P0"], points), ["P0"])
