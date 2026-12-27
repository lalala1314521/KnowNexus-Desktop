"""Cross-surface galaxy contracts using isolated SQLite and real HTTP routes."""

import json
import os
import tempfile
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.config import config
from app.memory.database import get_connection, init_db
from app.web.server import create_app


class GalaxyConsistencyClosureTests(unittest.TestCase):
    def setUp(self):
        fixture = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.object(config, "DATABASE_PATH", str(Path(fixture) / "galaxy.db")))
        self.enterContext(patch.dict(os.environ, KNOWNEXUS_SIDECAR_TOKEN="galaxy-fixture"))
        init_db()
        self.client = self.enterContext(closing(TestClient(
            create_app(), headers={"X-KnowNexus-Token": "galaxy-fixture"}
        )))
        with closing(get_connection()) as conn, conn:
            conn.executemany(
                "INSERT INTO concepts (id, canonical_label) VALUES (?, ?)",
                [("alpha", "Alpha"), ("beta", "Beta")],
            )

    def snapshot_token(self):
        response = self.client.get("/api/v1/galaxy/overview")
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()["data"]["snapshot"]["token"]

    def test_saved_reference_tracks_active_merge_chain_and_undo_without_rewriting_text(self):
        body = "[[concept:beta|Beta]]"
        with closing(get_connection()) as conn, conn:
            conn.execute("INSERT INTO concepts (id, canonical_label) VALUES ('gamma', 'Gamma')")
            conn.execute("INSERT INTO standalone_notes (id, title, content) VALUES ('note','test',?)", (body,))
            conn.executescript("""
                INSERT INTO knowledge_graphs (id, title) VALUES ('g', 'Graph');
                INSERT INTO graph_nodes (id, graph_id, label, concept_id) VALUES ('b', 'g', 'Beta', 'beta');
            """)

        def merge(winner, loser):
            pair = dict(winner_id=winner, loser_id=loser, snapshot_token=self.snapshot_token())
            path = "/api/v1/concepts/merge"
            preview = self.client.post(path + "/preview", json=pair)
            self.assertEqual(preview.status_code, 200, preview.text)
            saved = self.client.post(path, json=dict(pair, preview_token=preview.json()["data"]["preview_token"]))
            self.assertEqual(saved.status_code, 200, saved.text)
            return saved.json()["data"]["merge_id"]

        def check(identity):
            response = self.client.get("/api/v1/concepts/beta")
            self.assertEqual(response.status_code, 200, response.text)
            data = response.json()["data"]
            self.assertEqual(data["concept"]["id"], identity)
            self.assertEqual([m["node_id"] for m in data["mentions"]], ["b"])
            galaxy = self.client.get("/api/v1/galaxy").json()["data"]
            self.assertEqual(galaxy["merged_into"].get("beta", "beta"), identity)
            token = galaxy["snapshot"]["token"]
            for route, params in (("concepts/beta", {}), ("focus", {"concept_id": "beta"})):
                detail = self.client.get("/api/v1/galaxy/" + route, params=dict(params, snapshot_token=token))
                self.assertEqual(detail.status_code, 200, detail.text)
                self.assertEqual(detail.json()["data"]["concept"]["id"], identity)
            path = self.client.get("/api/v1/galaxy/path", params={
                "snapshot_token": token, "start_id": "beta", "end_id": identity,
            })
            self.assertEqual(path.status_code, 200, path.text)
            self.assertEqual([c["id"] for c in path.json()["data"]["path"]], [identity])
            with closing(get_connection()) as conn:
                self.assertEqual(conn.execute("SELECT content FROM standalone_notes").fetchone()[0], body)

        check("beta")
        first = merge("alpha", "beta")
        check("alpha")
        second = merge("gamma", "alpha")
        check("gamma")
        for merge_id, identity in ((second, "alpha"), (first, "beta")):
            response = self.client.post(f"/api/v1/concepts/merges/{merge_id}/undo")
            self.assertEqual(response.status_code, 200, response.text)
            check(identity)
        self.assertEqual(self.client.get("/api/v1/concepts/missing").status_code, 404)

    def test_rejected_concept_edge_cannot_supply_evidence_from_an_active_document_edge(self):
        quote = "Alpha supports Beta"
        evidence = json.dumps([{"quote": quote, "start": 0, "end": len(quote), "valid": True}])
        with closing(get_connection()) as conn, conn:
            conn.executescript("""
                INSERT INTO source_documents (id, canonical_key, title, source_type)
                VALUES ('source', 'audit:source', 'Document', 'file');
                INSERT INTO source_versions (id, source_id, version_number, content_hash, parsed_content)
                VALUES ('version', 'source', 1, 'fixture-hash', 'Alpha supports Beta');
                UPDATE source_documents SET current_version_id = 'version' WHERE id = 'source';
                INSERT INTO knowledge_graphs (id, title, raw_content, source_id, source_version_id)
                VALUES ('graph', 'Document graph', 'Alpha supports Beta', 'source', 'version');
                INSERT INTO source_version_chunks
                    (source_version_id, legacy_chunk_id, graph_id, chunk_index, text, char_start, char_end, locator_status)
                VALUES ('version', 'chunk', 'graph', 0, 'Alpha supports Beta', 0, 19, 'exact');
                INSERT INTO graph_nodes (id, graph_id, label, concept_id)
                VALUES ('node-a', 'graph', 'Alpha', 'alpha'), ('node-b', 'graph', 'Beta', 'beta');
                INSERT INTO concept_links (id, from_concept, to_concept, relation_type, confidence, source, status)
                VALUES ('global', 'alpha', 'beta', 'supports', 0.95, 'manual', 'confirmed');
            """)
            conn.execute(
                """INSERT INTO graph_relations (id, graph_id, from_node_id, to_node_id, relation_type, directed, evidence)
                   VALUES ('document', 'graph', 'node-a', 'node-b', 'supports', 1, ?)""",
                (evidence,),
            )

        before = self.snapshot_token()
        global_path = "/api/v1/galaxy/links/global/source-evidence"
        response = self.client.get(global_path, params={"snapshot_token": before})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual([item["quote"] for item in response.json()["data"]["items"]], [quote])
        rejected = self.client.patch("/api/v1/galaxy/links/global/review", json={
            "concept_id": "alpha", "snapshot_token": before, "expected_status": "confirmed", "status": "rejected",
        })
        self.assertEqual(rejected.status_code, 200, rejected.text)
        self.assertEqual(self.client.get(global_path, params={"snapshot_token": before}).status_code, 409)
        current = self.snapshot_token()
        reviews = self.client.get("/api/v1/galaxy/concepts/alpha/reviews",
                                  params={"snapshot_token": current, "status": "rejected"})
        self.assertEqual(reviews.status_code, 200, reviews.text)
        self.assertEqual([item["id"] for item in reviews.json()["data"]["items"]], ["global"])
        document = self.client.get("/api/v1/galaxy/links/gr%3Adocument/source-evidence",
                                   params={"snapshot_token": current})
        self.assertEqual(document.status_code, 200, document.text)
        self.assertEqual([item["quote"] for item in document.json()["data"]["items"]], [quote])
        for path, params in (
            (global_path, {"snapshot_token": current}),
            ("/api/v1/concept-links/global/source-evidence", {}),
        ):
            with self.subTest(path=path):
                response = self.client.get(path, params=params)
                self.assertEqual(response.status_code, 404, response.text)

        pending = self.client.patch("/api/v1/galaxy/links/global/review", json={
            "concept_id": "alpha", "snapshot_token": current, "expected_status": "rejected", "status": "pending",
        })
        self.assertEqual(pending.status_code, 200, pending.text)
        restored = self.client.get(global_path, params={"snapshot_token": self.snapshot_token()})
        self.assertEqual(restored.status_code, 200, restored.text)
        self.assertEqual([item["quote"] for item in restored.json()["data"]["items"]], [quote])
