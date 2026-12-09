"""联网搜索工具：优先使用 Tavily（配置 API Key 时），自动回退免 Key 公开搜索（Bing RSS / Wikipedia API）。"""

from __future__ import annotations

import base64
import html
import re
import xml.etree.ElementTree as ET
from urllib.parse import parse_qs, quote, urlencode, urlparse

import httpx

from app.config import config
from app.logging_config import get_logger
from app.tools.safety import is_internal_url

logger = get_logger("tools.web_search")

_USER_AGENT = "KnowNexusDesktop/0.3 (+https://github.com/lalala1314521/KnowNexus-Desktop)"
_TAG_RE = re.compile(r"<[^>]+>")
_SPACE_RE = re.compile(r"\s+")
_CJK_RE = re.compile(r"[\u4e00-\u9fff]")
_ERROR_TITLES = frozenset({"搜索失败", "错误"})


def is_web_search_error(results: list[dict] | None) -> bool:
    """Return True if search_web() returned an error sentinel payload."""
    if not results:
        return False
    first = results[0]
    return isinstance(first, dict) and str(first.get("title") or "") in _ERROR_TITLES and not str(first.get("url") or "").strip()


def _clean_text(raw: str | None) -> str:
    if not raw:
        return ""
    stripped = _TAG_RE.sub(" ", html.unescape(raw))
    return _SPACE_RE.sub(" ", stripped).strip()


def _unwrap_bing_url(url: str) -> str:
    """Decode Bing /ck/a redirect wrappers into the underlying canonical URL when present."""
    candidate = (url or "").strip()
    if not candidate:
        return ""
    parsed = urlparse(candidate)
    if parsed.netloc.lower().endswith("bing.com") and parsed.path.startswith("/ck/a"):
        encoded = (parse_qs(parsed.query).get("u") or [""])[0]
        if encoded.startswith("a1") and len(encoded) > 2:
            b64 = encoded[2:]
            padding = "=" * (-len(b64) % 4)
            try:
                decoded = base64.urlsafe_b64decode(b64 + padding).decode("utf-8", errors="ignore").strip()
                if decoded.startswith(("http://", "https://")):
                    return decoded
            except Exception:
                pass
    return candidate


def _is_usable_result_url(url: str) -> bool:
    if not url:
        return False
    parsed = urlparse(url)
    if parsed.scheme.lower() not in ("http", "https") or not parsed.netloc:
        return False
    return not is_internal_url(url)


def _search_tavily(query: str, max_results: int) -> list[dict]:
    api_key = str(config.TAVILY_API_KEY or "").strip()
    if not api_key:
        return []
    try:
        from tavily import TavilyClient
    except ImportError:
        return []

    client = TavilyClient(api_key=api_key)
    response = client.search(query, max_results=max_results)
    results = response.get("results", []) if isinstance(response, dict) else []
    cleaned: list[dict] = []
    for item in results:
        if not isinstance(item, dict):
            continue
        url = str(item.get("url") or "").strip()
        if url and not _is_usable_result_url(url):
            continue
        title = _clean_text(str(item.get("title") or ""))
        content = _clean_text(str(item.get("content") or ""))
        if not title and not content:
            continue
        cleaned.append({
            "title": title or url,
            "url": url,
            "content": content,
            "provider": "tavily",
        })
        if len(cleaned) >= max_results:
            break
    return cleaned


def _search_bing_rss(query: str, max_results: int) -> list[dict]:
    has_cjk = bool(_CJK_RE.search(query))
    params: dict[str, str] = {"format": "rss", "q": query}
    if has_cjk:
        params["setlang"] = "zh-Hans"
        params["mkt"] = "zh-CN"
    url = "https://www.bing.com/search?" + urlencode(params)
    headers = {
        "User-Agent": _USER_AGENT,
        "Accept": "application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.5",
        "Accept-Encoding": "identity",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8" if has_cjk else "en-US,en;q=0.9,zh-CN;q=0.7",
    }
    with httpx.Client(timeout=12.0, follow_redirects=True) as client:
        response = client.get(url, headers=headers)
        response.raise_for_status()
        body = response.text

    if not body or "<rss" not in body.lower():
        raise ValueError("Bing RSS 返回了非 XML 内容")

    root = ET.fromstring(body)
    items = root.findall("./channel/item")
    results: list[dict] = []
    seen_urls: set[str] = set()
    for item in items:
        raw_link = (item.findtext("link") or "").strip()
        link = _unwrap_bing_url(raw_link)
        if not _is_usable_result_url(link) or link in seen_urls:
            continue
        title = _clean_text(item.findtext("title"))
        desc = _clean_text(item.findtext("description"))
        if not title and not desc:
            continue
        seen_urls.add(link)
        results.append({
            "title": title or link,
            "url": link,
            "content": desc,
            "provider": "bing_rss",
        })
        if len(results) >= max_results:
            break
    return results


def _search_wikipedia(query: str, max_results: int) -> list[dict]:
    lang = "zh" if _CJK_RE.search(query) else "en"
    endpoint = f"https://{lang}.wikipedia.org/w/api.php?" + urlencode({
        "action": "query",
        "list": "search",
        "srsearch": query,
        "format": "json",
        "srlimit": str(max_results),
        "utf8": "1",
    })
    headers = {
        "User-Agent": _USER_AGENT,
        "Accept": "application/json",
        "Accept-Encoding": "identity",
    }
    with httpx.Client(timeout=10.0, follow_redirects=True) as client:
        response = client.get(endpoint, headers=headers)
        response.raise_for_status()
        payload = response.json()

    entries = ((payload.get("query") or {}).get("search") or []) if isinstance(payload, dict) else []
    results: list[dict] = []
    for entry in entries:
        if not isinstance(entry, dict):
            continue
        title = _clean_text(str(entry.get("title") or ""))
        if not title:
            continue
        snippet = _clean_text(str(entry.get("snippet") or ""))
        page_url = f"https://{lang}.wikipedia.org/wiki/{quote(title.replace(' ', '_'))}"
        results.append({
            "title": f"{title} - Wikipedia",
            "url": page_url,
            "content": snippet or title,
            "provider": "wikipedia",
        })
        if len(results) >= max_results:
            break
    return results


def search_web(query: str, max_results: int | None = None) -> list[dict]:
    """联网搜索：配置 Tavily Key 时优先使用 Tavily，未配置或失败时自动回退 Bing RSS 与 Wikipedia API。"""
    clean_query = _SPACE_RE.sub(" ", str(query or "")).strip()
    if not clean_query:
        return []
    max_r = max(1, int(max_results or config.TAVILY_MAX_RESULTS or 5))
    errors: list[str] = []

    if str(config.TAVILY_API_KEY or "").strip():
        try:
            tavily_results = _search_tavily(clean_query, max_r)
            if tavily_results:
                return tavily_results
        except Exception as exc:
            logger.warning("Tavily 联网搜索失败，将尝试公开搜索回退: %s", exc)
            errors.append(f"Tavily: {exc}")

    for provider_name, provider_fn in (
        ("Bing", _search_bing_rss),
        ("Wikipedia", _search_wikipedia),
    ):
        try:
            fallback_results = provider_fn(clean_query, max_r)
            if fallback_results:
                return fallback_results
        except Exception as exc:
            logger.warning("%s 公开联网搜索失败: %s", provider_name, exc)
            errors.append(f"{provider_name}: {exc}")

    if errors:
        return [{"title": "搜索失败", "url": "", "content": "；".join(errors)}]
    return []
