"""Offline exercise of source-local fact identity, independent votes and coverage."""
from copy import deepcopy
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import patch

from app.services import card_relations as links, concept_witness, fact_cards
from app.services import graph_generation as graph, question_grounding as questions, sourced_outline as reading
from app.services.token_budget import model_budget


MODEL = SimpleNamespace(model_name="deepseek-flash", max_tokens=8192, invoke=lambda *a: None)


def material(items):
    source = "\n".join(f"## Section {i}\n{text}" for i, (_, _, text) in enumerate(items, 1))
    rows = [dict(subjects=[subject], focus=focus, text=text, cite_ids=[2*i])
            for i, (subject, focus, text) in enumerate(items, 1)]
    points = reading.align(dict(key_points=rows), source, atomic=True, limit=len(rows))
    for point in points:
        point["reading_pass"] = "initial"
    return source, points


class FactFocusTests(TestCase):
    items = [("滤池", "粗砂", "滤池的粗砂在进水端截留大颗粒。"),
             ("滤池", "细砂", "滤池的细砂在出水端截留小颗粒。"),
             ("滤池", "维护", "滤池的维护由值班员负责。")]

    def setUp(self):
        self.source, self.points = material(self.items)
        self.proposal = {"from": 1, "to": 2, "type": "contrast"}
        self.check = dict(self.proposal, from_quote="粗砂在进水端截留大颗粒", to_quote="细砂在出水端截留小颗粒")
        self.vote = dict(id=1, joint=True, left=self.items[0][2], right=self.items[1][2],
                         basis="两处滤材的截留粒径不同", verdict="proven")

    def generate(self, vote, *, same=True, points=None):
        output = reading.render(self.source, "净水", "滤池如何处理不同粒径？", points or self.points, 3,
                                question_origin="model")
        fields = dict(long_text_tier="M", knowledge_contract=output["knowledge_contract"],
                      graph_mermaid=output["mermaid"], long_text_report={})
        votes = {"N1": ("N0", same), "N2": ("N0", True)}
        replies = [{"edges": [self.proposal]}, {"checks": [self.check]}, {"verdicts": [vote]}]
        with patch.object(fact_cards, "compare_mentions", return_value=votes), \
                patch.object(links, "invoke_structured", side_effect=replies):
            graph._generate_source_bound_relation_candidates(fields, self.source, MODEL)
        contract = fields["knowledge_contract"]
        self.assertEqual(contract["relation_generation"]["status"], "completed")
        self.assertTrue(fact_cards.valid_projection(contract))
        return contract

    def test_only_proven_facts_split_their_owner_and_other_fact_remains_bound(self):
        result = self.generate(self.vote)
        self.assertEqual([n["label"] for n in result["nodes"]], ["滤池 · 粗砂", "滤池 · 细砂", "滤池"])
        self.assertEqual([p["card_id"] for p in result["key_points"]], ["N0", "N1", "N2"])
        edge, = result["relations"]
        self.assertEqual(edge["fact_pairs"], [["kp-1", "kp-2"]])
        self.assertEqual(edge["review_status"], "pending")
        self.assertEqual(edge["fact_proofs"][0]["joint_quotes"], [self.vote["left"], self.vote["right"]])
        self.assertIsNotNone(graph._cache_contract(result, self.source)[0])
        self.assertTrue(all(s.get("fact_refs") for s in fact_cards.relation_evidence(edge)))

    def test_tampering_with_facet_or_evidence_invalidates_cache(self):
        original = self.generate(self.vote)
        for kind in ("label", "position", "joint", "missing", "stripped"):
            result = deepcopy(original)
            if kind == "label":
                result["nodes"][0]["label"] = "滤池 · 细砂"
            elif kind == "stripped":
                for node in result["nodes"]:
                    node.pop("fact_detail", None)
                del result["relations"][0]["fact_proofs"][0]["joint_quotes"]
            elif kind == "position":
                result["key_points"][0]["focus"]["start"] += 1
            elif kind == "missing":
                result["relations"] = []
            else:
                result["relations"][0]["fact_proofs"][0]["joint_quotes"].reverse()
            self.assertFalse(fact_cards.valid_projection(result), kind)

    def test_fact_detail_survives_database_round_trip(self):
        import tempfile
        from pathlib import Path
        from app.config import config
        from app.memory import database, repository
        from app.services.source_storage import persist_source

        temp = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.object(config, "DATABASE_PATH", str(Path(temp) / "graph.db")))
        database.init_db()
        contract = self.generate(self.vote)
        version = persist_source(source_type="text", source_name="净水", title="净水", content=self.source)["version"]
        result = graph.save_generated_graph(
            content=self.source, input_type="text", source_name="净水", source_id=version["source_id"],
            source_version_id=version["id"], graph_markdown="净水", graph_mermaid="", node_payloads="",
            long_text_tier="M", long_text_chunks=[dict(text=self.source, char_start=0, char_end=len(self.source))],
            chapter_payloads=[], knowledge_contract=contract)
        self.assertFalse(result.get("error"), result)
        gid = result["current_graph_id"]
        edge, = repository.list_graph_relations(gid)
        points = {p["id"]: p for p in repository.get_graph_content_contract(gid)["key_points"]}
        for i, side in enumerate(("from_node_id", "to_node_id"), 1):
            point = points[f"kp-{i}"]
            self.assertEqual(point["card_id"], edge[side])
            focus = point["focus"]
            self.assertEqual(self.source[focus["start"]:focus["end"]], self.items[i-1][1])
        self.assertNotIn(points["kp-3"]["card_id"], (edge["from_node_id"], edge["to_node_id"]))

    def test_unclear_or_duplicate_mention_never_manufactures_detail_cards(self):
        for change in (dict(joint=False), dict(left="滤池"), dict(left=self.vote["right"]),
                       dict(verdict="parallel"), dict(right="滤池的虚构对象截留小颗粒")):
            result = self.generate(dict(self.vote, **change))
            self.assertFalse(result["relations"])
            self.assertEqual(len(result["nodes"]), 1)
        self.assertFalse(self.generate(self.vote, same=False)["relations"])
        pts = deepcopy(self.points)
        del pts[0]["focus"]
        self.assertFalse(self.generate(self.vote, points=pts)["relations"])

    def test_body_only_subjects_and_focus(self):
        body = "The composite retains water."
        context = [dict(start=0, end=6, quote="Sensor")]
        row = dict(subjects=["Sensor"], text="Sensor retains water.", focus="water", cite_ids=[1, 2])
        p, = reading.align(dict(key_points=[row]), body, 7, context=context, atomic=True)
        self.assertNotIn("subjects", p)
        for value in ("composite", "waterfall", "wate", "Sensor", "##", "42"):
            row.update(subjects=["composite"], focus=value, text=body)
            p, = reading.align(dict(key_points=[row]), body, 7, context=context, atomic=True)
            self.assertNotIn("focus", p)

    def test_overlapping_claims_do_not_establish_unique_roles(self):
        text = "电站使用水轮机和调速器。"
        rows = [dict(subjects=["电站"], text="电站使用" + name, focus=name, cite_ids=[1])
                for name in ("水轮机", "调速器")]
        points = reading.align(dict(key_points=rows), text, atomic=True)
        self.assertFalse(fact_cards.distinct_focus(*reading.render(text, "", "", points, 2)["concepts"]))


class DiscoveryTests(TestCase):
    def setUp(self):
        self.source, points = material([
            ("Rotor", "bearing", "Rotor bearing wear is measured weekly."),
            ("Rotor", "coolant", "Rotor coolant runs through a sealed tube."),
            ("Pump", "valve", "Pump valve pressure is measured at the outlet.")])
        nodes = reading.render(self.source, "Cooling", "", points, 3)["concepts"]
        with patch.object(fact_cards, "compare_mentions", return_value={"N1": ("N0", True)}):
            _, self.facts = fact_cards.organize(nodes, MODEL)

    def discover(self, statement):
        source = self.source + "\n## Mechanism\n" + statement
        return concept_witness.candidates(source, list(links._cards(source, self.facts).values()), set())

    def test_specific_witness_selects_second_fact_and_tie_abstains(self):
        _, pair, _ = self.discover("Rotor coolant circulation depends on the Pump.")[0]
        self.assertEqual(pair, (2, 3))
        self.assertFalse(self.discover("Rotor operation depends on the Pump."))
        self.assertFalse(self.discover("Rotor bearing and coolant both depend on the Pump."))
        self.assertFalse(self.discover("Rotor bearings are measured weekly using the Pump."))
        self.assertFalse(self.discover("Rotor bearing and coolant are measured weekly using the Pump."))

    def test_abbreviated_proof_cannot_drop_disambiguating_focus(self):
        statement = "With coolant, Rotor circulation depends on the Pump."
        group = self.discover(statement)
        cards = links._cards(self.source, self.facts)
        vote = dict(id=1, type="depends", reverse=False, quote="Rotor circulation depends on the Pump.")
        self.assertTrue(group)
        self.assertFalse(concept_witness._parse([vote], group, cards, links.TYPES, check=True))
        self.assertTrue(concept_witness._parse([dict(vote, quote=statement)], group, cards, links.TYPES, check=True))

    def test_reorder_facts_does_not_change_witness_owner(self):
        self.facts.reverse()
        _, pair, _ = self.discover("Rotor coolant circulation depends on the Pump.")[0]
        self.assertEqual({self.facts[i-1]["fact_id"] for i in pair}, {"kp-2", "kp-3"})

    def test_adjacent_words_not_required_to_consider_distinct_facets_across_chapters(self):
        cards = list(links._cards(self.source, self.facts).values())
        self.assertIn((1, 2), links._bridges(cards, {}, 4))
        self.assertNotIn((1, 2), links._bridges(cards, {(1, 2): None}, 4))
        cards[1].node["card_ref"] = "N1"
        self.assertNotIn((1, 2), links._bridges(cards, {}, 4))

    def test_short_document_gets_witness_check_with_no_direct_edges(self):
        statement = "Rotor coolant circulation depends on the Pump."
        source = self.source + "\n## Mechanism\n" + statement
        vote = dict(id=1, type="depends", reverse=False)
        responses = [{"edges": []}, {"edges": [vote]}, {"checks": [dict(vote, quote=statement)]},
                     {"verdicts": [dict(id=1, verdict="proven", basis="明确指出冷却液循环依赖泵")] }]
        with patch.object(links, "invoke_structured", side_effect=responses):
            result = fact_cards.project(self.facts, links.generate(source, self.facts, MODEL))
        edge, = result["relations"]
        self.assertEqual(edge["fact_pairs"], [["kp-2", "kp-3"]])
        self.assertEqual(edge["witnesses"][0]["quote"], statement)
        self.assertEqual((edge["from"], edge["to"]), ("N0", "N2"))

    def test_focus_retrieves_across_sections_but_cannot_overturn_a_rejection(self):
        source, points = material([("Forest", "canopy", "Forest canopy blocks incoming sunlight."),
                                   ("Orchid", "growth", "Orchid growth requires dense canopy.")])
        nodes = reading.render(source, "Ecology", "", points, 2)["concepts"]
        cards = list(links._cards(source, [dict(n, card_ref=n["id"]) for n in nodes]).values())
        self.assertEqual(links._bridges(cards, {}, 3), [(1, 2)])
        self.assertFalse(links._bridges(cards, {(1, 2): None}, 3))


class ReadingTests(TestCase):
    def test_dense_evidence_gets_more_slots_with_same_total_window_allowance(self):
        short = "One site was monitored. "
        long = "Over the following year no change in temperature was observed. " * 16
        text = "".join(f"## Site {i}\n{short if i < 8 else long}\n" for i in range(16))
        first, second = reading._section_parts(text, 41, 32)
        self.assertEqual(first[0] + second[0], text)
        self.assertEqual(second[1], 41 + len(first[0]))
        self.assertEqual(first[2] + second[2], 36)
        self.assertGreaterEqual(first[2], 8)
        self.assertGreater(second[2], first[2])

    def test_long_english_results_are_reread_even_if_the_lead_fact_was_covered(self):
        intro = "The meadow experiment used paired plots."
        text = ("## Results\n" + intro + "\n" +
                "Shaded plots retained more water after each spring storm. " * 120 +
                "\n## Discussion\nAutumn storms were not observed.")
        initial = [s for s in reading.frames(text) if s["quote"] in (intro, "Autumn storms were not observed.")]
        native = [reading._point(s["quote"], [s]) for s in initial]
        self.assertFalse(list(reading._missed_ranges(text, native)))
        calls = []

        def answer(prompt):
            calls.append(prompt)
            self.assertNotIn(intro, prompt)
            self.assertNotIn("Autumn storms", prompt)
            return {"key_points": [dict(subjects=["Shaded plots"], text="Shaded plots 留住了更多水分。",
                                        cite_ids=["S1"], kind="conclusion")]}

        extra = reading._reread(text, native, model_budget(MODEL), "", answer)
        self.assertGreater(len(extra), 0)
        self.assertLessEqual(len(calls), 3)
        self.assertTrue(all(r["origin"] == "model" and r["reading_pass"] == "reread" for r in extra))
        span = extra[0]["spans"][0]
        self.assertEqual(span["quote"], text[span["start"]:span["end"]])
        self.assertEqual(extra[0]["subjects"][0]["start"], text.index("Shaded"))

    def test_no_reread_of_code_table_or_bibliography(self):
        prose = "The same laboratory recorded the samples after each storm. " * 50
        text = ("## Study\n~~~text\n" + prose + "\n~~~\n| location | reading |\n| --- | --- |\n"
                + ("| meadow | " + prose + " |\n") + "## References\n" + prose)
        self.assertFalse(reading._prose_gaps(text, [], []))

    def test_reference_subtree_is_not_an_omitted_answer(self):
        text = ("## Method\nPair all records.\n## 6. References\n### Studies\nFormal sources list.\n"
                "## Appendix\nRaw measurements are paired.")
        self.assertEqual([h["title"] for h, _, _ in reading._missed_ranges(text, [])], ["Method", "Appendix"])
        self.assertEqual([p["label"] for p in reading._uncovered_sections(text, [], 12)], ["Method", "Appendix"])

    def test_supplement_or_quantity_mismatch_cannot_claim_native_coverage(self):
        source = "The meadow retained 4 mm per storm."
        item = dict(text="The meadow retained 40 mm.", subjects=["meadow"], cite_ids=[1])
        point, = reading.align(dict(key_points=[item]), source, atomic=True)
        self.assertEqual(point["origin"], "extract")
        self.assertEqual(point["text"], source)

    def test_concept_may_recur_as_representative_with_different_anchored_facts(self):
        source, points = material([("Sensor", "pressure", "Sensor pressure drops after heating."),
                                   ("Sensor", "voltage", "Sensor voltage rises after heating.")])
        self.assertEqual(reading._representatives(points, source), points)

    def test_dense_question_requires_a_single_objective_and_nonredundant_support(self):
        source, points = material([
            ("meadow", "retention", "In spring the meadow showed greater retention."),
            ("meadow", "shade", "The meadow retained more water under shade."),
            *[(f"Site{i}", "", f"Site{i} was marked with a wooden stake.") for i in range(8)],
        ])
        self.assertEqual(len(points), 10)
        question = "春季 shade 对草地 retention 有何影响？"
        proof = [dict(id=1, term="retention", missing="缺少测量结果"),
                 dict(id=2, term="shade", missing="缺少影响因素")]
        vote = dict(supported=True, support=proof, goal="retention")
        for response, expected in [
            (vote, True), (dict(vote, goal="outcome"), False),
            (dict(vote, support=[proof[0], dict(proof[1], missing=proof[0]["missing"])]), False),
            (dict(vote, support=[proof[0], proof[0]]), False),
            (dict(vote, support=[proof[0], dict(proof[1], term="had")]), False),
            (dict(vote, supported=False), False),
        ]:
            support = []
            with patch("app.services.llm.invoke_structured", return_value=response):
                self.assertEqual(questions.verify_overview(question, points, source, MODEL, support=support),
                                 expected)
            self.assertEqual(len(support), 2 if expected else 0)

    def test_embedded_identifier_is_not_a_question_anchor(self):
        self.assertFalse(questions._in_text("art", "A cart was measured."))
        self.assertTrue(questions._in_text("art", "现代art的特征"))
