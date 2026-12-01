"""Long-text pipeline, upload safety, and preview tests."""

import os
import tempfile
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.config import config
from app.memory import repository
from app.memory.database import init_db
from app.services.chunking import (
    chunk_content,
    classify_content,
    detect_chapters,
    estimate_long_text,
)
from app.services.longtext import (
    _fallback_extract,
    create_book_subgraphs,
    map_reduce,
    prepare_book_payload,
)
from app.tools.web_fetcher import fetch_url
from app.tools.safety import is_internal_url
from app.web.server import app


class ChunkingTestCase(unittest.TestCase):
    def test_unheaded_chapters_preserve_original_ranges(self):
        content = "无标题的重复段落。\r\n" * 5000
        chapters = detect_chapters(content)
        self.assertGreater(len(chapters), 1)
        self.assertEqual("".join(ch["text"] for ch in chapters), content)
        for chapter in chapters:
            self.assertEqual(content[chapter["char_start"]:chapter["char_end"]], chapter["text"])

    def test_tier_and_chunking(self):
        small = "短文本" * 100
        medium = ("机器学习" * 3000)  # 15000 chars -> still S? threshold 30000, no.
        medium = ("机器学习与深度学习" * 8000)  # ~64000 chars
        self.assertEqual(classify_content(small), "S")
        self.assertEqual(classify_content(medium), "M")
        chunks = chunk_content(medium)
        self.assertGreater(len(chunks), 1)
        for chunk in chunks:
            self.assertLessEqual(
                len(chunk["text"]),
                config.SINGLE_LLM_CHUNK_LIMIT
                * (1 + config.CHUNK_OVERLAP_RATIO)
                + 200,
            )

    def test_estimate(self):
        estimate = estimate_long_text("a" * 120000)
        self.assertEqual(estimate["tier"], "M")
        self.assertGreater(estimate["blocks"], 1)
        self.assertGreater(estimate["estimated_tokens"], 0)


class LongTextPipelineTestCase(unittest.TestCase):
    def test_fallback_only_keeps_explicit_relations(self):
        concepts, relations = _fallback_extract(
            "## 主题\n概念A 是核心方法。\n概念B 依赖概念A。"
        )
        labels = {item["label"] for item in concepts}
        self.assertIn("概念A", labels)
        self.assertIn("概念B", labels)
        self.assertEqual(relations[0]["relation_type"], "depends_on")
        self.assertIn("依赖", relations[0]["evidence"])

    def test_map_reduce_fallback(self):
        content = "\n\n".join(
            f"## 主题 {i}\n概念A{i} 是核心方法。\n概念B{i} 依赖概念A{i}。"
            for i in range(200)
        )
        result = map_reduce(content)
        self.assertTrue(result["mermaid"].strip().startswith("graph TD"))
        self.assertTrue(result["markdown"])
        self.assertGreater(len(result["node_payloads"]), 0)
        self.assertGreater(len(result["chunks"]), 0)
        self.assertEqual(result["report"]["tier"], "M")


class BookPipelineTestCase(unittest.TestCase):
    def setUp(self):
        fd, self.db_path = tempfile.mkstemp(suffix=".db")
        os.close(fd)
        self._original_path = config.DATABASE_PATH
        config.DATABASE_PATH = self.db_path
        init_db()

    def tearDown(self):
        config.DATABASE_PATH = self._original_path
        try:
            os.remove(self.db_path)
        except OSError:
            pass

    def test_book_chapters_create_subgraphs(self):
        content = "\n\n".join(
            f"# 第 {i} 章\n" + "\n".join(
                f"概念{i}_{j} 是第 {i} 章的核心方法。"
                for j in range(1800)
            )
            for i in range(1, 6)
        )
        self.assertEqual(config.BOOK_TEXT_THRESHOLD, 150000)
        payload = prepare_book_payload(content)
        self.assertEqual(payload["report"]["tier"], "L")
        self.assertGreaterEqual(len(payload["chapter_payloads"]), 5)

        mother_id = repository.create_graph(title="母图", graph_type="markdown")
        subgraphs = create_book_subgraphs(mother_id, payload["chapter_payloads"])
        self.assertGreaterEqual(len(subgraphs), 5)
        first = repository.get_graph(subgraphs[0]["graph_id"])
        self.assertEqual(first["parent_graph_id"], mother_id)
        self.assertGreater(len(repository.get_nodes(subgraphs[0]["graph_id"])), 0)
        self.assertGreater(len(repository.list_content_chunks(subgraphs[0]["graph_id"])), 0)

    def test_chapter_subgraph_blocks_invalid_relations_and_breaks_hierarchy_cycles(self):
        source = "原文明确说明 A 导致 B。"
        mother_id = repository.create_graph(title="母图", raw_content=source, graph_type="markdown")
        evidence = [{"quote": source}]
        chapter = {
            "title": "边界验证",
            "text": source,
            "char_start": 0,
            "char_end": len(source),
            "knowledge_contract": {
                "main_question": "A 与 B 的关系是什么？",
                "key_points": [],
                "nodes": [
                    {"id": "a", "label": "A", "node_type": "concept", "parent_id": "b", "related_nodes": ["q"]},
                    {"id": "b", "label": "B", "node_type": "conclusion", "parent_id": "a", "related_nodes": ["q"]},
                    {"id": "q", "label": "主问题", "node_type": "question", "related_nodes": ["a"]},
                ],
                "relations": [
                    None,
                    {"id": "question-edge", "from": "q", "to": "a", "type": "related", "directed": False, "evidence": evidence},
                    {"id": "wrong-direction", "from": "a", "to": "b", "type": "cause", "directed": False, "evidence": evidence},
                    {"id": "no-evidence", "from": "a", "to": "b", "type": "supports", "directed": True, "evidence": []},
                    {"id": "valid-edge", "from": "a", "to": "b", "type": "cause", "directed": True, "evidence": evidence},
                ],
            },
        }

        graph_id = create_book_subgraphs(mother_id, [chapter])[0]["graph_id"]

        relations = repository.list_graph_relations(graph_id)
        self.assertEqual(len(relations), 1)
        self.assertEqual(relations[0]["relation_type"], "cause")
        nodes = {node["label"]: node for node in repository.get_nodes(graph_id)}
        self.assertIsNone(nodes["A"]["parent_id"])
        self.assertEqual(nodes["B"]["parent_id"], nodes["A"]["id"])
        self.assertEqual(nodes["A"]["related_nodes"], [nodes["B"]["id"]])
        self.assertEqual(nodes["B"]["related_nodes"], [nodes["A"]["id"]])
        self.assertEqual(nodes["主问题"]["related_nodes"], [])
        contract = repository.get_graph_content_contract(graph_id)
        issue_codes = {issue["code"] for issue in contract["quality_issues"]}
        self.assertTrue({
            "hierarchy_cycle", "invalid_relation", "question_relation_endpoint", "relation_direction_mismatch",
            "relation_missing_evidence",
        }.issubset(issue_codes))


class SafetyAndApiTestCase(unittest.TestCase):
    def setUp(self):
        fd, self.db_path = tempfile.mkstemp(suffix=".db")
        os.close(fd)
        self._original_path = config.DATABASE_PATH
        config.DATABASE_PATH = self.db_path
        init_db()
        self.client = TestClient(app)

    def tearDown(self):
        config.DATABASE_PATH = self._original_path
        try:
            os.remove(self.db_path)
        except OSError:
            pass

    def test_parse_preview_and_internal_url_block(self):
        parsed = self.client.post(
            "/api/v1/graphs/parse",
            data={"text": "x" * 40000},
        )
        self.assertEqual(parsed.status_code, 200)
        self.assertEqual(parsed.json()["data"]["preview"]["tier"], "M")

        blocked = fetch_url("http://127.0.0.1:8000/admin")
        self.assertIn("内网", blocked["error"])
        blocked_api = self.client.post(
            "/api/v1/graphs/parse",
            data={"url": "http://localhost/secret"},
        )
        self.assertEqual(blocked_api.status_code, 400)

    def test_redirect_to_internal_address_is_rejected_before_second_request(self):
        import httpx

        redirect = httpx.Response(
            302, headers={"location": "http://127.0.0.1/private"},
            request=httpx.Request("GET", "https://public.example/start"),
        )
        with patch("httpx.Client") as client_type, \
             patch("app.tools.web_fetcher.is_internal_url", side_effect=[False, True]):
            client_type.return_value.__enter__.return_value.stream.return_value.__enter__.return_value = redirect
            result = fetch_url("https://public.example/start")
        self.assertIn("不允许访问内网地址", result["error"])
        client_type.return_value.__enter__.return_value.stream.assert_called_once()

    def test_large_web_response_is_rejected_from_content_length(self):
        import httpx

        response = httpx.Response(
            200, headers={"content-length": str(10 * 1024 * 1024 + 1)},
            request=httpx.Request("GET", "https://public.example/large"),
        )
        with patch("httpx.Client") as client_type, \
             patch("app.tools.web_fetcher.is_internal_url", return_value=False):
            client_type.return_value.__enter__.return_value.stream.return_value.__enter__.return_value = response
            result = fetch_url("https://public.example/large")
        self.assertIn("10MB", result["error"])

    def test_public_host_resolving_to_private_ip_is_rejected(self):
        private_answer = [(None, None, None, None, ("10.1.2.3", 443))]
        with patch("app.tools.safety.socket.getaddrinfo", return_value=private_answer):
            self.assertTrue(is_internal_url("https://rebind.example/path"))

    def test_upload_magic_validation(self):
        response = self.client.post(
            "/api/v1/graphs/parse",
            files={"file": ("fake.pdf", b"not a pdf", "application/pdf")},
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("PDF", response.json()["error"])


if __name__ == "__main__":
    unittest.main()
