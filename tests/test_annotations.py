"""单元测试：验证原文划线批注 SQLite 持久化、CRUD 接口与问答高权重范围召回。"""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from app.config import config
from app.memory import repository
from app.memory.database import init_db
from app.memory.repos.source_scope_repo import create_all_latest_scope
from app.services.knowledge import build_knowledge_context_detailed


class TestSourceAnnotationsPersistenceAndRetrieval(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        self._db_path = str(Path(self._tmp.name) / "test_annotations.db")
        self._patch = patch.object(config, "DATABASE_PATH", self._db_path)
        self._patch.start()
        init_db()

        self.src1 = repository.get_or_create_source(
            canonical_key="md:spaced-repetition",
            title="间隔复习原理",
            source_type="MD",
            source_name="spaced.md",
        )
        self.ver1 = repository.create_version(
            source_id=self.src1["id"],
            content_hash="hash-v1",
            parsed_content="间隔重复在遗忘临界点进行主动提取，从而大幅强化长期记忆稳定性。",
            parse_status="ready",
        )

        self.src2 = repository.get_or_create_source(
            canonical_key="md:raft",
            title="Raft 共识协议",
            source_type="MD",
            source_name="raft.md",
        )
        self.ver2 = repository.create_version(
            source_id=self.src2["id"],
            content_hash="hash-v2",
            parsed_content="Raft 通过领导者选举与多数派日志复制保证线性一致性。",
            parse_status="ready",
        )

    def tearDown(self) -> None:
        self._patch.stop()
        self._tmp.cleanup()

    def test_crud_lifecycle_in_sqlite(self) -> None:
        created = repository.create_source_annotation(
            self.src1["id"],
            self.ver1["id"],
            "间隔重复在遗忘临界点进行主动提取",
            note="核心结论：越接近遗忘边缘提取收益越大",
            color="amber",
            char_start=0,
            char_end=16,
        )
        self.assertTrue(created["id"].startswith("ann_"))
        self.assertEqual(created["color"], "amber")

        listed = repository.list_source_annotations(self.src1["id"], self.ver1["id"])
        self.assertEqual(len(listed), 1)
        self.assertEqual(listed[0]["note"], "核心结论：越接近遗忘边缘提取收益越大")

        updated = repository.update_source_annotation(
            created["id"],
            note="更新批注：配合 FSRS 动态计算间隔",
            color="emerald",
        )
        self.assertIsNotNone(updated)
        self.assertEqual(updated["color"], "emerald")
        self.assertIn("FSRS", updated["note"])

        self.assertTrue(repository.delete_source_annotation(created["id"], source_id=self.src1["id"]))
        self.assertEqual(repository.list_source_annotations(self.src1["id"], self.ver1["id"]), [])

    def test_high_weight_scoped_ask_retrieval(self) -> None:
        repository.create_source_annotation(
            self.src1["id"],
            self.ver1["id"],
            "间隔重复在遗忘临界点进行主动提取",
            note="我的个人总结：费曼复述是最高效的提取手段",
            color="sky",
            char_start=0,
            char_end=16,
        )
        repository.create_source_annotation(
            self.src2["id"],
            self.ver2["id"],
            "多数派日志复制保证线性一致性",
            note="脑裂防护依赖多数派交集",
            color="rose",
        )

        # Explicit scope limited strictly to ver1 must include src1 annotation and exclude src2
        ctx, sources, diag = build_knowledge_context_detailed(
            "费曼复述和主动提取有什么关系？",
            source_version_ids=[self.ver1["id"]],
        )
        self.assertEqual(diag["candidate_counts"]["annotations"], 1)
        self.assertIn("[个人划线与批注 · 间隔复习原理 v1]", ctx)
        self.assertIn("费曼复述是最高效的提取手段", ctx)
        self.assertNotIn("多数派日志复制", ctx)
        self.assertEqual(sources[0]["type"], "source_annotation")
        self.assertEqual(sources[0]["locator"]["char_start"], 0)
        self.assertEqual(sources[0]["locator"]["char_end"], 16)

        # Scope restricted to ver2 must NOT leak ver1's annotation
        ctx2, _, diag2 = build_knowledge_context_detailed(
            "费曼复述和主动提取有什么关系？",
            source_version_ids=[self.ver2["id"]],
        )
        self.assertEqual(diag2["candidate_counts"]["annotations"], 0)
        self.assertNotIn("费曼复述", ctx2)

        # Frozen all_latest scope retrieves matching annotation cleanly
        scope = create_all_latest_scope()
        ctx3, _, diag3 = build_knowledge_context_detailed(
            "脑裂防护和多数派是什么原理",
            source_scope_id=scope["id"],
        )
        self.assertEqual(diag3["candidate_counts"]["annotations"], 1)
        self.assertIn("脑裂防护依赖多数派交集", ctx3)


if __name__ == "__main__":
    unittest.main()
