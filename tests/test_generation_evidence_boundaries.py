"""Offline, adversarial contract checks for cross-document generation safeguards."""
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import patch

from app.services import card_relations as links, fact_cards
from app.services import question_grounding as questions, sourced_outline as outline
from app.services.evidence_context import claim_risk
from app.services.token_budget import model_budget

MODEL = SimpleNamespace(model_name="deepseek-flash", max_tokens=8192, invoke=lambda *a: None)


class BilingualEvidence(TestCase):
    def test_modality_does_not_replace_a_prerequisite_or_reverse_a_condition(self):
        for source, text in (
            ("The sensor works only if the valve is closed.", "传感器在阀门开启时可能工作。"),
            ("The motor may overheat at high speed.", "电机仅在低速时过热。"),
            ("The pump may stop unless cooled.", "水泵可能停止。"),
            ("The reading may rise if the lid is closed.", "读数可能升高。"),
            ("It may lower latency.", "它一定会降低延迟。"),
            ("The sample may be larger.", "样本可能更小。"),
        ):
            with self.subTest(text=text):
                self.assertTrue(claim_risk(text, source))
                row = dict(text=text, cite_ids=[1])
                p, = outline.align({"key_points": [row]}, source, atomic=True)
                self.assertEqual((p["origin"], p["text"]), ("extract", source))

    def test_exact_grounding_survives_translation_without_guessing_focus(self):
        source = "Alpha improves yield but reduces purity."
        for note, expected in (("Alpha 提高产量。", None), ("Alpha 降低纯度（purity）。", "purity")):
            row = dict(text=note, subjects=["Alpha"], focus="purity", cite_ids=[1])
            p, = outline.align({"key_points": [row]}, source, atomic=True)
            self.assertEqual(p["origin"], "model")
            self.assertEqual(p.get("focus", {}).get("text"), expected)

    def test_keep_case_sensitive_identifiers(self):
        for name, raw in (("RAIN", "rain"), ("ReadFile", "readfile"), ("API", "api")):
            self.assertFalse(outline._subjects([name], [{"start": 0, "quote": raw}]))


class TableRoles(TestCase):
    source = ("## Trial\nTable 1: Power\n| Unit | Peak | Mean |\n| --- | --- | --- |\n"
              "| Station | 120 | 98 |\nUnits: W\n")

    def test_explicit_context_does_not_own_the_fact(self):
        for ids in ([5], [2, 3, 5, 6]):
            row = dict(text="Station 峰值为 120，平均值为 98。", subjects=["Station"], cite_ids=ids)
            p, = outline.align({"key_points": [row]}, self.source, atomic=True)
            p, = outline._attach_table_context(self.source, [p])
            self.assertEqual([s["quote"] for s in p["spans"] if not s.get("context_only")],
                             ["| Station | 120 | 98 |"])
            self.assertEqual(p["spans"][0]["start"], self.source.index("| Station"))
            self.assertEqual(len(p["spans"]), 4)
            self.assertEqual(outline._attach_table_context(self.source, [p]), [p])

    def test_no_header_only_or_caption_only_facts_even_during_recovery(self):
        for i in (2, 3, 4, 6):
            with self.subTest(frame=i):
                data = {"key_points": [dict(text="Invalid header fact.", cite_ids=[i])]}
                self.assertEqual(outline.align(data, self.source, atomic=True), [])
                start = self.source.index(self.source.splitlines()[i-1])
                fallback = outline._point("header", [dict(start=start, end=start+4,
                                                           quote=self.source[start:start+4])])
                self.assertEqual(outline._attach_table_context(self.source, [fallback]), [])

    def test_table_groups_and_units_are_scoped_to_their_own_table(self):
        from app.services.structure_windows import Structure
        source = ("| Device | Power |\n| --- | --- |\n| West | |\n| Fan | 5 |\n"
                  "| East | |\n| Lamp | 6 |\nUnits: W\n\n"
                  "Table 2: Mass\n| Product | Mass |\n| --- | --- |\n| Cup | 9 |\nUnits: kg\n")
        layout = Structure(source)
        for name, expected in (("Fan", {"| Device | Power |", "| West | |", "Units: W"}),
                               ("Lamp", {"| Device | Power |", "| East | |", "Units: W"}),
                               ("Cup", {"| Product | Mass |", "Table 2: Mass", "Units: kg"})):
            start = source.index(name)
            spans = layout.table_context(start, start + len(name))
            self.assertEqual({s["quote"] for s in spans}, expected)
            self.assertTrue(all(layout.table_metadata_only(s["start"], s["end"]) for s in spans))

    def test_window_offset_and_non_table_code(self):
        rows = outline.align({"key_points": [dict(text="Station 120", cite_ids=[3, 5])]},
                             self.source, offset=60, atomic=True)
        p, = outline._attach_table_context("z" * 59 + "\n" + self.source, rows)
        self.assertEqual(p["spans"][0]["start"], self.source.index("| Station") + 60)
        self.assertTrue(all(s.get("context_only") for s in p["spans"][1:]))
        code = "~~~\n| A | B |\n| --- | --- |\n~~~"
        p = outline.align({"key_points": [dict(text="A and B", cite_ids=[2])]}, code, atomic=True)
        self.assertTrue(outline._attach_table_context(code, p))


class AnswerFirst(TestCase):
    source = "## 入口\n水泵控制进水。\n## 出口\n闸门调节出水。"
    question = "水泵和闸门怎样控制水位？"
    answer = "水泵控制进水，闸门调节出水。"

    def setUp(self):
        self.points = outline.align(dict(key_points=[
            dict(subjects=[term], text=text, cite_ids=[i])
            for i, term, text in [(2, "水泵", "水泵控制进水。"), (4, "闸门", "闸门调节出水。")]]),
            self.source, atomic=True)

    def test_refocus_requires_real_selected_answer_ids_and_core_answer(self):
        for answer, ids in [(None, [1, 2]), ("", [1, 2]), (self.answer, [1, 1]),
                            (self.answer, [1, 3]), (self.answer, [True, 2]), (self.answer, [1])]:
            with self.subTest(ids=ids, answer=answer):
                result = outline._focus_question(self.points, [], self.source, model_budget(MODEL),
                    lambda _: dict(main_question=self.question, core_answer=answer, answer_ids=ids))
                self.assertFalse(result)

    def test_verifier_must_confirm_answer_and_every_irreplaceable_fact(self):
        rows = [dict(id=1, term="水泵", missing="进水"), dict(id=2, term="闸门", missing="出水")]
        valid = dict(supported=True, answer_supported=True, support=rows, goal="水位")
        for change, expected in [({}, True), (dict(answer_supported=False), False),
                                 (dict(support=[rows[0]]), False),
                                 (dict(support=[rows[0], dict(rows[1], missing="进水")]), False)]:
            with patch("app.services.llm.invoke_structured", return_value={**valid, **change}) as judge:
                bound = []
                ok = questions.verify_overview(self.question, self.points, self.source, MODEL,
                                               support=bound, core_answer=self.answer)
                self.assertEqual(expected, ok)
                self.assertIn(self.answer, judge.call_args.args[0])
                self.assertEqual(len(bound), 2 if expected else 0)

    def test_table_units_reach_judge_but_cannot_be_cited_independently(self):
        import json
        source = ("## Water supply\nTable 1: Intake\n| Pump | Rate |\n| --- | --- |\n"
                  "| Alpha | 40 |\nUnits: L/min\n## Storage\nReservoir stores inflow from the pump.")
        points = outline.align(dict(key_points=[
            dict(subjects=["Alpha"], text="Alpha delivers 40.", cite_ids=[5]),
            dict(subjects=["Reservoir"], text="Reservoir stores inflow.", cite_ids=[8])]),
            source, atomic=True)
        points = outline._attach_table_context(source, points)
        with patch("app.services.llm.invoke_structured", return_value={}) as judge:
            questions.verify_overview("How does Alpha supply the Reservoir?", points, source, MODEL,
                                      core_answer="Alpha supplies the Reservoir.")
        prompt = judge.call_args.args[0]
        quotes = json.loads(prompt[prompt.index('{"question":'):])["quotes"]
        self.assertEqual(set(quotes), {"1", "2"})
        self.assertEqual(quotes["1"]["text"], "| Alpha | 40 |")
        self.assertEqual(quotes["1"]["table_context"], ["Table 1: Intake", "| Pump | Rate |", "Units: L/min"])
        self.assertNotIn("table_context", quotes["2"])

    def test_unsupported_measurement_rejected_before_judging(self):
        with patch("app.services.llm.invoke_structured") as judge:
            self.assertFalse(questions.verify_overview(
                self.question, self.points, self.source, MODEL,
                core_answer="水泵控制进水，闸门调节出水，水位降低了 20 米。"))
            judge.assert_not_called()

    def test_invalid_answer_cannot_be_rescued_by_unselected_sources(self):
        chunks = [dict(text=t, char_start=self.source.index(t)) for t in ("## 入口\n水泵控制进水。\n", "## 出口\n闸门调节出水。")]
        replies = iter([dict(key_points=[dict(text=t, cite_ids=[2], subjects=[t[:2]])])
                        for t in ("水泵控制进水。", "闸门调节出水。")] + [
                            dict(outline_order=[1, 2], answer_ids=[1, 2], core_answer="花草需要阳光。",
                                 main_question=self.question), {}])
        with patch("app.services.llm.invoke_structured", return_value=dict(supported=True, answer_supported=False)):
            result = outline.generate(self.source, chunks, "", model_budget(MODEL),
                                      lambda _: next(replies), llm=MODEL)
        self.assertEqual(result["report"]["question_origin"], "source_sections")
        self.assertFalse(result["knowledge_contract"]["main_question"])


class ConceptProof(TestCase):
    def test_disjoint_owner_claim_never_becomes_a_fact_pair(self):
        source = ("## Capacity\nValve is sold in red.\nValve regulates intake.\n"
                  "## Devices\nMotor needs electricity.\nMotor has a rated speed.\n"
                  "## Control\nValve flow depends on Motor speed.")
        rows = [dict(subjects=[label], text=source.splitlines()[i-1], cite_ids=[i])
                for i, label in [(2, "Valve"), (3, "Valve"), (5, "Motor"), (6, "Motor")]]
        points = outline.align(dict(key_points=rows), source, atomic=True)
        for point in points:
            point["reading_pass"] = "initial"
        nodes = outline.render(source, "Device", "", points, 4)["concepts"]
        with patch.object(fact_cards, "compare_mentions", return_value={"N1": ("N0", True), "N3": ("N2", True)}):
            _, facts = fact_cards.organize(nodes, MODEL)
        vote = dict(id=1, type="depends", reverse=False)
        checks = dict(vote, quote=source.splitlines()[-1])
        replies = [{"edges": []}, {"edges": [vote]}, {"checks": [checks]},
                   {"verdicts": [dict(id=1, verdict="proven", basis="mentions both names")]}]
        with patch.object(links, "invoke_structured", side_effect=replies):
            result = links.generate(source, facts, MODEL)
        self.assertFalse(result["relations"])
        self.assertFalse(any(a["facts"] for a in result["claim_audit"] if a["discovery"] == "witness"))
