"""网页抓取解压修复、TUN Fake-IP 安全校验、远程图片代理与本地 Markdown 图片沉淀单元测试。"""

from __future__ import annotations

import gzip
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx

from app.config import config
from app.tools.doc_parser import parse_document
from app.tools.safety import is_internal_url
from app.tools.web_fetcher import fetch_remote_image, fetch_url


_PNG_1X1 = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x06\x00\x00\x00\x1f\x15\xc4\x89\x00\x00\x00\nIDATx\x9cc\x00\x01"
    b"\x00\x00\x05\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82"
)


_REAL_HTTPX_CLIENT = httpx.Client


class _MockTransportClient:
    """将 httpx.Client 重定向到内存 MockTransport 的轻量替身。"""

    def __init__(self, handler):
        self._handler = handler

    def __call__(self, *args, **kwargs):
        kwargs.pop("trust_env", None)
        return _REAL_HTTPX_CLIENT(transport=httpx.MockTransport(self._handler), **kwargs)


class WebFetcherAndImagesTests(unittest.TestCase):
    def test_gzip_response_is_not_double_decompressed_and_resolves_lazy_images(self):
        html = (
            "<html><head><title>LangGraph 持久化</title></head><body><article>"
            "<h1>Checkpointers</h1>"
            "<p>LangGraph checkpointers save graph state as checkpoints at each super-step, "
            "enabling persistence, human-in-the-loop workflows, time travel, and fault tolerance.</p>"
            '<img alt="Checkpoints" data-src="/oss/images/checkpoints.jpg?fit=max&amp;q=85" />'
            "</article></body></html>"
        ).encode("utf-8")
        gz_payload = gzip.compress(html)

        def handler(request: httpx.Request) -> httpx.Response:
            return httpx.Response(
                200,
                headers={
                    "Content-Type": "text/html; charset=utf-8",
                    "Content-Encoding": "gzip",
                    "Content-Length": str(len(gz_payload)),
                },
                content=gz_payload,
                request=request,
            )

        with (
            patch("app.tools.web_fetcher.is_internal_url", return_value=False),
            patch("httpx.Client", side_effect=_MockTransportClient(handler)),
        ):
            res = fetch_url("https://docs.langchain.com/oss/python/langgraph/checkpointers")

        self.assertNotIn("error", res)
        self.assertIn("Checkpointers", res["content"])
        self.assertIn(
            "https://docs.langchain.com/oss/images/checkpoints.jpg?fit=max&q=85",
            res["content"],
        )

    def test_corrupt_compression_retries_with_identity_encoding(self):
        calls: list[str] = []

        def handler(request: httpx.Request) -> httpx.Response:
            enc = request.headers.get("accept-encoding", "")
            calls.append(enc)
            if enc != "identity":
                return httpx.Response(
                    200,
                    headers={"Content-Type": "text/html", "Content-Encoding": "deflate"},
                    content=b"not-valid-zlib-stream",
                    request=request,
                )
            return httpx.Response(
                200,
                headers={"Content-Type": "text/markdown; charset=utf-8"},
                content=b"# Retry OK\n\nRecovered cleanly via identity fallback.",
                request=request,
            )

        with (
            patch("app.tools.web_fetcher.is_internal_url", return_value=False),
            patch("httpx.Client", side_effect=_MockTransportClient(handler)),
        ):
            res = fetch_url("https://example.org/doc.md")

        self.assertNotIn("error", res)
        self.assertEqual(res["title"], "Retry OK")
        self.assertEqual(len(calls), 2)
        self.assertEqual(calls[1], "identity")

    def test_is_internal_url_allows_tun_fake_ip_for_public_domains_only(self):
        tun_answer = [(None, None, None, None, ("198.18.0.213", 443))]
        with patch("app.tools.safety.socket.getaddrinfo", return_value=tun_answer):
            self.assertFalse(is_internal_url("https://docs.langchain.com/oss/python/langgraph/overview"))
            self.assertTrue(is_internal_url("https://printer.local/status"))
            self.assertTrue(is_internal_url("http://198.18.0.213/direct-ip"))

        lan_answer = [(None, None, None, None, ("192.168.1.10", 443))]
        with patch("app.tools.safety.socket.getaddrinfo", return_value=lan_answer):
            self.assertTrue(is_internal_url("https://rebind.example/secret"))

        meta_answer = [(None, None, None, None, ("169.254.169.254", 80))]
        with patch("app.tools.safety.socket.getaddrinfo", return_value=meta_answer):
            self.assertTrue(is_internal_url("http://metadata.example/latest"))

    def test_fetch_remote_image_retries_403_with_referer_and_sanitizes_svg(self):
        referers: list[str | None] = []

        def png_handler(request: httpx.Request) -> httpx.Response:
            referers.append(request.headers.get("referer"))
            if not request.headers.get("referer"):
                return httpx.Response(403, request=request)
            return httpx.Response(200, headers={"Content-Type": "image/png"}, content=_PNG_1X1, request=request)

        with (
            patch("app.tools.web_fetcher.is_internal_url", return_value=False),
            patch("httpx.Client", side_effect=_MockTransportClient(png_handler)),
        ):
            raw, mime = fetch_remote_image("https://cdn.example.com/pic/demo.png")
        self.assertEqual(mime, "image/png")
        self.assertEqual(raw, _PNG_1X1)
        self.assertEqual(referers, [None, "https://cdn.example.com/"])

        def svg_handler(request: httpx.Request) -> httpx.Response:
            svg = b'<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>evil()</script><rect width="10" height="10"/></svg>'
            return httpx.Response(200, headers={"Content-Type": "image/svg+xml"}, content=svg, request=request)

        with (
            patch("app.tools.web_fetcher.is_internal_url", return_value=False),
            patch("httpx.Client", side_effect=_MockTransportClient(svg_handler)),
        ):
            safe_svg, svg_mime = fetch_remote_image("https://cdn.example.com/diagram.svg")
        self.assertEqual(svg_mime, "image/svg+xml")
        self.assertNotIn(b"<script", safe_svg.lower())
        self.assertNotIn(b"onload=", safe_svg.lower())

    def test_parse_local_markdown_ingests_relative_companion_images(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            db_file = root / "isolated.db"
            img_dir = root / "docs" / "images"
            img_dir.mkdir(parents=True)
            (img_dir / "diagram.png").write_bytes(_PNG_1X1)
            md_path = root / "docs" / "guide.md"
            md_path.write_text("# Guide\n\n![Arch](./images/diagram.png)\n", encoding="utf-8")

            prev_db = config.DATABASE_PATH
            config.DATABASE_PATH = str(db_file)
            try:
                parsed = parse_document(str(md_path))
            finally:
                config.DATABASE_PATH = prev_db

            self.assertNotIn("error", parsed)
            self.assertIn("![Arch](/api/v1/workspace/attachments/", parsed["content"])
            attachments = list((root / "note_attachments").glob("*.png"))
            self.assertEqual(len(attachments), 1)


if __name__ == "__main__":
    unittest.main()
