"""Offline contracts for concept cards, fact provenance and cross-section discovery."""
from copy import deepcopy
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import patch

from app.services import card_relations as links
from app.services import fact_cards, graph_generation as graph, sourced_outline as outline
from app.services.token_budget import OutputTruncated, model_budget


MODEL = SimpleNamespace(model_name="deepseek-flash", max_tokens=8192, invoke=lambda *a: None)


def fact(name, text, index):
    return {"text": text, "subjects": [name], "kind": "definition", "cite_ids": [f"S{index}"]}


def reading():
    sentences = ["滤芯去除颗粒。", "滤芯每月更换。", "砂芯属于滤芯。", "滤芯是项目的代号。"]
    source = "\n".join(sentences)
    rows = outline.align({"key_points": [fact(t[:2], t, i) for i, t in enumerate(sentences, 1)]},
                         source, atomic=True)
    for row in rows:
        row["reading_pass"] = "initial"
    return source, outline.render(source, "过滤", "", rows, len(rows))["knowledge_contract"]


def group(nodes, votes):
    with patch.object(fact_cards, "compare_mentions", return_value=votes):
        return fact_cards.organize(nodes, MODEL)


def edge(a, b, evidence, kind="example"):
    return {"from": a, "to": b, "id": a + b, "claim": "实例", "relation_type": kind,
            "directed": kind != "contrast", "evidence": evidence, "review_status": "pending"}


def fold(facts, *edges):
    rows = [{"relation_id": e["id"], "status": "mapped"} for e in edges]
    return fact_cards.project(facts, {"relations": list(edges), "claim_audit": rows,
                                      "claims_extracted": len(edges)})


class ConceptProjectionTests(TestCase):
    def setUp(self):
        self.source, self.contract = reading()
        self.nodes = self.contract["nodes"]
        self.cards, self.facts = group(self.nodes, {"N1": ("N0", True), "N3": ("N0", False)})

    def test_same_word_different_sense_and_distinct_statements(self):
        self.assertEqual([n["fact_ids"] for n in self.cards], [["kp-1", "kp-2"], ["kp-3"], ["kp-4"]])
        self.assertEqual(self.cards[0]["note"], "• 滤芯去除颗粒。\n• 滤芯每月更换。")
        self.assertEqual(len(self.cards[0]["evidence"]), 2)
        self.assertEqual(len(self.nodes), 4)
        self.assertEqual(len(group(self.nodes, {})[0]), 4)

    def test_no_comparison_binding_or_fabricated_anchor(self):
        self.nodes[1]["subjects"].append({"text": "更换", "start": 12, "end": 14})
        with patch.object(fact_cards, "compare_mentions", return_value={}) as compare:
            fact_cards.organize(self.nodes, MODEL)
        self.assertEqual([pair[1]["id"] for pair in compare.call_args.args[0]], ["N3"])
        self.assertEqual(len(group(self.nodes, {"N3": ("N2", True)})[0]), 4)

    def test_card_storage_limits_cannot_drop_an_overflow_fact(self):
        self.nodes[0]["note"] = "滤芯" * 1999
        cards, facts = group(self.nodes, {"N1": ("N0", True)})
        self.assertEqual(len(cards), 4)
        self.assertEqual(facts[1]["card_ref"], "N1")

    def test_membership_cache_rejects_missing_duplicate_or_shifted_evidence(self):
        contract = dict(self.contract, nodes=self.cards,
                        key_points=fact_cards.bind_points(self.contract["key_points"], self.cards))
        self.assertTrue(fact_cards.valid_projection(contract))
        for edit in ("membership", "duplicate", "evidence", "note"):
            copy = deepcopy(contract)
            if edit == "membership":
                copy["key_points"][1]["card_id"] = "N2"
            elif edit == "duplicate":
                copy["nodes"][0]["fact_ids"].append("kp-2")
            elif edit == "note":
                copy["nodes"][0]["note"] = "用户修改"
            else:
                copy["nodes"][0]["evidence"] = copy["nodes"][0]["evidence"][:1]
            self.assertFalse(fact_cards.valid_projection(copy))
            self.assertIsNone(graph._cache_contract(copy, self.source)[0])

    def test_membership_does_not_create_a_relation(self):
        result = fold(self.facts, edge("N0", "N1", self.nodes[0]["evidence"]))
        self.assertFalse(result["relations"])
        self.assertEqual(result["claim_audit"][0]["stage"], "same_concept")

    def test_duplicate_proof_merges_but_opposite_direction_is_withheld(self):
        x, y, z = (n["evidence"] for n in self.nodes[:3])
        one, two = edge("N0", "N2", x + z), edge("N1", "N2", y + z)
        result = fold(self.facts, one, two)
        relation, = result["relations"]
        self.assertEqual(relation["fact_pairs"], [["kp-1", "kp-3"], ["kp-2", "kp-3"]])
        self.assertEqual(relation["evidence"], x + y + z)
        self.assertEqual(len({r["relation_id"] for r in result["claim_audit"]}), 1)
        result = fold(self.facts, one, edge("N2", "N1", z + y))
        self.assertFalse(result["relations"])
        self.assertEqual(result["claims_skipped"], 2)

    def test_cache_cannot_move_a_proof_between_facts_of_one_card(self):
        e = edge("N0", "N2", self.nodes[0]["evidence"] + self.nodes[2]["evidence"])
        contract = dict(self.contract, nodes=self.cards, relations=fold(self.facts, e)["relations"],
                        key_points=fact_cards.bind_points(self.contract["key_points"], self.cards))
        self.assertTrue(fact_cards.valid_projection(contract))
        contract["relations"][0]["fact_pairs"] = [["kp-2", "kp-3"]]
        self.assertFalse(fact_cards.valid_projection(contract))

    def save(self, contract):
        from contextlib import ExitStack
        with ExitStack() as stack:
            for name in ("begin_generation_commit", "save_content_chunks", "record_generation_saved",
                         "record_persisted_graph_id"):
                stack.enter_context(patch.object(graph, name))
            stack.enter_context(patch.object(graph, "ensure_generation_source", return_value=("s", "v")))
            create = stack.enter_context(patch.object(graph, "repo_create_graph", return_value="g"))
            store = stack.enter_context(patch.object(graph.repository, "save_graph_structure"))
            result = graph.save_generated_graph(
                content=self.source, input_type="URL", source_name="测试", source_id="s", source_version_id="v",
                graph_markdown="测试", graph_mermaid="", node_payloads="", long_text_tier="M",
                long_text_chunks=[{"text": self.source}], chapter_payloads=[], knowledge_contract=contract)
        return result, create, store

    def test_save_rebinds_every_fact_to_the_persisted_card_and_leaves_cache_local(self):
        contract = dict(self.contract, nodes=self.cards,
                        key_points=fact_cards.bind_points(self.contract["key_points"], self.cards))
        result, _, store = self.save(contract)
        self.assertEqual(result["current_graph_id"], "g")
        _, nodes, _, saved = store.call_args.args
        self.assertEqual([p["card_id"] for p in saved["key_points"]], [nodes[i]["id"] for i in (0, 0, 1, 2)])
        self.assertEqual(contract["key_points"][1]["card_id"], "N0")

    def test_corrupt_membership_stops_before_graph_insert(self):
        contract = dict(self.contract, nodes=self.cards,
                        key_points=fact_cards.bind_points(self.contract["key_points"], self.cards))
        contract["key_points"][1]["card_id"] = "N3"
        result, create, store = self.save(contract)
        self.assertIn("error", result)
        create.assert_not_called()
        store.assert_not_called()

    def test_incomplete_verification_warns_even_when_the_core_can_be_saved(self):
        job = {}
        def partial(result, source, model):
            result["knowledge_contract"]["relation_generation"] = {"status": "partial", "candidate_count": 0}

        fields = dict(mermaid="", markdown="内容", report={"tier": "M"}, knowledge_contract=self.contract,
                      chunks=[{"text": self.source}])
        with patch.object(graph, "map_reduce", return_value=fields), patch.object(graph, "classify_content", return_value="M"), \
                patch.object(graph, "current_job", return_value=job), \
                patch.object(graph, "_generate_source_bound_relation_candidates", side_effect=partial):
            result = graph._generate_graph_fields_impl(self.source, llm=MODEL)
        self.assertNotIn("error", result)
        self.assertIn("关系核验未完成", job["_postprocess_warnings"][0])

    def test_no_edges_still_renders_one_node_per_card(self):
        fields = {"long_text_tier": "M", "knowledge_contract": self.contract,
                  "graph_mermaid": "graph TD", "long_text_report": {}}
        with patch.object(fact_cards, "compare_mentions", return_value={"N1": ("N0", True)}), \
                patch.object(links, "invoke_structured", return_value={"edges": []}):
            graph._generate_source_bound_relation_candidates(fields, self.source, MODEL)
        self.assertEqual(fields["graph_mermaid"].count('["'), 3)
        self.assertNotIn("-->", fields["graph_mermaid"])
        self.assertEqual(fields["long_text_report"]["reading_facts"], 4)
        self.assertTrue(fact_cards.valid_projection(fields["knowledge_contract"]))


class CoverageTests(TestCase):
    source = "## 工程\n### 入口\n水泵进水。\n### 中段\n闸门节流。\n### 末端\n水池蓄水。"

    def reread(self, invoke):
        offset = self.source.index("闸门")
        return outline._reread(self.source, [{"spans": [{"start": offset}]}],
                               model_budget(MODEL), "", invoke)

    def test_discontinuous_reread_retains_global_offsets_and_leaves_first_pass_intact(self):
        def invoke(prompt):
            self.assertNotIn("闸门", prompt)
            return {"key_points": [fact("水泵", "水泵进水。", 2), fact("水池", "水池蓄水。", 4)]}
        rows = self.reread(invoke)
        self.assertEqual([p["reading_pass"] for p in rows], ["reread", "reread"])
        for p in rows:
            self.assertEqual(p["subjects"][0]["start"], self.source.index(p["label"]))
            s, = p["spans"]
            self.assertEqual(self.source[s["start"]:s["end"]], s["quote"])

    def test_titles_cross_section_splicing_and_out_of_range_are_rejected(self):
        for ids in (["S1"], ["S2", "S4"], ["S9"]):
            row = dict(fact("水池", "水池进水。", 4), cite_ids=ids)
            self.assertFalse(self.reread(lambda prompt: {"key_points": [row]}))

    def test_truncation_allows_verbatim_fallback_and_no_fake_native_credit(self):
        def fail(prompt):
            raise OutputTruncated("cut")
        self.assertFalse(self.reread(fail))
        rows = outline._uncovered_sections(self.source, [], 3)
        self.assertEqual(len(rows), 3)
        self.assertTrue(all(p["reading_pass"] == "supplement" and p["origin"] == "extract" for p in rows))


class WitnessTests(TestCase):
    source = ("## 材料\n砂芯用于过滤水。\n## 器件\n滤芯是一种净化装置。\n"
              "## 分类\n砂芯属于可替换滤芯的一个具体实例。")

    def setUp(self):
        from app.services import concept_witness
        self.w = concept_witness
        points = outline.align({"key_points": [fact("砂芯", "砂芯用于过滤水。", 2),
                                               fact("滤芯", "滤芯是一种净化装置。", 4)]},
                               self.source, atomic=True)
        nodes = outline.render(self.source, "过滤", "", points, 2)["concepts"]
        for n in nodes:
            n["card_ref"] = n["id"]
        self.cards = links._cards(self.source, nodes)
        self.vote = {"id": 1, "type": "example", "reverse": True}
        self.check = dict(self.vote, quote=self.source.splitlines()[-1])

    def verify(self, checks):
        with patch.object(links, "invoke_structured", side_effect=[{"edges": [self.vote]}, {"checks": checks}]):
            pairs = self.w.verify(self.source, self.cards, {}, MODEL, model_budget(MODEL), [])
        self.assertEqual(len(pairs), 1)
        return pairs[0][1]

    def test_three_distinct_quotes_and_independent_direction(self):
        relation = self.verify([self.check])
        self.assertEqual((relation["from"], relation["to"]), ("N1", "N0"))
        self.assertEqual(len(relation["evidence"]), 3)
        self.assertEqual(relation["review_status"], "pending")
        for s in relation["evidence"]:
            self.assertEqual(self.source[s["start"]:s["end"]], s["quote"])

    def test_mention_is_only_a_candidate_and_incomplete_or_conflicting_proofs_fail(self):
        for rows in ([], [dict(self.check, quote="砂芯")], [dict(self.check, quote="滤芯属于砂芯")],
                     [dict(self.check, reverse=False)], [dict(self.check, type="contains")],
                     [dict(self.check, reverse=1)], [self.check, self.check]):
            self.assertIsNone(self.verify(rows))

    def test_no_question_code_fence_or_duplicate_candidate(self):
        prefix = self.source[:self.source.rindex("\n")]
        for suffix in ("\n砂芯和滤芯有什么区别？", "\n~~~\n砂芯是滤芯的一个具体实例。\n~~~"):
            self.assertFalse(self.w.candidates(prefix + suffix, list(self.cards.values()), {}))
        self.assertFalse(self.w.candidates(self.source, list(self.cards.values()), {(1, 2)}))

    def test_ambiguous_name_fails_closed(self):
        original = self.cards[1]
        ambiguous = links.Card(3, dict(original.node, card_ref="other"), original.spans, "", 0)
        self.assertFalse(self.w.candidates(self.source, [*self.cards.values(), ambiguous], {}))

    def test_table_header_does_not_displace_complementary_sentences(self):
        source = (self.source + "\n| 砂芯 | 滤芯 |\n|---|---|\n| 砂芯 | 滤芯 |\n\n"
                  "砂芯属于滤芯，但仅在小型设备内使用。\n砂芯属于滤芯，但仅在小型设备内使用。\n"
                  "冬季更换滤芯时不一定需要更换砂芯。\n另有一种滤芯完全不含砂芯。")
        items = self.w.candidates(source, list(self.cards.values()), set())
        self.assertEqual(len(items), 3)
        self.assertEqual(len({s["quote"] for _, _, s in items}), 3)
        for _, pair, s in items:
            self.assertEqual(pair, (1, 2))
            self.assertNotIn("|", s["quote"])
            self.assertEqual(source[s["start"]:s["end"]], s["quote"])

    def test_new_evidence_can_resolve_insufficient_but_not_conflicting_votes(self):
        source = self.source + "\n砂芯属于滤芯的一种，仅用于原水处理。"
        second = dict(self.vote, id=2)
        for reverse in (True, False):
            checks = [self.check, dict(second, quote=source.splitlines()[-1], reverse=reverse)]
            with patch.object(links, "invoke_structured", side_effect=[
                {"edges": [self.vote, second]}, {"checks": checks}
            ]):
                result = self.w.verify(source, self.cards, set(), MODEL, model_budget(MODEL), [])
            self.assertEqual(len(result), 1)
            self.assertEqual(bool(result[0][1]), reverse)

    def test_missing_proposal_is_not_a_veto_on_independent_originals(self):
        pair = (1, 2)
        self.assertFalse(links._witness_exclusions(self.cards, {pair: None}, {}))
        for status in ("confirmed", "contradicted"):
            self.assertEqual(links._witness_exclusions(self.cards, {pair: None}, {pair: status}), {pair})

    def test_index_rules_invalidate_old_cache(self):
        original = graph._generation_pipeline_fingerprint()
        self.assertTrue(original)
        with patch.object(self.w, "CHECK", "changed"):
            self.assertNotEqual(original, graph._generation_pipeline_fingerprint())


class WindowTests(TestCase):
    def test_keep_unique_late_section_within_window_limit(self):
        terms = [f"站点{i}记录水位。" for i in range(15)]
        body = "\n".join(["## 上游", *terms, "## 下游", "出口记录流量。"])
        rows = [fact("站点", t, i+2) for i,t in enumerate(terms)]
        rows.append(fact("出口", "出口记录流量。", 18))
        points = outline.align({"key_points": rows, "outline_order": [1, 2]}, body,
                               offset=123, atomic=True, limit=10)
        self.assertEqual(len(points), 10)
        self.assertEqual(points[-1]["text"], "出口记录流量。")
        self.assertEqual([p["text"] for p in points[:2]], terms[:2])

    def test_refocus_uses_distinct_sections_only(self):
        source = "## 入口\n水泵控制进水。\n## 出口\n闸门调节出水。"
        points = outline.align({"key_points": [fact("水泵", "水泵控制进水。", 2),
                                               fact("闸门", "闸门调节出水。", 4)]}, source, atomic=True)
        def ask(prompt):
            self.assertIn("水泵控制进水", prompt)
            self.assertIn("闸门调节出水", prompt)
            return {"answer_ids": [1, 2], "core_answer": "水泵控制进水，闸门调节出水。",
                    "main_question": "水泵和闸门怎样控制水位？"}
        for rows, expected in ((points[:1], ""), (points, "水泵和闸门怎样控制水位？")):
            q = outline._focus_question(rows, rows, source, model_budget(MODEL), ask)
            self.assertEqual(q.get("main_question", ""), expected)

    def test_single_chapter_outline_rebalances_without_inventing_an_answer(self):
        parts = ["## 上游\n水泵推动进水。", "## 下游\n" + "\n".join(f"闸门{i}负责出水。" for i in range(9))]
        source = "\n".join(parts)
        chunks = [{"text": parts[0], "char_start": 0}, {"text": parts[1], "char_start": len(parts[0])+1}]
        outputs = iter([{"title": "进出水控制", "key_points": [fact("水泵", "水泵推动进水。", 2)]},
                        {"key_points": [fact(f"闸门{i}", f"闸门{i}负责出水。", i+2) for i in range(9)]},
                        {"title": "闸门", "main_question": "怎样操作闸门？", "outline_order": list(range(2, 10))}])
        with patch.object(outline.question_grounding, "verify_overview", return_value=False):
            result = outline.generate(source, chunks, "", model_budget(MODEL), lambda req: next(outputs), llm=MODEL)
        self.assertTrue(result["report"]["reduction"]["rebalanced"])
        self.assertIn("水泵", result["markdown"].split("## 补充依据")[0])
        self.assertEqual(result["title"], "进出水控制")
        self.assertEqual(result["report"]["question_origin"], "source_sections")
