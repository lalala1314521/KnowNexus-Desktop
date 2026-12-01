"""Subtitle downloads share webpage SSRF and bounded-streaming policy, offline."""

import unittest
from unittest.mock import patch

import httpx

from app.tools.video_subtitles import fetch_video_subtitles


class SubtitleSecurityTest(unittest.TestCase):
    def fetch(self, url, handler):
        client = httpx.Client(transport=httpx.MockTransport(handler), trust_env=False)
        with patch("httpx.Client", return_value=client):
            return fetch_video_subtitles(url)

    def test_private_literals_and_invalid_schemes_never_reach_transport(self):
        for url in ["http://127.0.0.1/a.vtt", "http://10.0.0.1/a.srt",
                    "http://[::1]/a.vtt", "file:///a.vtt",
                    "https://user:secret@8.8.8.8/a.vtt"]:
            with self.subTest(url=url):
                result = self.fetch(url, lambda request: self.fail("must not fetch private target"))
                self.assertIn("内网地址", result["error"])
                self.assertEqual(result["content"], "")

    def test_public_name_resolving_to_private_address_is_rejected(self):
        answers = [(None, None, None, None, ("192.168.1.1", 443))]
        with patch("app.tools.safety.socket.getaddrinfo", return_value=answers):
            result = self.fetch("https://captions.example/a.vtt", lambda request: self.fail("private DNS"))
        self.assertIn("内网地址", result["error"])

    def test_redirect_is_checked_before_private_request(self):
        seen = []

        def handler(request):
            seen.append(str(request.url))
            return httpx.Response(302, headers={"location": "http://127.0.0.1/private.vtt"})

        result = self.fetch("https://8.8.8.8/a.vtt", handler)
        self.assertEqual(seen, ["https://8.8.8.8/a.vtt"])
        self.assertIn("内网地址", result["error"])

    def test_redirect_limit_is_bounded(self):
        seen = []

        def handler(request):
            seen.append(str(request.url))
            return httpx.Response(302, headers={"location": "/again.vtt"})

        result = self.fetch("https://8.8.8.8/a.vtt", handler)
        self.assertEqual(len(seen), 6)
        self.assertIn("重定向次数", result["error"])

    def test_large_declared_and_streamed_bodies_are_rejected(self):
        class Chunks(httpx.SyncByteStream):
            def __iter__(self):
                yield b"a" * 20
                yield b"b" * 20

        with patch("app.tools.web_fetcher._MAX_RESPONSE_BYTES", 32):
            for headers in ({"content-length": "33"}, {}):
                result = self.fetch("https://8.8.8.8/a.vtt", lambda request: httpx.Response(
                    200, headers=headers, stream=Chunks()))
                self.assertIn("超过", result["error"])
                self.assertEqual(result["content"], "")

    def test_public_redirect_preserves_clean_subtitles_and_final_url(self):
        def handler(request):
            if request.url.path == "/a.vtt":
                return httpx.Response(302, headers={"location": "/final.vtt"})
            return httpx.Response(200, text="WEBVTT\n\n00:00:00.000 --> 00:00:01.000\n合成字幕。")

        result = self.fetch("https://8.8.8.8/a.vtt?lang=zh", handler)
        self.assertNotIn("error", result)
        self.assertEqual(result["content"], "合成字幕。")
        self.assertEqual(result["url"], "https://8.8.8.8/final.vtt")

    def test_empty_subtitles_remain_an_explicit_failure(self):
        result = self.fetch("https://8.8.8.8/a.vtt", lambda request: httpx.Response(200, text="WEBVTT\n\n"))
        self.assertIn("没有可读取", result["error"])


if __name__ == "__main__":
    unittest.main()
