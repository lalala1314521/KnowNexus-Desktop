"""Source geometry and semantic proof tests, without network access or model weights."""
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import patch

from app.services import card_relations as links, sourced_outline as reading
from app.services.structure_windows import Structure
from app.tools.pdf_layout import parse_pdf
from tests.test_pdf_layout import document, line, columns


class Tables(TestCase):
    def parse(self, rows, rotation=0):
        file = Path(self.enterContext(TemporaryDirectory())) / "table.pdf"
        file.write_bytes(document((rotation, rows)))
        result = parse_pdf(file, glyphs=True)
        text = result["content"]
        for item in result["layout"]["pages"][0]["lines"]:
            self.assertEqual(item["text"], text[item["start"]:item["end"]])
            self.assertEqual(len(item["glyphs"]), len(item["text"]))
        return text

    def test_transformed_digits_and_visible_spaces(self):
        body = self.parse(["BT /F1 1 Tf 10 0 0 10 48 750 Tm (Area 352.67) Tj ET"])
        self.assertIn("Area 352.67", body)

    def test_nested_header_broken_rules_and_empty_middle_cell(self):
        rows = [line(40, 771, "Table 3"), line(48, 729, "Area"),
                line(164, 749, "Imports"), line(354, 749, "Exports")]
        rows += [line(x, 729, name) for x, name in zip((125, 215, 315, 415), ("Jan", "Feb", "Jan", "Feb"))]
        for x, top in ((110, 760), (205, 741), (300, 760), (405, 741)):
            rows += [f"{x} 655 0.6 62 re f", f"{x} 718 0.6 {top-718} re f"]
        for i, cells in enumerate((("East", "43", "", "18", "22"), ("West", "25", "21", "72", "87"))):
            rows += [line(x, 700-i*20, text) for x, text in zip((48, 125, 215, 315, 415), cells) if text]
        for turns in (0, 90):
            text = self.parse(list(reversed(rows)), turns)
            self.assertIn("| Area | Imports Jan | Imports Feb | Exports Jan | Exports Feb |", text)
            self.assertIn("| East | 43 | | 18 | 22 |", text)
            self.assertIn("| West | 25 | 21 | 72 | 87 |", text)
            a = text.index("72")
            self.assertIn("Exports Jan", " ".join(r["quote"] for r in Structure(text).context(a, a+2)))

    def test_borderless_numeric_grid_is_not_multicolumn_prose(self):
        text = self.parse([line(x, 740-i*18, value)
                           for i, row in enumerate((("Gas", "Day", "Night"), ("A", "13", "11"), ("B", "17", "34")))
                           for x, value in zip((44, 170, 290), row)])
        self.assertIn("| Gas | Day | Night |", text)
        self.assertIn("| B | 17 | 34 |", text)
        self.assertNotIn("---", self.parse(columns(760, "A", "B")))

    def test_boxed_text_table_keeps_wrapped_cells_out_of_adjacent_prose(self):
        rows = [f"{x} 650 0.6 120 re f" for x in (40, 125, 270)]
        rows += [f"40 {y} 230 0.6 re f" for y in (650, 690, 730, 770)]
        rows += [line(52, 740, "State"), line(140, 740, "Criteria"), line(52, 711, "Cold"),
                 line(140, 715, "Cloudy"), line(140, 699, "and dry"), line(52, 670, "Warm"),
                 line(140, 670, "Sunny"), line(340, 711, "Second column prose")]
        text = self.parse(rows)
        self.assertIn("| Cold | Cloudy and dry |", text)
        self.assertIn("| Warm | Sunny |", text)
        self.assertEqual(text.count("Second column prose"), 1)
        self.assertNotIn("Second column prose", "".join(line for line in text.splitlines() if line.startswith("|")))

    def test_year_and_units_are_context_not_evidence(self):
        text = ("(Millions of tonnes)\n\nTable 7\n\n|Area|Cost|Rate|\n|---|---|---|\n"
                "|2021| | |\n|Lake . . . |12.34|41|\n|2022| | |\n|Hill . . . |21.43|27|\n")
        a = text.index("Hill")
        context = [s["quote"] for s in Structure(text).context(a, a+4)]
        self.assertIn("(Millions of tonnes)", context)
        self.assertIn("|2022| | |", context)
        self.assertNotIn("|2021| | |", context)
        self.assertEqual(reading.frames(text)[-1]["quote"], "|Hill . . . |21.43|27|")


class Reading(TestCase):
    def test_unique_landmark_skips_nav_without_trusting_commented_markup(self):
        from app.tools.doc_parser import _parse_html_with_stdlib
        html = ("<title>Study</title><!--<main>fake</main>--><div>Navigation</div>"
                "<main><h1>Method</h1><p>" + "Observations. " * 80 + "</p></main>")
        title, text = _parse_html_with_stdlib(html, "fallback")
        self.assertEqual(title, "Study")
        self.assertIn("Method", text)
        self.assertNotIn("Navigation", text)

    def test_only_restore_a_heading_at_an_unambiguous_original_article(self):
        from app.tools.doc_parser import _restore_numbered_headings
        prefix = "第一章 参加条件\n\n第二章 费用\n\n"
        body = "**第一条** 申请流程。\n\n**第二条** 费用。"
        full = prefix + "**第一章 参加条件**\n\n**第一条** 申请流程。\n\n**第二章 费用**\n\n**第二条** 费用。"
        restored = _restore_numbered_headings(prefix + body, full)
        self.assertIn("第二章 费用\n\n**第二条**", restored)
        self.assertEqual(_restore_numbered_headings(body + "\n" + body, full), body + "\n" + body)
        self.assertEqual(_restore_numbered_headings(body, full + "\n" + full), body)

    def test_nested_toc_is_not_a_body_section_and_partial_path_is_restored_once(self):
        from app.tools.doc_parser import _restore_numbered_headings
        from app.services.question_grounding import overview_sections
        toc = "第一章 资格\n第一节 年龄\n第二章 费用\n第二节 退费\n"
        chapter = "**第一章 资格**\n\n第一节 年龄\n\n**第一条** 年龄要求。\n\n"
        next_chapter = "第二章 费用\n\n第二节 退费\n\n**第二条** 退费标准。"
        full = toc + chapter + next_chapter
        article = toc + chapter.replace("**第一章 资格**\n\n", "") + next_chapter.replace("第二节 退费\n\n", "")
        restored = _restore_numbered_headings(article, full)
        self.assertEqual(restored, full.replace("**第一章 资格**", "第一章 资格"))
        self.assertEqual(_restore_numbered_headings(restored, full), restored)
        self.assertEqual(overview_sections(restored, [0])[1], {1: "第一章 资格", 2: "第二章 费用"})

    def test_numeric_table_row_is_not_a_chapter(self):
        from app.memory.source_structure import explicit_sections
        result = explicit_sections("1.2 Heading\n30.4 40.7 51.1 40.3\n2 Summary\nFindings")
        self.assertEqual([row["title"] for row in result], ["1.2 Heading", "2 Summary"])

    def test_formatted_clause_and_exception_are_not_cut_at_inline_reference(self):
        text = ("**第三条**　申请人应当按照 第二条规定登记。\n\n其他规范另有规定的，从其规定。\n"
                "**第四条**　受理机关应当核实。")
        span = reading.frames(text)[0]
        rows, _ = reading.protect(text, [reading._point("申请人应当登记。", [span])], atomic=True)
        self.assertIn("从其规定", rows[0]["text"])
        self.assertNotIn("受理机关", rows[0]["text"])
        self.assertEqual(rows[0]["origin"], "condition")
        single = text.split("**第四条**")[0] + "## 其他\n不得混入。"
        protected = list(reading.protected_spans(single))
        self.assertEqual(protected[0]["quote"], single.split("##")[0].strip())

    def test_dense_sections_partition_without_rewriting_or_splitting(self):
        text = "".join(f"## 单元{i}\n" + "内容举例。" * 105 + "\n" for i in range(16))
        parts = reading._section_parts(text, 53, 32)
        self.assertEqual(len(parts), 2)
        self.assertEqual("".join(p[0] for p in parts), text)
        for body, offset, limit in parts:
            self.assertEqual(text[offset-53:offset-53+len(body)], body)
            self.assertTrue(body.startswith("## 单元"))
            self.assertLess(limit, 32)

    def test_site_menu_cannot_supply_question_term(self):
        from app.services.question_grounding import verify_overview
        s = "## 菜单\n- [新闻](https://example.org)\n## 岩石\n玄武岩含铁。"
        parts = [dict(spans=[span]) for span in reading.frames(s)]
        with patch("app.services.llm.invoke_structured") as model:
            self.assertFalse(verify_overview("新闻为何讨论玄武岩？", parts, s, SimpleNamespace(invoke=print)))
            model.assert_not_called()


class SemanticProof(TestCase):
    def setUp(self):
        self.source = "## 初筛\n石英砂在低温条件下拦截固体颗粒。\n## 精滤\n陶瓷膜在低温条件下放行固体颗粒。"
        data = {"key_points": [dict(text=t, subjects=[t[:3]], cite_ids=[i])
                               for i, t in enumerate(self.source.splitlines(), 1) if i in (2, 4)]}
        points = reading.align(data, self.source, atomic=True)
        self.nodes = reading.render(self.source, "滤材", "", points, 2)["concepts"]
        for n in self.nodes:
            n["card_ref"] = n["id"]
        self.cards = links._cards(self.source, self.nodes)

    def test_distinct_names_with_a_shared_dimension_only_propose_a_pair(self):
        self.assertEqual(links._bridges(list(self.cards.values()), {}, 5), [(1, 2)])
        self.assertFalse(links._bridges(list(self.cards.values()), {(1, 2): None}, 5))
        with patch.object(links, "invoke_structured", return_value={"edges": []}):
            self.assertFalse(links.generate(self.source, self.nodes, SimpleNamespace(max_tokens=4096))["relations"])

    def test_only_both_noninterchangeable_spans_can_prove_joint_comparison(self):
        a, b = self.cards.values()
        good = dict(joint=True, left=a.spans[0]["quote"], right=b.spans[0]["quote"])
        self.assertTrue(links._joint_proof(good, a, b))
        for bad in (dict(joint=False), dict(left="石英砂"), dict(right=good["left"]), dict(right="无此引文")):
            self.assertFalse(links._joint_proof({**good, **bad}, a, b))
        choice = (1, "contrast", 2, (good["left"], good["right"]))
        self.assertTrue(links._verify(self.cards, choice, choice))
        self.nodes[1]["label"] = "石英砂"
        self.assertIsNone(links._verify(self.cards, choice, choice))

    def test_joint_decision_reaches_only_the_actual_endpoints(self):
        a, b = self.cards.values()
        proposal = {"from": 1, "to": 2, "type": "contrast"}
        left, right = a.spans[0]["quote"], b.spans[0]["quote"]
        check = dict(proposal, from_quote=left, to_quote=right)
        vote = dict(id=1, basis="同温条件下对颗粒的处理不同", verdict="proven")
        for decision, count in ((vote, 0), (dict(vote, joint=True, left=left, right=right), 1)):
            with patch.object(links, "invoke_structured", side_effect=[
                    {"edges": [proposal]}, {"checks": [check]}, {"verdicts": [decision]}]):
                result = links.generate(self.source, self.nodes, SimpleNamespace(max_tokens=4096))
            self.assertEqual(len(result["relations"]), count)
            if count:
                self.assertEqual(result["relations"][0]["review_status"], "pending")
                self.assertEqual(result["relations"][0]["from"], a.node["id"])
                self.assertEqual(result["relations"][0]["to"], b.node["id"])
