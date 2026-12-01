"""Isolated API regressions for manual concept-alignment decisions.

This module is intentionally run alone by the Stage 6 alignment-review runner.
It uses a fresh SQLite database, disables dotenv/provider configuration before
importing the application, and never calls an external model or network API.
"""

from __future__ import annotations

import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import dotenv


_PROVIDER_ENV_KEYS = (
    "DEEPSEEK_API_KEY",
    "MOONSHOT_API_KEY",
    "MODEL_VAULT_KEY",
    "TAVILY_API_KEY",
    "OPEN_METEO_API_KEY",
    "OPENAI_API_KEY",
    "ANTHROPIC_API_KEY",
    "GOOGLE_API_KEY",
    "COHERE_API_KEY",
    "MISTRAL_API_KEY",
)
_IMPORT_ENV_KEYS = (
    *_PROVIDER_ENV_KEYS,
    "DATABASE_PATH",
    "EMBEDDING_PROVIDER",
    "EMBEDDING_MODEL",
    "CONCEPT_LLM_DISAMBIGUATION",
    "SEMANTIC_ALIGN_ENABLED",
    "PYTHON_DOTENV_DISABLED",
    "STAGE6_ALIGNMENT_REVIEW_ROOT",
)
_IMPORT_ENV_BEFORE = {key: os.environ.get(key) for key in _IMPORT_ENV_KEYS}
_ORIGINAL_LOAD_DOTENV = dotenv.load_dotenv
dotenv.load_dotenv = lambda *args, **kwargs: False

_RUN_ROOT = Path(
    os.environ.get(
        "STAGE6_ALIGNMENT_REVIEW_ROOT",
        str(Path(tempfile.gettempdir()) / "stage6-alignment-reviews-unscoped"),
    )
).resolve()
_IMPORT_ROOT = _RUN_ROOT / "import-only"
_IMPORT_ROOT.mkdir(parents=True, exist_ok=True)
(_IMPORT_ROOT / "source_objects").mkdir(exist_ok=True)
for _key in _PROVIDER_ENV_KEYS:
    os.environ[_key] = ""
os.environ["DATABASE_PATH"] = str(_IMPORT_ROOT / "import-only.sqlite3")
os.environ["EMBEDDING_PROVIDER"] = "ngram"
os.environ["EMBEDDING_MODEL"] = "stage6-alignment-review-fixture"
os.environ["CONCEPT_LLM_DISAMBIGUATION"] = "0"
os.environ["SEMANTIC_ALIGN_ENABLED"] = "0"
os.environ["PYTHON_DOTENV_DISABLED"] = "1"

from fastapi.testclient import TestClient

from app.config import config
from app.memory import repository
from app.memory.database import get_connection, init_db
from app.memory.repos.concept_repo import (
    ALIGNMENT_POLICY_VERSION,
    ensure_pending_alignment,
)
from app.services.concept_alignment import align_graph_nodes
from app.web.server import app

dotenv.load_dotenv = _ORIGINAL_LOAD_DOTENV
for _key, _value in _IMPORT_ENV_BEFORE.items():
    if _value is None:
        os.environ.pop(_key, None)
    else:
        os.environ[_key] = _value


def _progress(message: str) -> None:
    if os.environ.get("STAGE6_ALIGNMENT_REVIEW_DIAGNOSTICS") == "1":
        print(f"[stage6-alignment-review] {message}", file=sys.stderr, flush=True)


class ConceptAlignmentReviewApiTest(unittest.TestCase):
    def setUp(self) -> None:
        _progress("setup.start")
        self._sandbox = tempfile.TemporaryDirectory(
            prefix="case-",
            dir=str(_RUN_ROOT),
        )
        self.addCleanup(self._sandbox.cleanup)
        self.root = Path(self._sandbox.name)
        (self.root / "source_objects").mkdir()
        self.db_path = self.root / "fixture.sqlite3"

        safe_env = {
            "DATABASE_PATH": str(self.db_path),
            "EMBEDDING_PROVIDER": "ngram",
            "EMBEDDING_MODEL": "stage6-alignment-review-fixture",
            "CONCEPT_LLM_DISAMBIGUATION": "0",
            "SEMANTIC_ALIGN_ENABLED": "0",
            "PYTHON_DOTENV_DISABLED": "1",
            **{key: "" for key in _PROVIDER_ENV_KEYS},
        }
        self._env_patcher = patch.dict(os.environ, safe_env, clear=False)
        self._env_patcher.start()
        self.addCleanup(self._env_patcher.stop)

        config_fields = (
            "DATABASE_PATH",
            "DEEPSEEK_API_KEY",
            "MOONSHOT_API_KEY",
            "MODEL_VAULT_KEY",
            "TAVILY_API_KEY",
            "OPEN_METEO_API_KEY",
            "EMBEDDING_PROVIDER",
            "EMBEDDING_MODEL",
            "SEMANTIC_ALIGN_ENABLED",
            "CONCEPT_LLM_DISAMBIGUATION",
        )
        previous_config = {name: getattr(config, name) for name in config_fields}

        def restore_config() -> None:
            for name, value in previous_config.items():
                setattr(config, name, value)

        self.addCleanup(restore_config)
        for name, value in {
            "DATABASE_PATH": str(self.db_path),
            "DEEPSEEK_API_KEY": "",
            "MOONSHOT_API_KEY": "",
            "MODEL_VAULT_KEY": "",
            "TAVILY_API_KEY": "",
            "OPEN_METEO_API_KEY": "",
            "EMBEDDING_PROVIDER": "ngram",
            "EMBEDDING_MODEL": "stage6-alignment-review-fixture",
            "SEMANTIC_ALIGN_ENABLED": False,
            "CONCEPT_LLM_DISAMBIGUATION": False,
        }.items():
            setattr(config, name, value)

        init_db()
        _progress("setup.database_initialized")
        self.client = TestClient(app)
        self.client.__enter__()
        self.addCleanup(self.client.__exit__, None, None, None)
        self._fixture_number = 0
        _progress("setup.test_client_entered")

    def _fixture(
        self,
        *,
        label: str | None = None,
        note: str = "Source note used for a manual alignment decision.",
        candidate_definitions: tuple[tuple[str, str], ...] = (
            ("Candidate A", "A stable candidate definition."),
            ("Candidate B", "A second stable candidate definition."),
        ),
        candidate_ids: list[str] | None = None,
        embedding: list[float] | None = None,
    ) -> dict:
        self._fixture_number += 1
        suffix = str(self._fixture_number)
        _progress(f"fixture.{suffix}.start")
        source_label = label or f"Ambiguous mention {suffix}"
        graph_id = repository.create_graph(
            title=f"Alignment review fixture {suffix}",
            graph_type="markdown",
            raw_content="",
        )
        _progress(f"fixture.{suffix}.graph_created")
        node_id = repository.add_node(
            graph_id,
            source_label,
            note=note,
            order_index=0,
        )
        _progress(f"fixture.{suffix}.node_created")
        if candidate_ids is not None:
            candidates = [{"concept_id": concept_id} for concept_id in candidate_ids]
        else:
            candidates = []
            for index, (canonical_label, summary) in enumerate(candidate_definitions):
                vector = embedding if embedding is not None else [0.125, 0.25, 0.5]
                concept_id = repository.create_concept(
                    canonical_label=f"{canonical_label} {suffix}-{index}",
                    summary=summary,
                    embedding=vector,
                )
                candidates.append({"concept_id": concept_id})
        _progress(f"fixture.{suffix}.candidates_created")

        pending = ensure_pending_alignment(
            graph_id=graph_id,
            node_id=node_id,
            expected_label=source_label,
            expected_note=note,
            reason="pending_alias_review",
            candidates=candidates,
            policy_version=ALIGNMENT_POLICY_VERSION,
        )
        if pending.get("status") != "pending_review":
            raise AssertionError(f"fixture did not create a pending review: {pending!r}")
        _progress(f"fixture.{suffix}.pending_review_created")
        return {
            "graph_id": graph_id,
            "node_id": node_id,
            "label": source_label,
            "note": note,
            "candidate_ids": [candidate["concept_id"] for candidate in candidates],
            "review_id": pending["review_id"],
        }

    def _detail(self, review_id: str) -> dict:
        _progress("api.detail.request")
        response = self.client.get(f"/api/v1/concept-alignment-reviews/{review_id}")
        _progress(f"api.detail.response.{response.status_code}")
        self.assertEqual(response.status_code, 200, response.text)
        envelope = response.json()
        self.assertIs(envelope.get("ok"), True)
        return envelope["data"]

    def _resolve(
        self,
        detail: dict,
        action: str,
        candidate_concept_id: str | None,
        *,
        preview_token: str | None = None,
    ):
        _progress(f"api.resolve.{action}.request")
        return self.client.post(
            f"/api/v1/concept-alignment-reviews/{detail['review_id']}/resolve",
            json={
                "action": action,
                "candidate_concept_id": candidate_concept_id,
                "preview_token": preview_token or detail["preview_token"],
            },
        )

    def _scalar(self, query: str, params: tuple = ()):
        conn = get_connection(self.db_path)
        try:
            row = conn.execute(query, params).fetchone()
            return row[0] if row else None
        finally:
            conn.close()

    def _rows(self, query: str, params: tuple = ()) -> list[tuple]:
        conn = get_connection(self.db_path)
        try:
            return [tuple(row) for row in conn.execute(query, params).fetchall()]
        finally:
            conn.close()

    def _assert_unresolved(
        self,
        fixture: dict,
        candidate_ids: list[str],
        *,
        decision_count: int = 0,
    ) -> None:
        self.assertIsNone(self._scalar(
            "SELECT concept_id FROM graph_nodes WHERE id = ? AND graph_id = ?",
            (fixture["node_id"], fixture["graph_id"]),
        ))
        self.assertEqual(self._scalar(
            "SELECT COUNT(*) FROM generation_alignment_mentions WHERE graph_id = ? AND node_id = ?",
            (fixture["graph_id"], fixture["node_id"]),
        ), 0)
        self.assertEqual(self._scalar(
            "SELECT COUNT(*) FROM concept_alignment_review_decisions WHERE review_id = ?",
            (fixture["review_id"],),
        ), decision_count)
        self.assertEqual(
            {concept_id: self._scalar("SELECT mention_count FROM concepts WHERE id = ?", (concept_id,))
             for concept_id in candidate_ids},
            {concept_id: 1 for concept_id in candidate_ids},
        )

    def test_list_and_detail_are_graph_scoped_and_use_real_ids(self) -> None:
        first = self._fixture()
        second = self._fixture()

        response = self.client.get(
            "/api/v1/concept-alignment-reviews",
            params={"graph_id": first["graph_id"], "limit": 50},
        )
        self.assertEqual(response.status_code, 200, response.text)
        page = response.json()["data"]
        self.assertEqual([item["review_id"] for item in page["items"]], [first["review_id"]])
        self.assertEqual(page["items"][0]["graph_id"], first["graph_id"])
        self.assertEqual(page["items"][0]["node_id"], first["node_id"])
        self.assertEqual(page["items"][0]["candidate_count"], 2)

        detail = self._detail(first["review_id"])
        self.assertEqual(detail["graph_id"], first["graph_id"])
        self.assertEqual(detail["node_id"], first["node_id"])
        self.assertEqual(detail["source"]["label"], first["label"])
        self.assertEqual(detail["source"]["note"], first["note"])
        self.assertTrue(detail["source"]["matches_review"])
        self.assertEqual(set(detail["candidate_ids"]), set(first["candidate_ids"]))
        self.assertEqual(
            {candidate["concept_id"] for candidate in detail["candidates"]},
            set(first["candidate_ids"]),
        )
        self.assertNotIn(second["review_id"], {item["review_id"] for item in page["items"]})

    def test_confirm_is_atomic_idempotent_and_preserves_embedding(self) -> None:
        fixture = self._fixture(
            note="A new source fact that should be appended to the candidate summary.",
            embedding=[0.2, 0.4, 0.8],
        )
        detail = self._detail(fixture["review_id"])
        chosen_id = fixture["candidate_ids"][0]
        original_embedding = self._scalar(
            "SELECT embedding FROM concepts WHERE id = ?", (chosen_id,)
        )
        before_count = self._scalar(
            "SELECT mention_count FROM concepts WHERE id = ?", (chosen_id,)
        )
        self.assertTrue(detail["can_confirm"])
        self.assertIsInstance(detail["preview_token"], str)
        self.assertEqual(len(detail["preview_token"]), 64)

        first = self._resolve(detail, "confirm", chosen_id)
        self.assertEqual(first.status_code, 200, first.text)
        first_data = first.json()["data"]
        self.assertEqual(first_data["state"], "confirmed")
        self.assertFalse(first_data["idempotent"])
        self.assertEqual(first_data["candidate_concept_id"], chosen_id)

        self.assertEqual(self._scalar(
            "SELECT concept_id FROM graph_nodes WHERE id = ? AND graph_id = ?",
            (fixture["node_id"], fixture["graph_id"]),
        ), chosen_id)
        self.assertEqual(self._scalar(
            "SELECT mention_count FROM concepts WHERE id = ?", (chosen_id,)
        ), before_count + 1)
        self.assertEqual(
            self._scalar("SELECT embedding FROM concepts WHERE id = ?", (chosen_id,)),
            original_embedding,
        )
        self.assertIn(fixture["note"], self._scalar(
            "SELECT summary FROM concepts WHERE id = ?", (chosen_id,)
        ))
        self.assertEqual(self._rows(
            "SELECT graph_id, node_id, concept_id FROM generation_alignment_mentions "
            "WHERE graph_id = ? AND node_id = ?",
            (fixture["graph_id"], fixture["node_id"]),
        ), [(fixture["graph_id"], fixture["node_id"], chosen_id)])
        self.assertEqual(self._rows(
            "SELECT decision_action, candidate_concept_id FROM concept_alignment_review_decisions "
            "WHERE review_id = ?",
            (fixture["review_id"],),
        ), [("confirm", chosen_id)])

        replay = self._resolve(detail, "confirm", chosen_id)
        self.assertEqual(replay.status_code, 200, replay.text)
        self.assertTrue(replay.json()["data"]["idempotent"])
        self.assertEqual(self._scalar(
            "SELECT mention_count FROM concepts WHERE id = ?", (chosen_id,)
        ), before_count + 1)
        self.assertEqual(self._scalar(
            "SELECT COUNT(*) FROM generation_alignment_mentions WHERE graph_id = ? AND node_id = ?",
            (fixture["graph_id"], fixture["node_id"]),
        ), 1)

        other_id = next(item for item in fixture["candidate_ids"] if item != chosen_id)
        conflict = self._resolve(detail, "confirm", other_id)
        self.assertEqual(conflict.status_code, 409, conflict.text)
        self.assertEqual(self._scalar(
            "SELECT mention_count FROM concepts WHERE id = ?", (other_id,)
        ), 1)

    def test_stale_source_candidate_token_and_needs_refresh_fail_closed(self) -> None:
        mutations = ("source", "candidate", "token")
        for mutation in mutations:
            with self.subTest(mutation=mutation):
                fixture = self._fixture()
                detail = self._detail(fixture["review_id"])
                chosen_id = fixture["candidate_ids"][0]
                if mutation == "source":
                    changed_note = fixture["note"] + " changed"
                    conn = get_connection(self.db_path)
                    try:
                        conn.execute(
                            "UPDATE graph_nodes SET note = ? WHERE id = ? AND graph_id = ?",
                            (changed_note, fixture["node_id"], fixture["graph_id"]),
                        )
                        conn.commit()
                    finally:
                        conn.close()
                elif mutation == "candidate":
                    conn = get_connection(self.db_path)
                    try:
                        conn.execute(
                            "UPDATE concepts SET summary = ? WHERE id = ?",
                            ("Candidate representation changed after preview.", chosen_id),
                        )
                        conn.commit()
                    finally:
                        conn.close()

                before_counts = {
                    candidate_id: self._scalar(
                        "SELECT mention_count FROM concepts WHERE id = ?", (candidate_id,)
                    )
                    for candidate_id in fixture["candidate_ids"]
                }
                token = "0" * 64 if mutation == "token" else detail["preview_token"]
                response = self._resolve(detail, "confirm", chosen_id, preview_token=token)
                self.assertEqual(response.status_code, 409, response.text)
                self.assertEqual(self._scalar(
                    "SELECT state FROM concept_alignment_reviews WHERE id = ?",
                    (fixture["review_id"],),
                ), "pending")
                self._assert_unresolved(fixture, fixture["candidate_ids"])
                self.assertEqual(
                    {candidate_id: self._scalar(
                        "SELECT mention_count FROM concepts WHERE id = ?", (candidate_id,)
                    ) for candidate_id in fixture["candidate_ids"]},
                    before_counts,
                )

                if mutation == "source":
                    # A trusted re-alignment for the new source semantic retires
                    # the old active review in the same write transaction. The
                    # old preview remains unusable and its history is retained.
                    replacement = ensure_pending_alignment(
                        graph_id=fixture["graph_id"],
                        node_id=fixture["node_id"],
                        expected_label=fixture["label"],
                        expected_note=changed_note,
                        reason="pending_alias_review_after_source_edit",
                        candidates=[{"concept_id": item} for item in fixture["candidate_ids"]],
                        policy_version=ALIGNMENT_POLICY_VERSION,
                    )
                    self.assertEqual(replacement["status"], "pending_review")
                    self.assertNotEqual(replacement["review_id"], fixture["review_id"])
                    self.assertEqual(self._scalar(
                        "SELECT state FROM concept_alignment_reviews WHERE id = ?",
                        (fixture["review_id"],),
                    ), "superseded")
                    self.assertEqual(self._scalar(
                        "SELECT state FROM concept_alignment_reviews WHERE id = ?",
                        (replacement["review_id"],),
                    ), "pending")
                    active_page = self.client.get(
                        "/api/v1/concept-alignment-reviews",
                        params={"graph_id": fixture["graph_id"], "limit": 50},
                    )
                    self.assertEqual(active_page.status_code, 200, active_page.text)
                    self.assertEqual(
                        [item["review_id"] for item in active_page.json()["data"]["items"]],
                        [replacement["review_id"]],
                    )
                    old_preview = self._resolve(detail, "confirm", chosen_id)
                    self.assertEqual(old_preview.status_code, 409, old_preview.text)

                    direct = self._fixture()
                    direct_changed_note = direct["note"] + " changed before a trusted match"
                    conn = get_connection(self.db_path)
                    try:
                        conn.execute(
                            "UPDATE graph_nodes SET note = ? WHERE id = ? AND graph_id = ?",
                            (direct_changed_note, direct["node_id"], direct["graph_id"]),
                        )
                        conn.commit()
                        candidate = conn.execute(
                            "SELECT canonical_label, summary, domain_id FROM concepts WHERE id = ?",
                            (direct["candidate_ids"][0],),
                        ).fetchone()
                    finally:
                        conn.close()
                    from app.memory.repos.concept_repo import ensure_generated_alignment

                    direct_result = ensure_generated_alignment(
                        graph_id=direct["graph_id"],
                        node_id=direct["node_id"],
                        expected_label=direct["label"],
                        expected_note=direct_changed_note,
                        candidate_concept_id=direct["candidate_ids"][0],
                        summary=direct_changed_note,
                        embedding=[0.3, 0.4, 0.5],
                        policy_version=ALIGNMENT_POLICY_VERSION,
                        expected_candidate_snapshot={
                            "concept_id": direct["candidate_ids"][0],
                            "canonical_label": candidate["canonical_label"],
                            "summary": candidate["summary"],
                            "domain_id": candidate["domain_id"],
                        },
                    )
                    self.assertEqual(direct_result["status"], "reinforced")
                    self.assertEqual(direct_result["concept_id"], direct["candidate_ids"][0])
                    self.assertEqual(self._scalar(
                        "SELECT state FROM concept_alignment_reviews WHERE id = ?",
                        (direct["review_id"],),
                    ), "superseded")
                    self.assertEqual(self._scalar(
                        "SELECT concept_id FROM graph_nodes WHERE id = ? AND graph_id = ?",
                        (direct["node_id"], direct["graph_id"]),
                    ), direct["candidate_ids"][0])

        winner_id = repository.create_concept(
            "Merge winner",
            summary="Winning definition.",
            embedding=[0.1, 0.2],
        )
        loser_id = repository.create_concept(
            "Merge loser",
            summary="Losing definition.",
            embedding=[0.2, 0.3],
        )
        stale = self._fixture(candidate_ids=[winner_id, loser_id])

        preview = self.client.post(
            "/api/v1/concepts/merge/preview",
            json={"winner_id": winner_id, "loser_id": loser_id},
        )
        self.assertEqual(preview.status_code, 200, preview.text)
        merge = self.client.post(
            "/api/v1/concepts/merge",
            json={
                "winner_id": winner_id,
                "loser_id": loser_id,
                "preview_token": preview.json()["data"]["preview_token"],
            },
        )
        self.assertEqual(merge.status_code, 200, merge.text)
        refreshed = self._detail(stale["review_id"])
        self.assertEqual(refreshed["state"], "needs_refresh")
        self.assertFalse(refreshed["can_confirm"])
        self.assertTrue(refreshed["can_reject"])
        self.assertIsInstance(refreshed["preview_token"], str)
        self.assertEqual(len(refreshed["preview_token"]), 64)
        self.assertTrue(any(
            item["concept_id"] == loser_id and not item["available"]
            for item in refreshed["candidates"]
        ))
        blocked = self._resolve(
            refreshed,
            "confirm",
            winner_id,
            preview_token=refreshed.get("preview_token") or "0" * 64,
        )
        self.assertEqual(blocked.status_code, 409, blocked.text)
        self.assertEqual(self._scalar(
            "SELECT state FROM concept_alignment_reviews WHERE id = ?",
            (stale["review_id"],),
        ), "needs_refresh")
        self.assertEqual(self._scalar(
            "SELECT COUNT(*) FROM concept_alignment_review_decisions WHERE review_id = ?",
            (stale["review_id"],),
        ), 0)
        self.assertIsNone(self._scalar(
            "SELECT concept_id FROM graph_nodes WHERE id = ? AND graph_id = ?",
            (stale["node_id"], stale["graph_id"]),
        ))

        from app.services import concept_alignment as alignment_service

        with patch.object(
            alignment_service,
            "_match_concept",
            return_value=(winner_id, "alias_definition_exact", 1.0),
        ) as matcher:
            stale_replay = align_graph_nodes(stale["graph_id"], propose_links=False).to_dict()

        matcher.assert_not_called()
        self.assertEqual(stale_replay["errors"], [])
        self.assertEqual(stale_replay["pending_count"], 1)
        self.assertEqual(stale_replay["pending_mentions"][0]["review_id"], stale["review_id"])

        rejected = self._resolve(refreshed, "reject", None)
        self.assertEqual(rejected.status_code, 200, rejected.text)
        self.assertEqual(rejected.json()["data"]["state"], "rejected")
        self.assertEqual(self._scalar(
            "SELECT state FROM concept_alignment_reviews WHERE id = ?",
            (stale["review_id"],),
        ), "rejected")

    def test_reject_is_terminal_and_replay_cannot_auto_bind(self) -> None:
        note = "An exact definition that would otherwise allow canonical matching."
        exact_candidate_id = repository.create_concept(
            canonical_label="Exact canonical candidate",
            summary=note,
            embedding=[0.1, 0.2, 0.3],
        )
        fixture = self._fixture(
            label="Exact canonical candidate",
            note=note,
            candidate_ids=[exact_candidate_id],
        )
        detail = self._detail(fixture["review_id"])
        from app.services import concept_alignment as alignment_service

        with patch.object(
            alignment_service,
            "_match_concept",
            return_value=(fixture["candidate_ids"][0], "alias_definition_exact", 1.0),
        ) as matcher:
            pending_replay = align_graph_nodes(
                fixture["graph_id"], propose_links=False
            ).to_dict()

        matcher.assert_not_called()
        self.assertEqual(pending_replay["errors"], [])
        self.assertEqual(pending_replay["pending_count"], 1)
        self.assertEqual(pending_replay["pending_mentions"][0]["review_id"], fixture["review_id"])
        self._assert_unresolved(fixture, fixture["candidate_ids"])

        rejected = self._resolve(detail, "reject", None)
        self.assertEqual(rejected.status_code, 200, rejected.text)
        self.assertEqual(rejected.json()["data"]["state"], "rejected")
        self.assertEqual(rejected.json()["data"]["action"], "reject")
        self.assertTrue(detail["can_reject"])
        self._assert_unresolved(
            fixture, fixture["candidate_ids"], decision_count=1
        )

        with patch.object(
            alignment_service,
            "_match_concept",
            return_value=(fixture["candidate_ids"][0], "alias_definition_exact", 1.0),
        ) as matcher:
            result = align_graph_nodes(fixture["graph_id"], propose_links=False).to_dict()

        matcher.assert_not_called()
        self.assertEqual(result["errors"], [])
        self.assertEqual(result["pending_mentions"], [])
        self.assertEqual(result["aligned_mentions"], 0)
        self._assert_unresolved(
            fixture, fixture["candidate_ids"], decision_count=1
        )

        replay = self._resolve(detail, "reject", None)
        self.assertEqual(replay.status_code, 200, replay.text)
        self.assertTrue(replay.json()["data"]["idempotent"])


if __name__ == "__main__":
    unittest.main()
