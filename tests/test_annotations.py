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

    def test_pdf_page_and_rects_anchor_validation_and_persistence(self) -> None:
        from pydantic import ValidationError
        from app.web.schemas import SourceAnnotationCreate

        # 1. Valid PDF text-layer annotation (quote + page + normalized rects)
        created = repository.create_source_annotation(
            self.src1["id"],
            self.ver1["id"],
            "Spaced repetition strengthens long-term stability.",
            note="Figure 2 caption",
            color="sky",
            page=3,
            rects=[{"x": 0.12, "y": 0.25, "w": 0.65, "h": 0.04}],
        )
        self.assertEqual(created["page"], 3)
        self.assertEqual(len(created["rects"]), 1)
        self.assertAlmostEqual(created["rects"][0]["x"], 0.12, places=4)

        fetched = repository.get_source_annotation(created["id"])
        self.assertIsNotNone(fetched)
        self.assertEqual(fetched["page"], 3)
        self.assertEqual(fetched["rects"][0]["w"], 0.65)

        # 2. Scanned-PDF marquee box annotation (empty quote allowed when page+rects given)
        boxed = repository.create_source_annotation(
            self.src1["id"],
            self.ver1["id"],
            "",
            note="扫描件图表区域",
            color="amber",
            page=5,
            rects=[{"x": 0.1, "y": 0.2, "w": 0.5, "h": 0.3}],
        )
        self.assertEqual(boxed["page"], 5)
        self.assertIn("第 5 页", boxed["quote"])

        # 3. Repository & Schema validation errors (page < 1, empty rects, out-of-bounds, missing page)
        with self.assertRaises(ValueError):
            repository.create_source_annotation(
                self.src1["id"], self.ver1["id"], "q", page=0, rects=[{"x": 0.1, "y": 0.1, "w": 0.2, "h": 0.2}]
            )
        with self.assertRaises(ValueError):
            repository.create_source_annotation(
                self.src1["id"], self.ver1["id"], "q", page=1, rects=[]
            )
        with self.assertRaises(ValueError):
            repository.create_source_annotation(
                self.src1["id"], self.ver1["id"], "q", page=None, rects=[{"x": 0.1, "y": 0.1, "w": 0.2, "h": 0.2}]
            )
        with self.assertRaises(ValueError):
            repository.create_source_annotation(
                self.src1["id"], self.ver1["id"], "q", page=1, rects=[{"x": 0.8, "y": 0.1, "w": 0.5, "h": 0.1}]
            )
        with self.assertRaises(ValueError):
            repository.create_source_annotation(
                self.src1["id"], self.ver1["id"], "q", page=1, rects=[{"x": -0.1, "y": 0.1, "w": 0.2, "h": 0.1}]
            )
        with self.assertRaises(ValidationError):
            SourceAnnotationCreate(
                source_version_id=self.ver1["id"],
                quote="q",
                page=1,
                rects=[],
            )
        with self.assertRaises(ValidationError):
            SourceAnnotationCreate(
                source_version_id=self.ver1["id"],
                quote="q",
                page=1,
                rects=[{"x": 0.7, "y": 0.2, "w": 0.4, "h": 0.1}],
            )

        # 4. Backward compatibility: text-only annotation has page=None, rects=None
        legacy = repository.create_source_annotation(
            self.src1["id"],
            self.ver1["id"],
            "传统字符偏移标注",
            char_start=0,
            char_end=8,
        )
        self.assertIsNone(legacy["page"])
        self.assertIsNone(legacy["rects"])


if __name__ == "__main__":
    unittest.main()
