"""Adversarial scripts for document-local decisions, no remote model."""
import json
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import patch, Mock

from app.services import card_relations, fact_cards, graph_generation, llm, sourced_outline
from tests import test_generation_card_relations as votes
from tests import test_generation_fact_cards as facts


class ProofTests(TestCase):
    def test_fact_bindings_survive_real_sqlite_save_and_reload(self):
        import tempfile
        from pathlib import Path
        from app.config import config
        from app.memory import database, repository
        from app.services.source_storage import persist_source

        temp = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.object(config, "DATABASE_PATH", str(Path(temp)/"graph.db")))
        database.init_db()
        source, contract = facts.reading()
        v = persist_source(source_type="text", source_name="试验", title="试验", content=source)["version"]
        nodes = contract["nodes"]
        cards, inputs = facts.group(nodes, {"N1": ("N0", True)})
        x, y, z = [n["evidence"] for n in nodes[:3]]
        result = facts.fold(inputs, facts.edge("N0", "N2", x+z), facts.edge("N1", "N2", y+z))
        contract.update(nodes=cards, relations=result["relations"],
                        key_points=fact_cards.bind_points(contract["key_points"], cards))
        guide = {"scope": "topic", "origin": "source_topic", "answers": [
            {"fact_id": "kp-1", "start": x[0]["start"], "end": x[0]["end"]}], "followups": []}
        contract["question_guide"] = guide
        saved = graph_generation.save_generated_graph(
            content=source, input_type="text", source_name="试验", source_id=v["source_id"], source_version_id=v["id"],
            graph_markdown="过滤", graph_mermaid="", node_payloads="", long_text_tier="M",
            long_text_chunks=[{"text": source, "char_start": 0, "char_end": len(source)}],
            chapter_payloads=[], knowledge_contract=contract)
        self.assertFalse(saved.get("error"), saved)
        gid = saved["current_graph_id"]
        relation, = repository.list_graph_relations(gid)
        stored = repository.get_graph_content_contract(gid)
        self.assertEqual(stored["sources"][0]["question_guide"], guide)
        self.assertEqual(stored["sources"][0]["source_version_id"], v["id"])
        lookup = {p["id"]: p for p in stored["key_points"]}
        for span in relation["evidence"]:
            self.assertEqual(span["quote"], source[span["start"]:span["end"]])
            for row in span["fact_refs"]:
                a, b = row["facts"]
                self.assertEqual(lookup[a]["card_id"], relation["from_node_id"])
                self.assertEqual(lookup[b]["card_id"], relation["to_node_id"])
        self.assertEqual([len(s["fact_refs"]) for s in relation["evidence"]], [1, 1, 2])

    def test_column_labels_cannot_be_a_claim_and_substrings_keep_the_premise(self):
        source = "|材料|编号|\n|---|---|\n|冰晶|X|\n\n仅在低温下，冰晶可能保持稳定。"
        header = source.splitlines()[0]
        node = {"id": "n", "label": "材料", "note": header,
                "evidence": [{"start": 0, "end": len(header), "quote": header}]}
        self.assertFalse(card_relations._cards(source, [node]))
        clause = source.splitlines()[-1]
        row, = sourced_outline.align({"key_points": [facts.fact("冰晶", "保持稳定。", 1)]}, clause, atomic=True)
        self.assertEqual(row["text"], clause)
        self.assertEqual(row["origin"], "extract")

    def test_projection_retains_each_proof_and_rejects_swapping_with_same_union(self):
        source, contract = facts.reading()
        nodes = contract["nodes"]
        cards, inputs = facts.group(nodes, {"N1": ("N0", True)})
        x, y, z = [n["evidence"] for n in nodes[:3]]
        one = facts.edge("N0", "N2", x+z)
        two = facts.edge("N1", "N2", y+z)
        result = facts.fold(inputs, one, two)
        contract.update(nodes=cards, relations=result["relations"],
                        key_points=fact_cards.bind_points(contract["key_points"], cards))
        saved = graph_generation._cache_contract(contract, source)[0]
        self.assertIsNotNone(saved)
        p, q = saved["relations"][0]["fact_proofs"]
        self.assertEqual(p["facts"], ["kp-1", "kp-3"])
        self.assertEqual(q["facts"], ["kp-2", "kp-3"])
        p["spans"], q["spans"] = q["spans"], p["spans"]
        self.assertIsNone(graph_generation._cache_contract(saved, source)[0])

    def test_disagreement_keeps_both_fact_ids_but_no_relation(self):
        source, nodes = votes.fixture(("金属", "金属包括银。"), ("白银", "白银是金属的一种。"))
        for i, node in enumerate(nodes, 1):
            node.update(fact_id=f"kp-{i}", card_ref=node["id"])
        answers = [{"edges": [votes.propose(1, "example", 2)]},
                   {"checks": [votes.check(2, "example", 1, "白银", "金属")]}]
        with patch.object(card_relations, "invoke_structured", side_effect=answers) as model:
            result = card_relations.generate(source, nodes, facts.MODEL)
        self.assertEqual(model.call_count, 2)
        self.assertFalse(result["relations"])
        audit, = result["claim_audit"]
        self.assertEqual(audit["facts"], ["kp-1", "kp-2"])
        self.assertEqual(audit["reviewed"], [2, "example", 1])
        self.assertEqual(audit["proposed"], [1, "example", 2])

    def test_one_critic_fact_dictionary_and_no_context_only_endpoints(self):
        source, nodes = votes.fixture(("分区", "分区包括甲区和乙区。"), ("甲区", "甲区在北部。"), ("乙区", "乙区在南部。"))
        answers = [{"edges": [votes.propose(1, "contains", i) for i in (2, 3)]},
                   {"checks": [votes.check(1, "contains", i, "分区包括", term)
                               for i, term in ((2, "甲区在北部"), (3, "乙区在南部"))]}, votes.approved(1, 2)]
        with patch.object(card_relations, "invoke_structured", side_effect=answers) as model:
            result = card_relations.generate(source, nodes, facts.MODEL)
        self.assertEqual(len(result["relations"]), 2)
        payload = json.loads(model.call_args.args[0].splitlines()[-1])
        self.assertEqual(len(payload["facts"]), 3)
        self.assertEqual([item["A"] for item in payload["items"]], [1, 1])
        nodes[0]["evidence"][0]["context_only"] = True
        with patch.object(card_relations, "invoke_structured") as model:
            self.assertFalse(card_relations.generate(source, nodes[:2], facts.MODEL)["relations"])
            model.assert_not_called()

    def test_provider_rejection_is_local_to_generation_and_no_later_requests(self):
        for status in (401, 402, 403):
            error = RuntimeError("sensitive")
            error.status_code = status
            model = SimpleNamespace(model_name="deepseek-flash", max_tokens=2048, invoke=Mock(side_effect=error))
            with llm.generation_requests():
                self.assertIsNone(llm.invoke_structured("test", llm=model, retries=3))
                self.assertIn("额度" if status == 402 else "鉴权", llm.generation_stop_reason())
                self.assertIsNone(llm.invoke_structured("retry", llm=model))
                model.invoke.assert_called_once()
            self.assertFalse(llm.generation_stop_reason())
        llm.clear_last_llm_error()

    def test_question_is_bound_to_verified_answer_sections_after_reordering(self):
        parts = ["## 怎样集雨？\n集雨依靠屋面汇流。", "## 怎样过滤？\n过滤通过砂层截留杂物。"]
        source = "\n".join(parts)
        chunks = [dict(text=p, char_start=source.index(p)) for p in parts]
        rows = [dict(key_points=[facts.fact(p[0:2], p, 2)]) for p in source.splitlines()[1::2]]
        rows.append(dict(main_question="哪种办法能彻底消除污染？", alternative_question="集雨和过滤如何实现？",
                         answer_ids=[1, 2], core_answer="集雨依靠屋面汇流，过滤通过砂层截留杂物。", outline_order=[2, 1]))
        replies = iter(rows)
        evidence = [dict(term="集雨", id=1, missing="汇流"), dict(term="过滤", id=2, missing="截留杂物")]
        with patch.object(llm, "invoke_structured", side_effect=[{}, dict(supported=True, answer_supported=True, goal="实现", support=evidence)]):
            result = sourced_outline.generate(source, chunks, "", card_relations.model_budget(facts.MODEL),
                                             lambda p: next(replies), llm=facts.MODEL)
        contract = result["knowledge_contract"]
        guide = contract["question_guide"]
        self.assertEqual(guide["origin"], "model_alternative")
        self.assertEqual(guide["scope"], "document")
        self.assertNotIn("彻底消除", result["markdown"])
        self.assertIn("分题阅读", result["markdown"])
        self.assertEqual(len(guide["followups"]), 2)
        for ref in guide["answers"] + guide["followups"]:
            point = next(p for p in contract["key_points"] if p["id"] == ref["fact_id"])
            self.assertEqual(point["text"], source[ref["start"]:ref["end"]])
