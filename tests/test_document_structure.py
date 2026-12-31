"""Exact evidence, heterogeneous documents and boundary conservation without model calls."""
import unittest
from types import SimpleNamespace


class StructureTests(unittest.TestCase):
    def test_plain_heading_identity_does_not_depend_on_subset(self):
        from app.services.question_grounding import overview_sections
        from app.services.sourced_outline import _missed_ranges

        text = "第一章 通则\n第一节 范围\n甲地适用。\n第二节 例外\n乙地除外。\n第二章 过渡\n丙地次年适用。"
        a, b, c = map(text.index, "甲乙丙")
        pair, _ = overview_sections(text, [a, b])
        all_groups, _ = overview_sections(text, [a, b, c])
        self.assertEqual(pair[a], pair[b])
        self.assertEqual(pair, {p: all_groups[p] for p in pair})
        self.assertNotEqual(all_groups[a], all_groups[c])
        missing = list(_missed_ranges(text, [{"spans": [{"start": a}]}]))
        self.assertEqual([text[i:j].strip() for _, i, j in missing], ["乙地除外。", "丙地次年适用。"])

    def test_repeated_claim_keeps_its_occurrences(self):
        from app.services.sourced_outline import distinct
        def fact(pos, stage):
            return dict(text="各组分别记录。", spans=[dict(start=pos, end=pos+7, quote="各组分别记录。")],
                        reading_pass=stage)
        kept = list(distinct([fact(4, "initial"), fact(4, "reread"), fact(87, "supplement")]))
        self.assertEqual([(f["spans"][0]["start"], f["reading_pass"]) for f in kept],
                         [(4, "initial"), (87, "supplement")])

    def test_table_header_conditions_survive_dynamic_fit(self):
        from app.services.chunking import chunk_content
        header = "| 类别 | 配额（件） |"
        foot = "注：预约品除外。"
        source = "# 发放\n表 1 领用\n"+header+"\n|---|---|\n"+"".join(
            f"| 第{i}组 | {i} |\n" for i in range(133)) + foot
        parts = chunk_content(source, 200, fit=lambda text: min(172, len(text)))
        self.assertGreater(len(parts), 5)
        for p in parts:
            self.assertEqual(source[p["char_start"]:p["char_end"]], p["text"])
            self.assertTrue(p["text"].endswith(("\n", foot)))
            context = p.get("context", [])
            for row in context:
                self.assertEqual(source[row["start"]:row["end"]], row["quote"])
            shown = p["text"] + "\n".join(r["quote"] for r in context)
            self.assertIn(header, shown)
            self.assertIn(foot, shown)

    def test_bound_context_uses_real_table_coordinates(self):
        from app.services import sourced_outline as outline
        from app.services.longtext import extraction_chunks
        from app.services.token_budget import model_budget
        header = "| 地区 | 周期（天） |"
        source = "# 巡测\n"+header+"\n|---|---|\n"+"".join(
            f"| 片区{i} | {i} |\n" for i in range(3400))+"注：气象预警期间除外。"
        self.assertGreater(len(source), 49000)
        model = SimpleNamespace(model_name="deepseek-flash", context_window=16384)
        parts = extraction_chunks(source, model)
        budget = model_budget(model)
        self.assertGreater(len(parts), 1)
        for p in parts:
            request = outline.prompt(p["text"], limit=outline.card_limit(budget), atomic=True,
                                     context=p["context"])
            self.assertTrue(budget.fits(request))
            self.assertIn(header, request)
            self.assertIn("气象预警期间除外", request)
        p = parts[-1]
        rows = p["context"]
        ref = len(outline.frames(p["text"])) + 1 + next(i for i, r in enumerate(rows) if header in r["quote"])
        result = outline.align({"key_points": [
            {"text": "巡测周期以天计。", "cite_ids": ["S1", f"S{ref}"]},
            {"text": "不能仅引表头。", "cite_ids": [f"S{ref}"]},
        ]}, p["text"], p["char_start"], atomic=True, context=rows)
        self.assertEqual(len(result), 1)
        for s in result[0]["spans"]:
            self.assertEqual(source[s["start"]:s["end"]], s["quote"])
        self.assertIn(header, [s["quote"] for s in result[0]["spans"]])

    def test_fenced_code_and_unheaded_text_are_not_chapters(self):
        from app.services.question_grounding import overview_sections
        text = "🌱\r\n~~~py\n# Details\nChapter 2\n~~~\n" + "甲。" * 20000
        self.assertEqual(overview_sections(text, [0, len(text)-1])[1], {})

    def test_article_exception_and_code_context(self):
        from app.services.chunking import chunk_content

        start, last = "第三条 每户只可申领一次。", "但临时安置人员除外。"
        body = start + "\n" + "各地逐月登记。\n"*30 + "\n" + last
        for c in chunk_content(body, 70):
            visible = c["text"] + "".join(r["quote"] for r in c["context"])
            self.assertIn(start, visible)
            self.assertIn(last, visible)
        body = "~~~python\ndef f(x):\n" + "    x += 1\n"*40 + "    return x\n~~~"
        inner = chunk_content(body, 77)[2]
        self.assertIn("def f(x):", [r["quote"] for r in inner["context"]])

    def test_large_context_never_truncates_or_stalls_the_body(self):
        from app.services.chunking import chunk_content
        from app.services.token_budget import BudgetExceeded

        def fit(body, rows):
            room = 60 - sum(len(row["quote"]) for row in rows)
            if room <= 0:
                raise BudgetExceeded()
            return min(room, len(body))

        body = "# " + "🐝"*117 + "\n" + "另段。\n"*62
        parts = chunk_content(body, 150, fit_context=fit)
        self.assertEqual("".join(body[p["new_start"]:p["char_end"]] for p in parts), body)
        self.assertTrue(all(fit(p["text"], p["context"]) == len(p["text"]) for p in parts))

    def test_context_cannot_satisfy_missing_section_coverage(self):
        from app.services.sourced_outline import _missed_ranges

        text = "1.1 Scope\nOne fact.\n1.2 Limits\nTwo facts."
        spans = [{"start": text.index("One")}, {"start": text.index("Two"), "context_only": True}]
        missing = list(_missed_ranges(text, [{"spans": spans}]))
        self.assertEqual([s["title"] for s, _, _ in missing], ["1.2 Limits"])

    def test_continuous_prose_uses_whole_sentence_overlap(self):
        from app.services.chunking import chunk_content
        for sentence in ("请保留这一句中的全部条件。", "This is an intact sentence. "):
            chunks = chunk_content(sentence * 30, len(sentence)*8 + 3, overlap_ratio=.2)
            self.assertGreater(len(chunks), 1)
            for chunk in chunks:
                self.assertEqual(chunk["char_start"] % len(sentence), 0)
                self.assertEqual(chunk["char_end"] % len(sentence), 0)
