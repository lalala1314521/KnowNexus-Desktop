"""Offline checks for atomic mentions, across-section proof and document questions."""
import json
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from app.services import card_relations as links, concept_alignment as identity
from app.services import graph_generation as graph, question_grounding as questions
from app.services import sourced_outline as outline
from app.services.token_budget import OutputTruncated


def llm():
    return SimpleNamespace(model_name="deepseek-flash", max_tokens=8192, invoke=lambda *a: None)


def point(text, names, index):
    return {"text": text, "subjects": names, "kind": "definition", "cite_ids": [f"S{index}"]}


def passage(rows):
    source = "\n".join(row[0] for row in rows)
    data = {"key_points": [point(text, terms, i) for i, (text, terms) in enumerate(rows, 1) if terms]}
    return source, outline.align(data, source, limit=200, atomic=True)


class AtomicCardsTests(unittest.TestCase):
    def test_subject_is_literal_and_offset_belongs_to_the_cited_sentence(self):
        body = "峰值流量取决于暴雨。峰值流量还受土壤影响。"
        raw = {"key_points": [point("峰值流量还受土壤影响。", ["峰值流量"], 2)]}
        row, = outline.align(raw, body, offset=23, atomic=True)
        self.assertEqual(row["subjects"], [{"text": "峰值流量", "start": 23 + body.rindex("峰值流量"),
                                           "end": 27 + body.rindex("峰值流量")}])

    def test_name_collision_does_not_merge_facts_and_no_global_id_is_accepted(self):
        body = "传感器记录水温。传感器每秒采样。"
        raw = {"key_points": [dict(point(text, ["传感器"], i), concept_id="external")
                              for i, text in enumerate(("传感器记录水温。", "传感器每秒采样。"), 1)]}
        points = outline.align(raw, body, atomic=True)
        contract = outline.render(body, "测量", "", points, 2)["knowledge_contract"]
        self.assertEqual(len({n["id"] for n in contract["nodes"]}), 2)
        self.assertNotIn("external", json.dumps(contract))
        self.assertNotEqual(points[0]["subjects"], points[1]["subjects"])

    def test_partial_comparison_and_identifier_substrings_cannot_claim_a_subject(self):
        for refs in (["Lock"], ["ReentrantLock", "虚构"], ["Lock", "ReentrantLock"], ["AB", "AB"],
                     [True], ["AB", ""], ["AB", "CD", "EF"], "AB"):
            text = "ReentrantLock 与 AB、CD、EF 的概念不同。"
            row, = outline.align({"key_points": [point(text, refs, 1)]}, text, atomic=True)
            self.assertNotIn("label", row)
            self.assertNotIn("subjects", row)

    def test_expansion_keeps_subject_and_exception(self):
        body = "第一条 商户应当备案。\n但试点商户除外。"
        raw = {"key_points": [point("商户应当备案。", ["商户"], 1)]}
        before = outline.align(raw, body, atomic=True)
        protected, _ = outline.protect(body, before, atomic=True)
        self.assertIn("除外", protected[0]["text"])
        self.assertEqual(protected[0]["subjects"], before[0]["subjects"])

    def test_unchanged_article_span_cannot_hide_a_legal_exception(self):
        body = "第二条 商户应当备案，试点地区除外。"
        raw = {"key_points": [point("商户应当备案。", ["商户"], 1)]}
        points = outline.align(raw, body, atomic=True)
        for mode in (True, False):
            protected, _ = outline.protect(body, points, atomic=mode)
            self.assertEqual(protected[0]["text"], body)

    def test_atomic_prompt_and_index_rules_are_cache_inputs(self):
        original = graph._generation_pipeline_fingerprint()
        self.assertTrue(original)
        for module, name in ((links, "INDEX"), (outline, "ATOMIC_READ")):
            with patch.object(module, name, "changed"):
                self.assertNotEqual(original, graph._generation_pipeline_fingerprint())


class CrossChapterTests(unittest.TestCase):
    def setUp(self):
        rows = [("## 原理", []), ("过滤器截留固体颗粒。", ["过滤器"])]
        rows.extend((f"第{i}站独立记录水位。", [f"第{i}站"]) for i in range(41))
        rows.extend([("## 实例", []), ("砂滤池是一种过滤器。", ["砂滤池"])])
        self.source, self.points = passage(rows)
        self.nodes = outline.render(self.source, "过滤", "", self.points, 8)["concepts"]
        self.cards = links._cards(self.source, self.nodes)
        self.edge = {"from": 1, "to": 43, "type": "example"}
        self.checked = {**self.edge, "from_quote": "截留固体颗粒", "to_quote": "砂滤池是一种过滤器"}

    def test_distant_pair_only_after_independent_proof(self):
        responses = [{"edges": []}, {"edges": []}, {"edges": [self.edge, dict(self.edge, to=3)]},
                     {"checks": [self.checked]}, {"verdicts": [{"id": 1, "basis": "明示实例", "verdict": "proven"}]}]
        with patch.object(links, "invoke_structured", side_effect=responses) as send:
            result = links.generate(self.source, self.nodes, llm())
        self.assertEqual(send.call_count, 5)
        relation, = result["relations"]
        self.assertEqual((relation["from"], relation["to"]), ("N0", "N42"))
        self.assertEqual(relation["review_status"], "pending")
        self.assertEqual(result["claim_audit"][0]["discovery"], "document")
        self.assertEqual(len(relation["evidence"]), 2)

    def test_no_edge_from_shared_name_or_bad_quote(self):
        for check in ([], [dict(self.checked, to_quote="没有这句话")], [dict(self.checked, type="supports")]):
            with patch.object(links, "invoke_structured", side_effect=[
                {"edges": []}, {"edges": []}, {"edges": [self.edge]}, {"checks": check},
            ]):
                self.assertFalse(links.generate(self.source, self.nodes, llm())["relations"])

    def test_truncated_index_does_not_manufacture_or_publish_an_edge(self):
        with patch.object(links, "invoke_structured", side_effect=[
            {"edges": []}, {"edges": []}, OutputTruncated("cut"),
        ]):
            result = links.generate(self.source, self.nodes, llm())
        self.assertTrue(result["partial"])
        self.assertFalse(result["relations"])

    def test_index_excludes_conflicts_and_invalidated_subjects(self):
        self.assertFalse(links._bridges(list(self.cards.values()), {(1, 43): None}, 24))
        self.nodes[0]["subjects"][0]["start"] += 1
        self.assertFalse(links._bridges(list(self.cards.values()), {}, 24))

    def test_two_sided_card_does_not_become_one_side_of_contrast(self):
        source, points = passage([("甲材质较轻。", ["甲材质"]), ("甲材质比乙材质轻。", ["甲材质", "乙材质"])])
        nodes = outline.render(source, "用材", "", points, 2)["concepts"]
        cards = links._cards(source, nodes)
        proposal = (1, "contrast", 2, ())
        self.assertIsNone(links._verify(cards, proposal, (1, "contrast", 2, ("较轻", "乙材质轻"))))


class OverviewTests(unittest.TestCase):
    def test_answer_must_span_different_major_sections(self):
        source, points = passage([("## 甲", []), ("### 方式", []), ("集雨来自屋顶。", ["集雨"]),
                                  ("### 器材", []), ("过滤采用砂层。", ["过滤"]),
                                  ("## 乙", []), ("蓄水需防渗。", ["蓄水"])])
        question = "集雨、过滤和蓄水如何配合？"
        for ids, expected in (([(1, "集雨"), (2, "过滤")], False), ([(1, "集雨"), (3, "蓄水")], True),
                              ([(1, "集雨"), (3, "过滤")], False)):
            response = {"supported": True, "support": [{"id": i, "term": t} for i, t in ids]}
            with patch("app.services.llm.invoke_structured", return_value=response):
                self.assertEqual(questions.verify_overview(question, points, source, llm()), expected)

    def test_alternative_must_be_verified_independently(self):
        body = ["水泵控制进水。", "闸门控制出水。"]
        chunks = [{"text": body[0], "char_start": 0}, {"text": body[1], "char_start": len(body[0])}]
        responses = iter([{"key_points": [point(text, [text[:2]], 1)]} for text in body] + [
            {"main_question": "水泵必然导致闸门失效吗？", "alternative_question": "水泵和闸门怎样控水？",
             "answer_ids": [1, 2], "core_answer": "水泵控制进水，闸门控制出水。", "outline_order": [1, 2]}])
        model = llm()
        with patch("app.services.llm.invoke_structured", side_effect=[
            {"supported": False}, {"supported": True, "goal": "控水", "answer_supported": True,
                                   "support": [{"id": 1, "term": "水泵", "missing": "进水"},
                                               {"id": 2, "term": "闸门", "missing": "出水"}]},
        ]) as verify:
            result = outline.generate("".join(body), chunks, "", links.model_budget(model),
                                      lambda _: next(responses), llm=model)
        self.assertEqual(verify.call_count, 2)
        self.assertEqual(result["report"]["question_origin"], "model_alternative")
        self.assertEqual(result["knowledge_contract"]["main_question"], "水泵和闸门怎样控水？")

    def test_unsplit_longtext_still_requests_the_question_while_reading(self):
        body = "Water freezes at zero degrees Celsius."
        model = llm()
        prompts = []

        def invoke(prompt):
            prompts.append(prompt)
            return {"main_question": "When does water freeze?",
                    "key_points": [{"text": body, "label": "Water", "cite_ids": ["S1"]}]}

        result = outline.generate(body, [{"text": body, "char_start": 0}], "",
                                  links.model_budget(model), invoke, llm=model)
        self.assertEqual(len(prompts), 1)
        self.assertIn("main_question", prompts[0])
        self.assertEqual(result["knowledge_contract"]["main_question"], "When does water freeze?")

    def test_full_index_includes_final_chapter_and_bounds_outline(self):
        source, points = passage([("## 开头", [])] + [(f"测点{i}记录排水。", ["排水"]) for i in range(67)]
                                 + [("## 结尾", []), ("蓄水容量有限。", ["蓄水"])])
        requests = []

        def invoke(prompt):
            requests.append(prompt)
            return {"main_question": "如何控制排水和蓄水？", "answer_ids": [1, 68],
                    "outline_order": [68, *range(1, 68)]}

        main, data, calls = outline._reduce(points, links.model_budget(llm()), invoke, "", source)
        self.assertEqual(calls, 1)
        self.assertIn("蓄水容量有限", requests[0])
        self.assertEqual(main[0], points[-1])
        self.assertEqual(len(main), 8)
        self.assertEqual(data["answers"], [points[0], points[-1]])


class IdentityTests(unittest.TestCase):
    def _sense_votes(self, decisions, *, invalid=False):
        nodes = [{"id": f"card{i}", "order_index": i, "label": "水泵", "note": note}
                 for i, note in enumerate(("水泵控制进水。", "水泵提供水压。", "水泵是团队代号。"))]
        contract = {"key_points": [{"text": n["note"], "label": n["label"],
                                    "subjects": [{"text": n["label"], "start": 0, "end": 2}],
                                    "evidence": [{"quote": n["note"], "start": 0, "end": len(n["note"])}]}
                                   for n in nodes]}
        if invalid == "offset":
            contract["key_points"][0]["subjects"][0]["start"] = 1
        elif invalid == "type":
            contract["key_points"][1]["text"] = ["水泵"]
        elif invalid == "note":
            nodes[2]["note"] += "用户手动补充。"
        with patch("app.memory.repos.graph_repo.get_graph_content_contract", return_value=contract), \
                patch.object(identity.config, "CONCEPT_LLM_DISAMBIGUATION", True), \
                patch.object(identity, "invoke_structured", return_value={"decisions": decisions}) as invoke:
            votes = identity._document_senses("g", nodes, {n["id"]: [] for n in nodes}, llm(), None)
        if invalid:
            invoke.assert_not_called()
        else:
            invoke.assert_called_once()
        return votes

    def test_corrupt_contract_or_edited_note_cannot_supply_local_identity(self):
        for kind in ("offset", "type", "note"):
            self.assertFalse(self._sense_votes([], invalid=kind))

    def test_votes_bind_to_each_mention_not_one_result_for_the_whole_label(self):
        votes = self._sense_votes([{"i": 1, "same": True, "basis": "同一设备"},
                                   {"i": 2, "same": False, "basis": "同名不同义"}])
        self.assertEqual(votes, {"card1": ("card0", True), "card2": ("card0", False)})

    def test_ambiguous_out_of_range_and_unexplained_votes_are_unusable(self):
        yes = {"i": 1, "same": True, "basis": "同一设备"}
        self.assertFalse(self._sense_votes([yes, yes, dict(yes, i=2, basis=""), dict(yes, i=42),
                                            dict(yes, i=True), dict(yes, i=2, same=1)]))

    def match(self, hint, **change):
        candidate = {"id": "first", "canonical_label": "水泵", "summary": "水泵控制进水。", "domain_id": None}
        candidate.update(change)
        with patch.object(identity.config, "CONCEPT_LLM_DISAMBIGUATION", True), \
                patch.object(identity, "find_concept_alias_candidates", return_value=[candidate]), \
                patch.object(identity, "_disambiguate_with_llm", return_value={"same_concept": False}) as invoke:
            decision = identity._match_concept("水泵", "水泵提供水压。", [], local_sense=hint)
        return decision, invoke.call_count

    def test_reuse_only_with_exact_current_identity_snapshot(self):
        hint = ("first", "水泵控制进水。", True)
        self.assertEqual(self.match(hint), (("first", "alias_llm_same", 1.0), 0))
        for change in ({"id": "replacement"}, {"domain_id": "new"}, {"summary": "其他含义"},
                       {"canonical_label": "抽水设备"}):
            result, calls = self.match(hint, **change)
            self.assertIsNone(result[0])
            self.assertEqual(calls, 1)

    def test_different_meaning_requires_review(self):
        decision, calls = self.match(("first", "水泵控制进水。", False))
        self.assertEqual(calls, 0)
        self.assertEqual(decision[:2], (None, "pending_alias_definition_conflict"))
