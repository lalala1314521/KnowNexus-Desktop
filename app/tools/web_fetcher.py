"""逐跳校验公网 HTTP(S) 重定向的网页抓取工具。"""

from urllib.parse import urljoin

from app.tools.safety import is_internal_url


_REDIRECT_CODES = {301, 302, 303, 307, 308}
_MAX_REDIRECTS = 5
_MAX_RESPONSE_BYTES = 10 * 1024 * 1024


def _safe_get(url: str):
    """不自动跟随重定向；每次请求前校验目标，避免跳转绕过 SSRF 检查。"""
    import httpx

    current = url
    with httpx.Client(follow_redirects=False, timeout=15, trust_env=False) as client:
        for redirect_count in range(_MAX_REDIRECTS + 1):
            if is_internal_url(current):
                raise ValueError("不允许访问内网地址或无效 URL")
            target = ""
            with client.stream("GET", current) as response:
                if response.status_code in _REDIRECT_CODES:
                    location = response.headers.get("location")
                    if not location:
                        raise ValueError("网页重定向缺少目标地址")
                    target = urljoin(current, location)
                    if is_internal_url(target):
                        raise ValueError("网页重定向目标不允许访问内网地址")
                    if redirect_count == _MAX_REDIRECTS:
                        raise ValueError("网页重定向次数过多")
                else:
                    response.raise_for_status()
                    content_length = response.headers.get("content-length")
                    if content_length:
                        try:
                            if int(content_length) > _MAX_RESPONSE_BYTES:
                                raise ValueError("网页正文超过 10MB 限制")
                        except ValueError as exc:
                            if "超过" in str(exc):
                                raise
                            raise ValueError("网页响应长度无效") from exc
                    body = bytearray()
                    for chunk in response.iter_bytes():
                        body.extend(chunk)
                        if len(body) > _MAX_RESPONSE_BYTES:
                            raise ValueError("网页正文超过 10MB 限制")
                    response_copy = httpx.Response(
                        response.status_code,
                        headers=response.headers,
                        content=bytes(body),
                        request=response.request,
                    )
                    return response_copy, current
            current = target
    raise ValueError("网页重定向次数过多")


def fetch_url(url: str) -> dict:
    """抓取网页正文，返回 title, content, url。"""
    try:
        response, final_url = _safe_get(url)
    except Exception as exc:
        message = str(exc)
        if "内网地址" in message or "无效 URL" in message:
            return {"title": "", "content": "", "url": url, "error": message}
        return {"title": "", "content": "", "url": url, "error": f"无法下载网页内容：{message}"}

    try:
        import trafilatura

        markdown_text = trafilatura.extract(
            response.text,
            output_format="markdown",
            include_tables=True,
            include_formatting=True,
            url=final_url,
        )
        meta_json = trafilatura.extract(
            response.text, output_format="json", with_metadata=True, url=final_url
        )
        if markdown_text is None and meta_json is None:
            return {"title": "", "content": "", "url": final_url, "error": "无法提取网页正文"}
        import json

        data = json.loads(meta_json) if meta_json else {}
        return {
            "title": data.get("title", ""),
            "content": (markdown_text or data.get("text", "")).strip(),
            "url": final_url,
        }
    except ImportError:
        return _extract_with_bs4(response.text, final_url)
    except Exception as exc:
        return {"title": "", "content": "", "url": final_url, "error": f"无法提取网页正文：{exc}"}


def _extract_with_bs4(html: str, final_url: str) -> dict:
    from bs4 import BeautifulSoup

    soup = BeautifulSoup(html, "html.parser")
    for tag in soup(["script", "style", "nav", "footer", "header"]):
        tag.decompose()
    title = soup.title.string.strip() if soup.title and soup.title.string else ""
    content = soup.get_text(separator="\n", strip=True)
    return {"title": title, "content": content, "url": final_url}
