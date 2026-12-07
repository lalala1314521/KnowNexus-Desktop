"""DOCX/PDF 解析增强、自定义目录校验与 Anthropic 兼容/多模型探测单元测试。"""

from __future__ import annotations

import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

from langchain_core.messages import HumanMessage, SystemMessage

from app.config import config, resolve_log_dir
from app.services import llm, model_profiles
from app.services.anthropic_adapter import (
    AnthropicCompatibleChat,
    resolve_anthropic_messages_url,
)
from app.tools.doc_parser import (
    _extract_pdf_page_layout,
    _split_inline_bullets,
    parse_document,
)
from app.web.routers.common import ApiError
from app.web.routers.system import StoragePathsUpdateRequest, update_storage_paths


class DocParserUpgradeTests(unittest.TestCase):
    def test_docx_prose_table_and_merged_cells_do_not_flatten_into_brick(self) -> None:
        from docx import Document

        with tempfile.TemporaryDirectory() as tmp:
            fp = Path(tmp) / "taskbook.docx"
            doc = Document()
            doc.add_heading("毕业设计任务书", level=1)

            table = doc.add_table(rows=3, cols=2)
            # 第 1 行：短元数据表头
            table.cell(0, 0).text = "题目"
            table.cell(0, 1).text = "知识脉络问答系统"
            # 第 2 行：水平合并的长正文格（模拟高校任务书）
            merged = table.cell(1, 0).merge(table.cell(1, 1))
            merged.text = (
                "一、主要研究内容 围绕《Python 程序设计》课程资料开展研究。"
                "1. 文献梳理与定位分析：完成多维对比分析。"
                "2. 文档治理规范与不可变快照：建立统一规范化机制。"
                "3. 独立原文索引与证据回查：支持行级引用与旧版原文回查。"
            )
            # 第 3 行：2 列标签 + 多段正文
            table.cell(2, 0).text = "二、基本要求"
            c2 = table.cell(2, 1)
            c2.text = "1. 原型基线登记与隔离开发。"
            c2.add_paragraph("2. 核心数据持久化与回归验证。")
            c2.add_paragraph("▸ 工程化能力：重视确定性规则兜底 ▸ 评测与前端：覆盖全链路回归")

            doc.save(str(fp))
            parsed = parse_document(str(fp))

            self.assertEqual(parsed.get("file_type"), ".docx")
            self.assertFalse(parsed.get("error"))
            content = parsed["content"]
            # 短信息保留表格
            self.assertIn("| 题目 | 知识脉络问答系统 |", content)
            # 合并格长正文展开为结构化标题与编号条目，不得重复出现两次，也不得被压进 | ... | 表格行
            self.assertIn("### 一、主要研究内容", content)
            self.assertEqual(content.count("一、主要研究内容"), 1)
            self.assertIn("1. 文献梳理与定位分析", content)
            self.assertIn("2. 文档治理规范与不可变快照", content)
            self.assertIn("### 二、基本要求", content)
            # 内联 ▸ 项符号被拆成独立 Markdown 列表项
            self.assertIn("- 工程化能力：重视确定性规则兜底", content)
            self.assertIn("- 评测与前端：覆盖全链路回归", content)

    def test_pdf_layout_restores_visual_order_and_splits_inline_bullets(self) -> None:
        class FakePdfPage:
            def extract_text(self, visitor_text=None):
                assert visitor_text is not None
                # 故意按乱序（先下方正文、再上方大字号标题）发射片段，模拟真实 PDF 内容流乱序
                events = [
                    ("双引擎审查: 规则检测 SQL 注入。▸ Agent 工程化: Provider 工厂支持多模型切换。", 60, 420, 10.0),
                    ("1. Code Review Agent — 事件驱动 AI 代码审查平台", 60, 500, 13.0),
                    ("林知远 AI 应用开发工程师", 60, 740, 18.0),
                    ("13800000000 | demo@example.com | 北京", 60, 710, 10.0),
                ]
                for text, x, y, size in events:
                    visitor_text(text, [1, 0, 0, 1, 0, 0], [1, 0, 0, 1, x, y], {}, size)
                return ""

        md = _extract_pdf_page_layout(FakePdfPage())
        # 视觉顶部姓名标题必须排在项目条目与正文之前
        idx_name = md.index("林知远 AI 应用开发工程师")
        idx_contact = md.index("13800000000 | demo@example.com | 北京")
        idx_proj = md.index("1. Code Review Agent")
        idx_bullet = md.index("- Agent 工程化")
        self.assertLess(idx_name, idx_contact)
        self.assertLess(idx_contact, idx_proj)
        self.assertLess(idx_proj, idx_bullet)
        self.assertIn("# 林知远 AI 应用开发工程师", md)

    def test_split_inline_bullets_handles_multiple_glyphs(self) -> None:
        parts = _split_inline_bullets("概述。▸ 第一点：说明A ▸ 第二点：说明B • 第三点：说明C")
        self.assertEqual(
            parts,
            ["概述。", "- 第一点：说明A", "- 第二点：说明B", "- 第三点：说明C"],
        )


class ModelCompatibilityAndAnthropicTests(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        self._orig_db = config.DATABASE_PATH
        self._orig_vault = config.MODEL_VAULT_KEY
        self._orig_data = config.KNOWNEXUS_DATA_DIR
        self._orig_env = {
            k: os.environ.get(k)
            for k in ("KNOWNEXUS_DATA_DIR", "DATABASE_PATH", "MODEL_VAULT_KEY", "KNOWNEXUS_LOG_DIR", "KNOWNEXUS_BACKUP_DIR")
        }
        os.environ["KNOWNEXUS_DATA_DIR"] = self._tmp.name
        config.KNOWNEXUS_DATA_DIR = self._tmp.name
        config.DATABASE_PATH = str(Path(self._tmp.name) / "test.db")
        config.MODEL_VAULT_KEY = ""
        os.environ.pop("MODEL_VAULT_KEY", None)

    def tearDown(self) -> None:
        for k, v in self._orig_env.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        config.DATABASE_PATH = self._orig_db
        config.MODEL_VAULT_KEY = self._orig_vault
        config.KNOWNEXUS_DATA_DIR = self._orig_data
        self._tmp.cleanup()

    def test_endpoint_normalization_and_opencode_go_and_local_ollama_profiles(self) -> None:
        # 自动剥离误粘贴的 /chat/completions 与 /messages 后缀
        self.assertEqual(
            model_profiles.normalize_endpoint_url(
                "openai_compatible", "https://opencode.ai/zen/go/v1/chat/completions"
            ),
            "https://opencode.ai/zen/go/v1",
        )
        self.assertEqual(
            model_profiles.normalize_endpoint_url(
                "anthropic_compatible", "https://opencode.ai/zen/go/v1/messages/"
            ),
            "https://opencode.ai/zen/go/v1",
        )
        self.assertEqual(
            resolve_anthropic_messages_url("https://opencode.ai/zen/go/v1"),
            "https://opencode.ai/zen/go/v1/messages",
        )
        self.assertEqual(
            resolve_anthropic_messages_url("https://api.anthropic.com"),
            "https://api.anthropic.com/v1/messages",
        )

        # OpenCode Go Anthropic 协议模型可正常加密入库并构造适配器
        p_anth = model_profiles.add_model_profile(
            "OpenCode Go MiniMax",
            "anthropic_compatible",
            "minimax-m2.5",
            "sk-opencode-test",
            "https://opencode.ai/zen/go/v1/messages",
        )
        self.assertEqual(p_anth["provider"], "anthropic_compatible")
        self.assertEqual(p_anth["endpoint_url"], "https://opencode.ai/zen/go/v1")

        client = llm.build_llm("anthropic_compatible", "minimax-m2.5", "sk-opencode-test", p_anth["endpoint_url"])
        self.assertIsInstance(client, AnthropicCompatibleChat)

        # 局域网 Ollama 免密钥添加
        p_local = model_profiles.add_model_profile(
            "LAN Ollama",
            "openai_compatible",
            "qwen2.5:14b",
            "",
            "http://192.168.1.50:11434/v1",
        )
        self.assertTrue(p_local["configured"])
        self.assertEqual(p_local["endpoint_url"], "http://192.168.1.50:11434/v1")

    def test_anthropic_adapter_invoke_with_bearer_fallback_and_sse_stream(self) -> None:
        chat = AnthropicCompatibleChat(
            model="minimax-m2.5",
            api_key="sk-go-key",
            endpoint_url="https://opencode.ai/zen/go/v1",
        )

        # 模拟非官方网关首次 x-api-key 返回 401，自动回退 Authorization: Bearer 成功
        resp_401 = MagicMock(status_code=401, text="Unauthorized")
        resp_200 = MagicMock(status_code=200)
        resp_200.json.return_value = {
            "id": "msg_1",
            "model": "minimax-m2.5",
            "content": [{"type": "text", "text": "OK from OpenCode Go"}],
            "usage": {"input_tokens": 12, "output_tokens": 5},
        }
        mock_client = MagicMock()
        mock_client.__enter__.return_value = mock_client
        mock_client.post.side_effect = [resp_401, resp_200]

        with patch("app.services.anthropic_adapter.httpx.Client", return_value=mock_client):
            result = chat.invoke([SystemMessage(content="sys"), HumanMessage(content="hi")])

        self.assertEqual(result.content, "OK from OpenCode Go")
        self.assertEqual(mock_client.post.call_count, 2)
        second_headers = mock_client.post.call_args_list[1].kwargs["headers"]
        self.assertEqual(second_headers["Authorization"], "Bearer sk-go-key")

        # SSE 流式解析测试
        sse_lines = [
            "event: content_block_delta",
            'data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"你"}}',
            'data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"好"}}',
            "data: [DONE]",
        ]
        stream_resp = MagicMock(status_code=200)
        stream_resp.__enter__.return_value = stream_resp
        stream_resp.iter_lines.return_value = iter(sse_lines)
        stream_client = MagicMock()
        stream_client.__enter__.return_value = stream_client
        stream_client.stream.return_value = stream_resp

        with patch("app.services.anthropic_adapter.httpx.Client", return_value=stream_client):
            chunks = [c.content for c in chat.stream([HumanMessage(content="hi")])]
        self.assertEqual(chunks, ["你", "好"])

    def test_suggest_alternate_protocol_for_opencode_go(self) -> None:
        self.assertEqual(
            model_profiles._suggest_alternate_protocol(
                "openai_compatible",
                "minimax-m2.5",
                "https://opencode.ai/zen/go/v1",
                "Error code: 404 - model not supported on /chat/completions",
            ),
            "anthropic_compatible",
        )


class CustomStoragePathsTests(unittest.TestCase):
    def setUp(self) -> None:
        self._orig_log = config.KNOWNEXUS_LOG_DIR
        self._orig_env_log = os.environ.get("KNOWNEXUS_LOG_DIR")

    def tearDown(self) -> None:
        config.KNOWNEXUS_LOG_DIR = self._orig_log
        if self._orig_env_log is None:
            os.environ.pop("KNOWNEXUS_LOG_DIR", None)
        else:
            os.environ["KNOWNEXUS_LOG_DIR"] = self._orig_env_log

    def test_resolve_log_dir_respects_explicit_env(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            custom_logs = Path(tmp) / "my-logs"
            os.environ["KNOWNEXUS_LOG_DIR"] = str(custom_logs)
            self.assertEqual(resolve_log_dir(), custom_logs.resolve())

    def test_update_storage_paths_rejects_backup_inside_data_dir_and_unc(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            data_dir = Path(tmp) / "data"
            bad_backup = data_dir / "backups"
            with self.assertRaises(ApiError) as ctx:
                update_storage_paths(
                    StoragePathsUpdateRequest(
                        data_dir=str(data_dir),
                        backup_dir=str(bad_backup),
                        migrate_existing=False,
                    )
                )
            self.assertEqual(ctx.exception.status, 400)
            self.assertIn("备份目录不能位于数据目录内部", ctx.exception.message)

            with self.assertRaises(ApiError) as unc_ctx:
                update_storage_paths(StoragePathsUpdateRequest(log_dir=r"\\server\share\logs"))
            self.assertEqual(unc_ctx.exception.status, 400)

    def test_rst_grid_table_rowspan_partial_sep_and_spaced_emphasis(self) -> None:
        raw = "\n".join([
            "+----------+--------------------+--------------------+----------------+",
            '| 字节串   | 位数（大端字节序） | 含意               | "3.4.1a2" 的值 |',
            "|==========|====================|====================|================|",
            '| 1        | 1-8                | "PY_MAJOR_VERSION" | "0x03"         |',
            "+----------+--------------------+--------------------+----------------+",
            '| 4        | 25-28              | "PY_RELEASE_LEVEL" | "0xA"          |',
            "|          +--------------------+--------------------+----------------+",
            '|          | 29-32              | "PY_RELEASE_SERIAL"| "0x2"          |',
            "+----------+--------------------+--------------------+----------------+",
            "",
            "const unsigned long Py_Version * 属于 稳定 ABI 自 3.11 版起.*",
        ])
        with tempfile.TemporaryDirectory() as tmp:
            fp = Path(tmp) / "apiabiversion.txt"
            fp.write_text(raw, encoding="utf-8")
            parsed = parse_document(str(fp))
        content = parsed["content"]
        self.assertIn('| 字节串 | 位数（大端字节序） | 含意 | "3.4.1a2" 的值 |', content)
        self.assertIn('| 4 | 25-28 | "PY_RELEASE_LEVEL" | "0xA" |', content)
        self.assertIn('|  | 29-32 | "PY_RELEASE_SERIAL" | "0x2" |', content)
        self.assertNotIn("+----------+", content)
        self.assertIn("const unsigned long Py_Version *属于 稳定 ABI 自 3.11 版起.*", content)

    def test_rst_admonitions_dedent_cjk_and_update_check_semver(self) -> None:
        from app.web.routers.system import _parse_semver_tuple

        raw = "\n".join([
            "      返回两个复数的和，用 C 类型表示。",
            "",
            ".. note:: 该接口自 3.11 起纳入稳定 ABI。",
            "Added in version 3.11.",
        ])
        with tempfile.TemporaryDirectory() as tmp:
            fp = Path(tmp) / "capi.txt"
            fp.write_text(raw, encoding="utf-8")
            parsed = parse_document(str(fp))
        content = parsed["content"]
        self.assertIn("返回两个复数的和，用 C 类型表示。", content)
        self.assertNotIn("      返回两个复数的和", content)
        self.assertIn("> **提示**：该接口自 3.11 起纳入稳定 ABI。", content)
        self.assertIn("> **版本新增**：3.11", content)

        self.assertGreater(_parse_semver_tuple("v0.2.1"), _parse_semver_tuple("0.2.0"))
        self.assertGreater(_parse_semver_tuple("0.2.0"), _parse_semver_tuple("0.2.0-beta.1"))
        self.assertEqual(_parse_semver_tuple("v0.2.0"), _parse_semver_tuple("0.2.0"))


if __name__ == "__main__":
    unittest.main()
