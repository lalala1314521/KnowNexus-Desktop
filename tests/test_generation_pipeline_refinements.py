"""Offline regression tests for v0.7.2 generation pipeline refinements.

Covers:
- Multi-fact concept witness recall via explicit concept-level proofs (without breaking facet tie abstention)
- Full hierarchical chapter scope propagation across cards, INDEX, witness PROOF/CHECK and CRITIQUE
- Bilingual English-source / Chinese-summary focus, case-insensitive verbatim subject recovery,
  claim_risk handling, witness matching and overview verification
- Abstract / preamble section visibility (section=0) when headings exist
- Pre-REVIEW deterministic pruning and same-chapter non-contrast relation admission
- Table header/caption/unit auto-attachment and inter-table prose gap recovery
- Whole-document spread in reading-guide fallback and cache fingerprint invalidation
"""
import json
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import patch

from app.services import card_relations as links
from app.services import concept_witness, fact_cards, graph_generation as graph
from app.services import question_grounding as questions, sourced_outline as reading
from app.services.evidence_context import claim_risk
from app.services.structure_windows import Structure
from app.services.token_budget import model_budget


MODEL = SimpleNamespace(model_name="deepseek-flash", max_tokens=8192, invoke=lambda *a: None)


class MultiFactWitnessAndScopeTests(TestCase):
    def _concept_fixture(self):
        source = (
            "## Chapter 1 Components\n"
            "Valve regulates fluid intake across pipes.\n"
            "Valve operates under high line pressure.\n"
            "Valve seal resists chemical corrosion.\n"
            "## Chapter 2 Drivers\n"
            "Actuator drives mechanical motion.\n"
            "Actuator maintains torque output.\n"
            "## Chapter 3 Architecture\n"
            "Valve depends on the Actuator to function."
        )
        rows = [
            dict(subjects=["Valve"], text="Valve regulates fluid intake.", cite_ids=[2]),
            dict(subjects=["Valve"], text="Valve operates under high pressure.", cite_ids=[3]),
            dict(subjects=["Valve"], focus="seal", text="Valve seal resists chemical corrosion.", cite_ids=[4]),
            dict(subjects=["Actuator"], text="Actuator drives mechanical motion.", cite_ids=[6]),
            dict(subjects=["Actuator"], text="Actuator maintains torque output.", cite_ids=[7]),
        ]
        points = reading.align(dict(key_points=rows), source, atomic=True, limit=10)
        for p in points:
            p["reading_pass"] = "initial"
        output = reading.render(source, "Hydraulics", "What does Valve depend on?", points, 5,
                                question_origin="model")
        nodes = output["knowledge_contract"]["nodes"]
        votes = {"N1": ("N0", True), "N2": ("N0", True), "N4": ("N3", True)}
        with patch.object(fact_cards, "compare_mentions", return_value=votes):
            cards_list, facts = fact_cards.organize(nodes, MODEL)

        for items in (facts, list(reversed(facts))):
            card_map = links._cards(source, items)
            concepts = {}
            cands = concept_witness.candidates(source, list(card_map.values()), set(), concepts=concepts)
            self.assertEqual(len(cands), 1)
            _, pair, span = cands[0]
            self.assertEqual({concepts[i].node["id"] for i in pair}, {"N0", "N3"})
            self.assertFalse(set(pair).intersection(card_map))
            self.assertEqual(span["scope"], "Chapter 3 Architecture")

        # Full end-to-end verification + projection + valid_projection must pass without focus error.
        statement = "Valve depends on the Actuator to function."
        proof_vote = {"id": 1, "type": "depends", "reverse": True}
        check_vote = {**proof_vote, "quote": statement, "level": "concept"}
        verdict = {"id": 1, "verdict": "proven", "level": "concept", "basis": "原文说明 Valve 依赖 Actuator"}
        replies = [{"edges": []}, {"edges": [proof_vote]}, {"checks": [check_vote]}, {"verdicts": [verdict]}]
        with patch.object(links, "invoke_structured", side_effect=replies):
            generated = links.generate(source, facts, MODEL)
        projected = fact_cards.project(facts, generated)
        contract = dict(
            output["knowledge_contract"],
            nodes=cards_list,
            relations=projected["relations"],
            key_points=fact_cards.bind_points(output["knowledge_contract"]["key_points"], cards_list),
        )
        return source, statement, contract

    def test_general_concept_witness_never_invents_fact_ids(self):
        source, statement, contract = self._concept_fixture()
        self.assertEqual(len(contract["relations"]), 1)
        edge = contract["relations"][0]
        self.assertEqual((edge["from"], edge["to"]), ("N0", "N3"))
        self.assertNotIn("scope", edge["witnesses"][0])
        self.assertEqual(edge["relation_level"], "concept")
        self.assertEqual(edge["fact_pairs"], [])
        self.assertEqual(edge["fact_proofs"], [])
        self.assertEqual([s["quote"] for s in edge["evidence"]], [statement])
        self.assertEqual(fact_cards.relation_evidence(edge)[0]["relation_level"], "concept")
        self.assertNotIn("fact_refs", fact_cards.relation_evidence(edge)[0])
        self.assertTrue(fact_cards.valid_projection(contract))
        self.assertIsNotNone(graph._cache_contract(contract, source)[0])
        edge["fact_pairs"] = [["kp-1", "kp-4"]]
        self.assertFalse(fact_cards.valid_projection(contract))

    def test_bulleted_concept_witness_and_protect_expanded_overview_answers_pass(self):
        source = (
            "## Chapter 1 Components\n"
            "Valve regulates intake.\n"
            "Valve operates under load.\n"
            "## Chapter 2 Drivers\n"
            "Actuator drives torque.\n"
            "## Chapter 3 Notes\n"
            "- Valve depends on the Actuator directly."
        )
        rows = [
            dict(subjects=["Valve"], text="Valve regulates intake.", cite_ids=[2]),
            dict(subjects=["Valve"], text="Valve operates under load.", cite_ids=[3]),
            dict(subjects=["Actuator"], text="Actuator drives torque.", cite_ids=[5]),
        ]
        points = reading.align(dict(key_points=rows), source, atomic=True, limit=5)
        for p in points:
            p["reading_pass"] = "initial"
        nodes = reading.render(source, "Sys", "Q?", points, 3, question_origin="model")["knowledge_contract"]["nodes"]
        with patch.object(fact_cards, "compare_mentions", return_value={"N1": ("N0", True)}):
            _, facts = fact_cards.organize(nodes, MODEL)
        vote = {"id": 1, "type": "depends", "reverse": True}
        # Model strips leading "- " bullet while keeping full clause + level="concept".
        check = {**vote, "quote": "Valve depends on the Actuator directly.", "level": "concept"}
        verdict = {"id": 1, "verdict": "proven", "level": "concept", "basis": "原文直接说明依赖"}
        with patch.object(links, "invoke_structured", side_effect=[
            {"edges": []}, {"edges": [vote]}, {"checks": [check]}, {"verdicts": [verdict]},
        ]):
            res = links.generate(source, facts, MODEL)
        self.assertEqual(len(res["relations"]), 1)

        # Protect()-expanded statutory span should still resolve chosen answers in generate().
        law_src = "## 第一章 总则\n第一条 经营者应当保存记录。\n但经批准的试点除外。\n## 第二章 监管\n第二条 监管机关可查验记录。"
        chunks = [
            {"text": "## 第一章 总则\n第一条 经营者应当保存记录。\n但经批准的试点除外。\n", "char_start": 0},
            {"text": "## 第二章 监管\n第二条 监管机关可查验记录。", "char_start": law_src.index("## 第二章")},
        ]
        replies = iter([
            {"key_points": [dict(subjects=["经营者"], text="经营者应当保存记录。", cite_ids=["S2"])]},
            {"key_points": [dict(subjects=["监管机关"], text="监管机关可查验记录。", cite_ids=["S2"])]},
            {"title": "记录监管", "outline_order": [1, 2], "answer_ids": [1, 2],
             "core_answer": "经营者应当保存记录且受试点例外约束，监管机关可查验记录。",
             "main_question": "经营者保存记录与监管机关查验如何衔接？"},
        ])
        with patch.object(questions, "verify_overview", return_value=True) as verifier:
            out = reading.generate(law_src, chunks, "", model_budget(MODEL), lambda _: next(replies), llm=MODEL)
        verifier.assert_called_once()
        self.assertEqual(out["report"]["question_origin"], "model")
        self.assertIn("但经批准的试点除外", verifier.call_args.args[1][0]["text"])

    def test_concept_only_evidence_survives_database_round_trip(self):
        import tempfile
        from pathlib import Path
        from app.config import config
        from app.memory import database, repository
        from app.services.source_storage import persist_source

        temp = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.object(config, "DATABASE_PATH", str(Path(temp) / "graph.db")))
        database.init_db()
        source, statement, contract = self._concept_fixture()
        version = persist_source(source_type="text", source_name="Device", title="Device", content=source)["version"]
        result = graph.save_generated_graph(
            content=source, input_type="text", source_name="Device", source_id=version["source_id"],
            source_version_id=version["id"], graph_markdown="Hydraulics", graph_mermaid="", node_payloads="",
            long_text_tier="M", long_text_chunks=[dict(text=source, char_start=0, char_end=len(source))],
            chapter_payloads=[], knowledge_contract=contract)
        self.assertFalse(result.get("error"), result)
        stored, = repository.list_graph_relations(result["current_graph_id"])
        proof, = stored["evidence"]
        self.assertEqual((proof["relation_level"], proof["quote"]), ("concept", statement))
        self.assertNotIn("fact_refs", proof)

    def test_hierarchical_chapter_scope_reaches_cards_index_witness_and_critique(self):
        source = (
            "## 第一章 总则\n"
            "### 基本规范\n"
            "章程对组织内部具有约束力。\n"
            "## 第三章 甲类组织\n"
            "### 议事规则\n"
            "除另有规定外，董事会表决由章程约定。\n"
            "## 第五章 乙类组织\n"
            "### 议事规则\n"
            "董事会实行一人一票表决制。\n"
        )
        layout = Structure(source)
        self.assertEqual(layout.heading_path(source.index("除另有规定外")), "第三章 甲类组织 / 议事规则")
        self.assertEqual(layout.heading_path(source.index("一人一票")), "第五章 乙类组织 / 议事规则")

        rows = [
            dict(subjects=["章程"], text="章程对组织内部具有约束力。", cite_ids=[3]),
            dict(subjects=["董事会"], text="董事会实行一人一票表决制。", cite_ids=[9]),
        ]
        points = reading.align(dict(key_points=rows), source, atomic=True, limit=5)
        for p in points:
            p["reading_pass"] = "initial"
        nodes = reading.render(source, "组织规范", "", points, 2)["concepts"]
        for n in nodes:
            n["card_ref"] = n["id"]
        cards = links._cards(source, nodes)
        self.assertEqual(cards[1].row()[3], "第一章 总则 / 基本规范")
        self.assertEqual(cards[2].row()[3], "第五章 乙类组织 / 议事规则")

        captured = []
        witness_line = "除另有规定外，董事会表决由章程约定。"
        replies = iter([
            {"edges": []},
            {"edges": [{"id": 1, "type": "depends", "reverse": True}]},
            {"checks": [{"id": 1, "type": "depends", "reverse": True, "quote": witness_line}]},
            {"verdicts": [{"id": 1, "verdict": "unclear", "basis": "引文属第三章甲类组织，与第五章乙类组织范围不兼容"}]},
        ])

        def capture(prompt, **kwargs):
            captured.append(prompt)
            return next(replies)

        with patch.object(links, "invoke_structured", side_effect=capture):
            result = links.generate(source, nodes, MODEL)

        # Rejected cleanly by critique; verify chapter paths were visible at every witness/critique stage.
        self.assertFalse(result["relations"])
        self.assertIn("第三章 甲类组织 / 议事规则", captured[1])  # PROOF
        self.assertIn("第三章 甲类组织 / 议事规则", captured[2])  # CHECK
        self.assertIn("第五章 乙类组织 / 议事规则", captured[2])  # CHECK facts
        critique_payload = json.loads(captured[3].splitlines()[-1])
        self.assertEqual(critique_payload["items"][0]["witness_scope"], "第三章 甲类组织 / 议事规则")

    def test_abstract_before_first_heading_is_visible_while_headingless_stays_minus_one(self):
        with_abstract = (
            "ModelX combines bidirectional encoding with autoregressive decoding.\n"
            "## 1 Method\n"
            "Masking corrupts spans of tokens.\n"
            "## 2 Analysis\n"
            "ModelX depends on Masking during pretraining.\n"
        )
        rows = [
            dict(subjects=["ModelX"], text="ModelX combines encoding and decoding.", cite_ids=[1]),
            dict(subjects=["Masking"], text="Masking corrupts spans of tokens.", cite_ids=[3]),
        ]
        points = reading.align(dict(key_points=rows), with_abstract, atomic=True, limit=5)
        nodes = reading.render(with_abstract, "Paper", "", points, 2)["concepts"]
        for n in nodes:
            n["card_ref"] = n["id"]
        cards = links._cards(with_abstract, nodes)
        self.assertEqual(cards[1].section, 0)
        self.assertEqual(cards[2].section, 1)
        self.assertTrue(concept_witness.candidates(with_abstract, list(cards.values()), set()))

        plain = "ModelX runs fast.\nMasking corrupts spans."
        plain_points = reading.align(dict(key_points=[
            dict(subjects=["ModelX"], text="ModelX runs fast.", cite_ids=[1]),
            dict(subjects=["Masking"], text="Masking corrupts spans.", cite_ids=[2]),
        ]), plain, atomic=True, limit=5)
        plain_nodes = reading.render(plain, "Plain", "", plain_points, 2)["concepts"]
        plain_cards = links._cards(plain, plain_nodes)
        self.assertEqual({c.section for c in plain_cards.values()}, {-1})


class BilingualAndRelationAdmissionTests(TestCase):
    def test_bilingual_subjects_focus_claim_risk_and_overview_grounding(self):
        source = (
            "## 1 Method\n"
            "Our text infilling replaces each span with a single mask token.\n"
            "## 2 Results\n"
            "The model outperforms earlier baselines by 3.5 points, though it may hallucinate details.\n"
            "## 3 Summary\n"
            "Overall accuracy depends on text infilling under noisy inputs.\n"
        )
        # Title-cased ASCII subject should recover exact lowercase verbatim substring from source.
        rows = [
            dict(subjects=["Text Infilling"], focus="single mask",
                 text="文本填充方案将每个片段替换为单个掩码（single mask）词元。", cite_ids=[2]),
            dict(subjects=["baselines"],
                 text="该模型在指标上高于早期基线 3.5 分，但可能会编造输入中不存在的细节。", cite_ids=[4]),
        ]
        points = reading.align(dict(key_points=rows), source, atomic=True, limit=5)
        self.assertEqual(points[0]["origin"], "model")
        self.assertEqual(points[0]["subjects"][0]["text"], "text infilling")
        self.assertEqual(points[0]["focus"]["text"], "single mask")
        self.assertEqual(fact_cards.grounded_focus(points[0], points[0]["spans"]), "single mask")
        # Bilingual improvement ("outperforms" -> "高于") + preserved hedge ("may" -> "可能") stays model-authored.
        self.assertEqual(points[1]["origin"], "model")
        # Preserved English->Chinese "if" condition stays model-authored; dropping it still triggers scope.
        self.assertFalse(claim_risk("若冻结编码器，模型得分为 36.29。", "If the encoder is frozen, the model scores 36.29."))
        self.assertTrue(claim_risk("模型得分为 36.29。", "If the encoder is frozen, the model scores 36.29."))
        # Dropping the hedge or asserting an unsupported guarantee must still trigger claim_risk.
        self.assertTrue(claim_risk("该模型必然会消除所有错误。", "The model may reduce errors."))
        self.assertTrue(claim_risk("该模型总是超越基线。", "The model may outperform baselines."))

        # Overview verification matches case-insensitively on ASCII terms without matching substrings.
        question = "Text Infilling 如何帮助模型在对比 baselines 时取得收益？"
        reply = {
            "supported": True,
            "support": [{"id": 1, "term": "text infilling"}, {"id": 2, "term": "baselines"}],
        }
        support = []
        with patch("app.services.llm.invoke_structured", return_value=reply):
            self.assertTrue(questions.verify_overview(question, points, source, MODEL, support=support))
        self.assertEqual(len(support), 2)

    def test_case_insensitive_english_witness_passes_projection_and_cache(self):
        source = (
            "## 1 Method\n"
            "Text Infilling replaces spans with one mask token.\n"
            "## 2 Model\n"
            "Decoder predicts original sequences autoregressively.\n"
            "## 3 Analysis\n"
            "Improved sequence recovery depends on text infilling and the Decoder.\n"
        )
        rows = [
            dict(subjects=["Text Infilling"], text="Text Infilling 用单掩码替换片段。", cite_ids=[2]),
            dict(subjects=["Decoder"], text="Decoder 自回归预测原序列。", cite_ids=[4]),
        ]
        points = reading.align(dict(key_points=rows), source, atomic=True, limit=5)
        for p in points:
            p["reading_pass"] = "initial"
        output = reading.render(source, "Paper", "How does Text Infilling help Decoder?", points, 2,
                                question_origin="model")
        nodes = output["knowledge_contract"]["nodes"]
        with patch.object(fact_cards, "compare_mentions", return_value={}):
            cards_list, facts = fact_cards.organize(nodes, MODEL)

        witness_line = "Improved sequence recovery depends on text infilling and the Decoder."
        replies = [
            {"edges": []},
            {"edges": [{"id": 1, "type": "depends", "reverse": True}]},
            {"checks": [{"id": 1, "type": "depends", "reverse": True, "quote": witness_line}]},
            {"verdicts": [{"id": 1, "verdict": "proven", "basis": "明确说明解码恢复依赖 text infilling"}]},
        ]
        with patch.object(links, "invoke_structured", side_effect=replies):
            generated = links.generate(source, facts, MODEL)
        projected = fact_cards.project(facts, generated)
        contract = dict(
            output["knowledge_contract"],
            nodes=cards_list,
            relations=projected["relations"],
            key_points=fact_cards.bind_points(output["knowledge_contract"]["key_points"], cards_list),
        )
        self.assertEqual(len(contract["relations"]), 1)
        self.assertTrue(fact_cards.valid_projection(contract))
        self.assertIsNotNone(graph._cache_contract(contract, source)[0])

    def test_same_chapter_non_contrast_allows_two_subject_card_and_prunes_invalid_pairs_before_review(self):
        source = (
            "## 1 Results\n"
            "Alpha and Beta achieve nearly identical accuracy on benchmark tasks.\n"
            "Alpha uses a single shared architecture for understanding and generation.\n"
            "Alpha also runs on compact hardware.\n"
        )
        rows = [
            dict(subjects=["Alpha", "Beta"], text="Alpha 与 Beta 在基准任务上精度接近。", cite_ids=[2]),
            dict(subjects=["Alpha"], text="Alpha 采用统一架构兼顾理解与生成。", cite_ids=[3]),
            dict(subjects=["Alpha"], text="Alpha 也可在轻量硬件上运行。", cite_ids=[4]),
        ]
        points = reading.align(dict(key_points=rows), source, atomic=True, limit=5)
        for p in points:
            p["reading_pass"] = "initial"
        output = reading.render(source, "Study", "", points, 3)
        nodes = output["knowledge_contract"]["nodes"]
        with patch.object(fact_cards, "compare_mentions", return_value={"N2": ("N1", True)}):
            cards_list, facts = fact_cards.organize(nodes, MODEL)

        # Proposal (2, 3) shares card_ref without focus -> must be pruned BEFORE REVIEW.
        # Proposal (1, 2) is same-chapter supports from 2-subject comparison card -> allowed in _verify.
        review_payloads = []
        replies = iter([
            {"edges": [{"from": 1, "to": 2, "type": "supports"}, {"from": 2, "to": 3, "type": "supports"}]},
            {"checks": [{"from": 1, "to": 2, "type": "supports",
                         "from_quote": "Alpha and Beta achieve nearly identical accuracy",
                         "to_quote": "single shared architecture"}]},
            {"verdicts": [{"id": 1, "verdict": "proven", "basis": "实测精度接近支撑统一架构的有效性"}]},
        ])

        def fake_invoke(prompt, **kwargs):
            if prompt.startswith(links.RULES + links.REVIEW):
                review_payloads.append(json.loads(prompt.splitlines()[-1]))
            return next(replies)

        with patch.object(links, "invoke_structured", side_effect=fake_invoke):
            generated = links.generate(source, facts, MODEL)

        self.assertEqual(len(review_payloads), 1)
        self.assertEqual(review_payloads[0]["pairs"], [[1, 2]])
        projected = fact_cards.project(facts, generated)
        self.assertEqual(len(projected["relations"]), 1)
        contract = dict(
            output["knowledge_contract"],
            nodes=cards_list,
            relations=projected["relations"],
            key_points=fact_cards.bind_points(output["knowledge_contract"]["key_points"], cards_list),
        )
        self.assertTrue(fact_cards.valid_projection(contract))

        # Contrast with the same 2-subject card sharing "Alpha" must STILL be blocked!
        card_map = links._cards(source, facts)
        self.assertIsNone(links._verify(
            card_map,
            (1, "contrast", 2, ()),
            (1, "contrast", 2, ("identical accuracy", "single shared architecture")),
        ))


class TableContextGapAndGuideTests(TestCase):
    def test_table_row_card_auto_attaches_header_and_caption_context(self):
        source = (
            "## Results\n"
            "Table 4: Translation scores (BLEU)\n"
            "| System | Fixed Encoder | Full Fine-tune |\n"
            "| --- | --- | --- |\n"
            "| ModelA | 36.2 | 38.4 |\n"
            "| ModelB | 35.0 | 37.1 |\n"
        )
        # Model cites ONLY the ModelA data row (S5), omitting caption and header.
        rows = [dict(subjects=["ModelA"], text="ModelA 在 Fixed Encoder 为 36.2，Full Fine-tune 为 38.4。", cite_ids=[5])]
        points = reading.align(dict(key_points=rows), source, atomic=True, limit=5)
        enriched = reading._attach_table_context(source, points)
        quotes = [s["quote"] for s in enriched[0]["spans"]]
        self.assertEqual(quotes[0], "| ModelA | 36.2 | 38.4 |")
        self.assertFalse(enriched[0]["spans"][0].get("context_only"))
        self.assertTrue(any("Fixed Encoder" in q and s.get("context_only")
                            for q, s in zip(quotes, enriched[0]["spans"])))
        self.assertTrue(any("Table 4" in q and s.get("context_only")
                            for q, s in zip(quotes, enriched[0]["spans"])))
        for s in enriched[0]["spans"]:
            self.assertEqual(source[s["start"]:s["end"]], s["quote"])
        enriched[0]["reading_pass"] = "initial"
        output = reading.render(source, "Translation", "How does ModelA score?", enriched, 1,
                                question_origin="model")
        contract = output["knowledge_contract"]
        with patch.object(fact_cards, "compare_mentions", return_value={}):
            cards_list, _ = fact_cards.organize(contract["nodes"], MODEL)
        projected = dict(
            contract,
            nodes=cards_list,
            key_points=fact_cards.bind_points(contract["key_points"], cards_list),
        )
        self.assertTrue(fact_cards.valid_projection(projected))
        self.assertIsNotNone(graph._cache_contract(projected, source)[0])

    def test_inter_table_prose_gap_of_700_chars_is_recovered_with_section_hint(self):
        table = "| Metric | Value |\n| --- | --- |\n| Score | 42.1 |\n"
        mid_prose = (
            "Across six evaluation benchmarks, the full fine-tuned variant consistently improved fluency. "
            "Fixed-encoder adaptation lagged behind the baseline on low-resource translation pairs. "
            "Removing sentence permutation degraded summary coherence without affecting classification scores. "
            "Adding span masking recovered both factual alignment and discourse cohesion across long inputs. "
            "Error analysis further showed that rare named entities accounted for most residual drift. "
            "These findings held across three random seeds and two tokenization vocabularies. "
            "Additional ablations confirmed that deeper decoders amplified latency without improving accuracy. "
        )
        filler = "Background setup details recorded in earlier appendix logs. " * 90
        source = f"## 1 Setup\n{filler}\n## 5 Experiments\n{table}\n{mid_prose}\n{table}\n"
        self.assertGreaterEqual(len(source), 6000)
        self.assertGreaterEqual(len(mid_prose), 600)
        self.assertLess(len(mid_prose), 1000)

        # Cover Setup and a single line of Experiments so _missed_ranges skips Section 5.
        setup_span = reading.frames(source)[1]
        native = [reading._point(setup_span["quote"], [setup_span])]
        gaps = reading._prose_gaps(source, native, [])
        exp_gaps = [g for g in gaps if "5 Experiments" in (g[0].get("title") or "")]
        self.assertTrue(exp_gaps)
        self.assertIn("Fixed-encoder adaptation", source[exp_gaps[0][1]:exp_gaps[0][2]])

    def test_reading_guide_fallback_spreads_across_whole_document(self):
        sections = [f"## Chapter {i}\nEntity{i} governs subsystem {i} behavior.\n" for i in range(1, 11)]
        source = "".join(sections)
        chunks = [{"text": s, "char_start": source.index(s)} for s in sections]
        replies = iter([
            {"key_points": [dict(subjects=[f"Entity{i}"], text=f"Entity{i} governs subsystem {i}.", cite_ids=["S2"])]}
            for i in range(1, 11)
        ] + [{"title": "System Manual", "main_question": "", "outline_order": [1, 2, 3, 4]}])
        with patch.object(questions, "verify_overview", return_value=False):
            result = reading.generate(source, chunks, "", model_budget(MODEL), lambda _: next(replies), llm=MODEL)
        guide = result["knowledge_contract"]["question_guide"]
        self.assertEqual(result["report"]["question_origin"], "source_sections")
        self.assertEqual(len(guide["answers"]), 5)
        covered_sections = [a["section"] for a in guide["answers"]]
        self.assertEqual(covered_sections[0], "Chapter 1")
        self.assertEqual(covered_sections[-1], "Chapter 10")

    def test_new_helpers_participate_in_pipeline_fingerprint(self):
        baseline = graph._generation_pipeline_fingerprint()
        self.assertTrue(baseline)
        for obj, attr in (
            (Structure, "heading_path"),
            (Structure, "table_context"),
            (reading, "_attach_table_context"),
            (concept_witness, "_phrase_flags"),
        ):
            with patch.object(obj, attr, lambda *a, **k: None):
                self.assertNotEqual(graph._generation_pipeline_fingerprint(), baseline, f"{obj}.{attr}")
