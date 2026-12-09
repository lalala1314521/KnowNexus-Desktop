"""逐跳校验公网 HTTP(S) 重定向的网页与远程图片抓取工具。"""

from __future__ import annotations

from collections import OrderedDict
import json
import re
import threading
import time
import zlib
from urllib.parse import urljoin, urlsplit

from app.tools.safety import is_internal_url

_REDIRECT_CODES = {301, 302, 303, 307, 308}
_MAX_REDIRECTS = 5
_MAX_RESPONSE_BYTES = 10 * 1024 * 1024
_MAX_IMAGE_BYTES = 15 * 1024 * 1024
_IMAGE_CACHE_MAX_ENTRIES = 64
_IMAGE_CACHE_TTL_SECONDS = 300.0
_IMAGE_CACHE_MAX_ITEM_BYTES = 8 * 1024 * 1024
_IMAGE_FETCH_TOTAL_BUDGET_SECONDS = 12.0

_image_cache_lock = threading.Lock()
_remote_image_cache: OrderedDict[str, tuple[float, bytes, str]] = OrderedDict()


def clear_remote_image_cache() -> None:
    """清空远程图片代理的内存 LRU 缓存。"""
    with _image_cache_lock:
        _remote_image_cache.clear()


def _cache_get_remote_image(url: str) -> tuple[bytes, str] | None:
    now = time.monotonic()
    with _image_cache_lock:
        entry = _remote_image_cache.get(url)
        if entry is None:
            return None
        expires_at, raw, mime = entry
        if now >= expires_at:
            _remote_image_cache.pop(url, None)
            return None
        _remote_image_cache.move_to_end(url)
        return raw, mime


def _cache_put_remote_image(url: str, raw: bytes, mime: str) -> None:
    if len(raw) > _IMAGE_CACHE_MAX_ITEM_BYTES:
        return
    expires_at = time.monotonic() + _IMAGE_CACHE_TTL_SECONDS
    with _image_cache_lock:
        _remote_image_cache[url] = (expires_at, raw, mime)
        _remote_image_cache.move_to_end(url)
        while len(_remote_image_cache) > _IMAGE_CACHE_MAX_ENTRIES:
            _remote_image_cache.popitem(last=False)

# 仅声明 stdlib 原生支持的 gzip/deflate，避免未装 brotli/zstd 时出现解压缩失败；
# 同时附上标准浏览器头减少文档站点反爬拒绝。
_DEFAULT_PAGE_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/132.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,text/markdown;q=0.8,*/*;q=0.7",
    "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
    "Accept-Encoding": "gzip, deflate",
}

_DEFAULT_IMAGE_HEADERS = {
    "User-Agent": _DEFAULT_PAGE_HEADERS["User-Agent"],
    "Accept": "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
    "Accept-Language": _DEFAULT_PAGE_HEADERS["Accept-Language"],
    "Accept-Encoding": "gzip, deflate",
}

_STRIP_RESPONSE_HEADERS = frozenset({"content-encoding", "content-length", "transfer-encoding"})
_LAZY_IMG_ATTRS = (
    "data-src",
    "data-original",
    "data-actualsrc",
    "data-lazy-src",
    "data-echo",
    "data-url",
)
_MD_IMAGE_RE = re.compile(r"!\[([^\]]*)\]\(([^)\s]+)(\s+\"[^\"]*\")?\)")
_SVG_SCRIPT_RE = re.compile(r"(?is)<(?:script|foreignObject)\b[^>]*>.*?</(?:script|foreignObject)>")
_SVG_EVENT_ATTR_RE = re.compile(r'(?i)\s+on[a-z]+\s*=\s*(?:"[^"]*"|\'[^\']*\'|[^\s>]+)')
_SVG_JS_HREF_RE = re.compile(r'(?i)(href\s*=\s*["\'])\s*javascript:[^"\']*(["\'])')


def _strip_transport_headers(headers) -> list[tuple[str, str]]:
    """`iter_bytes()` 已完成流式解压，复制 Response 时必须剥离 Content-Encoding，
    否则 httpx 读取 `.text` / `.content` 会触发二次解压并报错 `Error -3: incorrect header check`。
    """
    items = headers.multi_items() if hasattr(headers, "multi_items") else list(headers.items())
    return [(k, v) for k, v in items if str(k).lower() not in _STRIP_RESPONSE_HEADERS]


def _safe_get(
    url: str,
    *,
    headers: dict[str, str] | None = None,
    max_bytes: int | None = None,
    deadline: float | None = None,
):
    """不自动跟随重定向；每次请求前校验目标，避免跳转绕过 SSRF 检查。"""
    import httpx

    limit = _MAX_RESPONSE_BYTES if max_bytes is None else max_bytes
    base_headers = dict(_DEFAULT_PAGE_HEADERS)
    if headers:
        base_headers.update(headers)

    def _remaining_timeout(default: float = 15.0) -> float:
        if deadline is None:
            return default
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            raise TimeoutError("远程资源抓取超时（超过总耗时预算）")
        return min(default, max(0.1, remaining))

    current = url
    with httpx.Client(follow_redirects=False, timeout=_remaining_timeout(), trust_env=False) as client:
        for redirect_count in range(_MAX_REDIRECTS + 1):
            _remaining_timeout()
            if is_internal_url(current):
                raise ValueError("不允许访问内网地址或无效 URL")
            target = ""
            # 若上游返回损坏的 gzip/deflate（如 raw deflate 缺少 zlib header），自动以 identity 重试一次。
            attempts = (base_headers, {**base_headers, "Accept-Encoding": "identity"})
            for attempt_idx, req_headers in enumerate(attempts):
                step_timeout = _remaining_timeout()
                try:
                    with client.stream("GET", current, headers=req_headers, timeout=step_timeout) as response:
                        if response.status_code in _REDIRECT_CODES:
                            location = response.headers.get("location")
                            if not location:
                                raise ValueError("网页重定向缺少目标地址")
                            target = urljoin(current, location)
                            if is_internal_url(target):
                                raise ValueError("网页重定向目标不允许访问内网地址")
                            if redirect_count == _MAX_REDIRECTS:
                                raise ValueError("网页重定向次数过多")
                            break
                        response.raise_for_status()
                        content_length = response.headers.get("content-length")
                        if content_length:
                            try:
                                if int(content_length) > limit:
                                    mb = max(1, round(limit / (1024 * 1024)))
                                    raise ValueError(f"网页正文超过 {mb}MB 限制")
                            except ValueError as exc:
                                if "超过" in str(exc):
                                    raise
                                raise ValueError("网页响应长度无效") from exc
                        body = bytearray()
                        for chunk in response.iter_bytes():
                            if deadline is not None and time.monotonic() > deadline:
                                raise TimeoutError("远程资源读取超时（超过总耗时预算）")
                            body.extend(chunk)
                            if len(body) > limit:
                                mb = max(1, round(limit / (1024 * 1024)))
                                raise ValueError(f"网页正文超过 {mb}MB 限制")
                        clean_headers = _strip_transport_headers(response.headers)
                        response_copy = httpx.Response(
                            response.status_code,
                            headers=clean_headers,
                            content=bytes(body),
                            request=response.request,
                        )
                        return response_copy, current
                except (httpx.DecodingError, zlib.error):
                    if attempt_idx == 0:
                        continue
                    raise
            current = target
    raise ValueError("网页重定向次数过多")


def _first_srcset_url(srcset: str) -> str:
    for item in (srcset or "").split(","):
        token = item.strip().split()
        if token and token[0] and not token[0].startswith("data:"):
            return token[0]
    return ""


def _resolve_img_src(el, base_url: str) -> str:
    raw_src = str(el.attrib.get("src") or "").strip()
    if not raw_src or raw_src.startswith("data:image/svg+xml") or raw_src.startswith("data:image/gif"):
        for attr in _LAZY_IMG_ATTRS:
            cand = str(el.attrib.get(attr) or "").strip()
            if cand:
                raw_src = cand
                break
    if not raw_src:
        srcset = str(el.attrib.get("srcset") or el.attrib.get("data-srcset") or "").strip()
        raw_src = _first_srcset_url(srcset)
    parent = el.getparent() if hasattr(el, "getparent") else None
    if not raw_src and parent is not None and str(getattr(parent, "tag", "")).lower() == "picture":
        for source in parent.xpath(".//source"):
            cand = _first_srcset_url(str(source.attrib.get("srcset") or source.attrib.get("data-srcset") or ""))
            if cand:
                raw_src = cand
                break
    if not raw_src or raw_src.startswith("javascript:"):
        return ""
    if raw_src.startswith("data:"):
        return raw_src
    return urljoin(base_url, raw_src)


def _extract_doc_title(doc) -> str:
    for content in doc.xpath("//meta[@property='og:title']/@content"):
        text = str(content or "").strip()
        if text:
            return text
    for text in doc.xpath("//title/text()"):
        cleaned = str(text or "").strip()
        if cleaned:
            return cleaned
    return ""


def _preprocess_html_for_extraction(html: str, final_url: str) -> tuple[str, str]:
    """标准化懒加载图片地址并将相对链接转为绝对 URL，同时提取标题兜底（基于内置 lxml.html）。"""
    if not html or not html.strip():
        return html, ""
    try:
        from lxml import html as lxml_html

        doc = lxml_html.fromstring(html)
    except Exception:
        return html, ""

    fallback_title = _extract_doc_title(doc)

    for img in doc.xpath("//img"):
        resolved = _resolve_img_src(img, final_url)
        if resolved:
            img.attrib["src"] = resolved

    for anchor in doc.xpath("//a[@href]"):
        href = str(anchor.attrib.get("href") or "").strip()
        if href and not href.startswith(("#", "javascript:", "mailto:")):
            anchor.attrib["href"] = urljoin(final_url, href)

    return lxml_html.tostring(doc, encoding="unicode", method="html"), fallback_title


def _absolutize_markdown_images(markdown_text: str, final_url: str) -> str:
    if not markdown_text or "![" not in markdown_text:
        return markdown_text

    def _replace(match: re.Match[str]) -> str:
        alt = match.group(1)
        src = match.group(2)
        title_part = match.group(3) or ""
        if src.startswith(("http://", "https://", "data:", "/api/v1/")):
            return match.group(0)
        resolved = urljoin(final_url, src)
        return f"![{alt}]({resolved}{title_part})"

    return _MD_IMAGE_RE.sub(_replace, markdown_text)


def _extract_markdown_title(markdown_text: str) -> str:
    for line in markdown_text.splitlines():
        s = line.strip()
        if s.startswith("# "):
            return s[2:].strip()
    return ""


def _decode_response_text(response) -> str:
    content_type = (response.headers.get("content-type") or "").lower()
    if "charset=" in content_type:
        return response.text
    raw = response.content
    for enc in ("utf-8", "gb18030", "latin-1"):
        try:
            return raw.decode(enc)
        except UnicodeDecodeError:
            continue
    return response.text


def fetch_url(url: str) -> dict:
    """抓取网页正文（含图片绝对地址），返回 title, content, url。"""
    try:
        response, final_url = _safe_get(url)
    except Exception as exc:
        message = str(exc)
        if "内网地址" in message or "无效 URL" in message:
            return {"title": "", "content": "", "url": url, "error": message}
        return {"title": "", "content": "", "url": url, "error": f"无法下载网页内容：{message}"}

    content_type = (response.headers.get("content-type") or "").lower()
    raw_text = _decode_response_text(response)

    # 若目标直接返回 Markdown / 纯文本（如 docs.langchain.com/*.md 或 raw GitHub）
    if "text/markdown" in content_type or "text/plain" in content_type:
        cleaned = _absolutize_markdown_images(raw_text.strip(), final_url)
        if not cleaned:
            return {"title": "", "content": "", "url": final_url, "error": "网页正文为空"}
        return {
            "title": _extract_markdown_title(cleaned) or urlsplit(final_url).path.rsplit("/", 1)[-1] or final_url,
            "content": cleaned,
            "url": final_url,
        }

    prepared_html, fallback_title = _preprocess_html_for_extraction(raw_text, final_url)

    try:
        import trafilatura

        markdown_text = trafilatura.extract(
            prepared_html,
            output_format="markdown",
            include_tables=True,
            include_formatting=True,
            include_links=True,
            include_images=True,
            url=final_url,
        )
        meta_json = trafilatura.extract(
            prepared_html, output_format="json", with_metadata=True, url=final_url
        )
        data = json.loads(meta_json) if meta_json else {}
        extracted = _absolutize_markdown_images((markdown_text or "").strip(), final_url)
        title = (data.get("title") or fallback_title or "").strip()

        # 若 trafilatura 未产出 Markdown、提取结果过短，或丢掉了正文里的所有图片，用结构化 HTML 兜底
        fallback_res = None
        if not extracted or len(extracted) < 160 or ("![" not in extracted and "<img" in prepared_html.lower()):
            fallback_res = _extract_html_fallback(prepared_html, final_url)
            fallback_content = fallback_res.get("content", "")
            fallback_has_images = "![" in fallback_content
            if (
                not extracted
                or len(fallback_content) > len(extracted) * 1.2
                or (
                    fallback_has_images
                    and "![" not in extracted
                    and len(fallback_content) >= int(len(extracted) * 0.75)
                )
            ):
                if not fallback_res.get("title") and title:
                    fallback_res["title"] = title
                return fallback_res

        if not extracted:
            fallback_plain = (data.get("text") or "").strip()
            if fallback_plain:
                return {"title": title, "content": fallback_plain, "url": final_url}
            return {"title": "", "content": "", "url": final_url, "error": "无法提取网页正文"}
        return {
            "title": title,
            "content": extracted,
            "url": final_url,
        }
    except ImportError:
        return _extract_html_fallback(prepared_html, final_url)
    except Exception as exc:
        fallback_res = _extract_html_fallback(prepared_html, final_url)
        if fallback_res.get("content"):
            return fallback_res
        return {"title": "", "content": "", "url": final_url, "error": f"无法提取网页正文：{exc}"}


def _has_ancestor(el, tag_name: str) -> bool:
    parent = el.getparent()
    while parent is not None:
        if str(getattr(parent, "tag", "")).lower() == tag_name:
            return True
        parent = parent.getparent()
    return False


def _extract_html_fallback(html: str, final_url: str) -> dict:
    """结构化 HTML 正文与图片提取兜底（仅依赖内置 lxml.html，不依赖 bs4）。"""
    if not html or not html.strip():
        return {"title": "", "content": "", "url": final_url}
    try:
        from lxml import html as lxml_html

        doc = lxml_html.fromstring(html)
    except Exception:
        import html as std_html

        plain = re.sub(r"<[^>]+>", " ", html)
        plain = re.sub(r"\s+", " ", std_html.unescape(plain)).strip()
        return {"title": "", "content": plain, "url": final_url}

    title = _extract_doc_title(doc)

    for tag in list(doc.xpath("//script | //style | //noscript | //nav | //footer | //aside")):
        if tag.getparent() is not None:
            tag.drop_tree()

    root = None
    for candidate_xpath in ("//article", "//main", "//body"):
        found = doc.xpath(candidate_xpath)
        if found:
            root = found[0]
            break
    if root is None:
        root = doc

    blocks: list[str] = []
    seen_imgs: set[str] = set()
    target_tags = {"h1", "h2", "h3", "h4", "p", "pre", "li", "blockquote", "img"}

    for el in root.iter():
        tag_name = str(getattr(el, "tag", "")).lower()
        if tag_name not in target_tags:
            continue
        # 跳过嵌套在 pre 内的子元素，避免重复
        if tag_name != "pre" and _has_ancestor(el, "pre"):
            continue
        if tag_name == "img":
            src = _resolve_img_src(el, final_url)
            if src and src not in seen_imgs:
                seen_imgs.add(src)
                alt = str(el.attrib.get("alt") or "图片").strip().replace("]", "")
                blocks.append(f"![{alt}]({src})")
            continue
        if tag_name == "pre":
            code_text = "".join(el.itertext()).strip()
            if code_text:
                blocks.append(f"```\n{code_text}\n```")
            continue
        text = re.sub(r"\s+", " ", " ".join(el.itertext())).strip()
        if not text:
            continue
        if tag_name in ("h1", "h2", "h3", "h4"):
            blocks.append(f"{'#' * int(tag_name[1])} {text}")
        elif tag_name == "li":
            blocks.append(f"- {text}")
        elif tag_name == "blockquote":
            blocks.append(f"> {text}")
        else:
            blocks.append(text)

    content = "\n\n".join(blocks).strip()
    if not content:
        content = "\n".join(line.strip() for line in "".join(root.itertext()).splitlines() if line.strip())
    return {"title": title, "content": content, "url": final_url}


_extract_with_bs4 = _extract_html_fallback


def _detect_remote_image_mime(raw: bytes, content_type: str) -> str | None:
    if raw.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if raw.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if raw.startswith((b"GIF87a", b"GIF89a")):
        return "image/gif"
    if len(raw) >= 12 and raw[:4] == b"RIFF" and raw[8:12] == b"WEBP":
        return "image/webp"
    if len(raw) >= 12 and raw[4:8] == b"ftyp" and raw[8:12] in (b"avif", b"avis", b"mif1"):
        return "image/avif"
    if raw.startswith((b"\x00\x00\x01\x00", b"\x00\x00\x02\x00")):
        return "image/x-icon"
    if raw.startswith(b"BM"):
        return "image/bmp"
    head = raw[:512].lstrip().lower()
    if head.startswith(b"<svg") or (head.startswith(b"<?xml") and b"<svg" in head):
        return "image/svg+xml"
    ct = (content_type or "").split(";", 1)[0].strip().lower()
    if ct.startswith("image/"):
        return ct
    return None


def _sanitize_svg_bytes(raw: bytes) -> bytes:
    try:
        text = raw.decode("utf-8", errors="replace")
    except Exception:
        return raw
    text = _SVG_SCRIPT_RE.sub("", text)
    text = _SVG_EVENT_ATTR_RE.sub("", text)
    text = _SVG_JS_HREF_RE.sub(r"\1#\2", text)
    return text.encode("utf-8")


def fetch_remote_image(url: str) -> tuple[bytes, str]:
    """SSRF 安全的远程图片代理抓取，支持防盗链 Referer 自动重试、短 TTL LRU 缓存与总耗时预算。"""
    import httpx

    cleaned_url = (url or "").strip()
    parsed = urlsplit(cleaned_url)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise ValueError("仅支持 http/https 远程图片地址")
    if is_internal_url(cleaned_url):
        raise ValueError("不允许访问内网地址或无效 URL")

    cached = _cache_get_remote_image(cleaned_url)
    if cached is not None:
        return cached

    deadline = time.monotonic() + _IMAGE_FETCH_TOTAL_BUDGET_SECONDS
    headers = dict(_DEFAULT_IMAGE_HEADERS)
    try:
        response, _ = _safe_get(
            cleaned_url,
            headers=headers,
            max_bytes=_MAX_IMAGE_BYTES,
            deadline=deadline,
        )
    except httpx.HTTPStatusError as exc:
        if exc.response is not None and exc.response.status_code in (401, 403):
            if time.monotonic() >= deadline:
                raise TimeoutError("远程图片抓取超时（超过总耗时预算）") from None
            origin_referer = f"{parsed.scheme}://{parsed.netloc}/"
            response, _ = _safe_get(
                cleaned_url,
                headers={**headers, "Referer": origin_referer},
                max_bytes=_MAX_IMAGE_BYTES,
                deadline=deadline,
            )
        else:
            raise

    raw = response.content
    if not raw:
        raise ValueError("图片内容为空")
    mime = _detect_remote_image_mime(raw, response.headers.get("content-type") or "")
    if not mime:
        raise ValueError("目标资源不是有效图片格式")
    if mime == "image/svg+xml":
        raw = _sanitize_svg_bytes(raw)
    _cache_put_remote_image(cleaned_url, raw, mime)
    return raw, mime
