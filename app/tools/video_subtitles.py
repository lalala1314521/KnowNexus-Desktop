"""Video subtitle ingestion: direct subtitle files and transcript API."""

from urllib.parse import urlparse

from app.tools.doc_parser import clean_subtitle_text
from app.tools.web_fetcher import _safe_get


def fetch_video_subtitles(url: str) -> dict:
    parsed = urlparse(url)
    if parsed.path.lower().endswith((".srt", ".vtt")):
        try:
            # Use the same public-target, per-hop and bounded streaming policy
            # as webpage ingestion. Never automatically follow a subtitle URL
            # into a local/private network.
            response, final_url = _safe_get(url)
            content = clean_subtitle_text(response.text)
            if not content:
                return {"title": "", "content": "", "url": url, "error": "字幕文件中没有可读取的字幕正文"}
            return {
                "title": parsed.path.rsplit("/", 1)[-1] or "字幕文件",
                "content": content,
                "url": final_url,
            }
        except Exception as exc:
            return {"title": "", "content": "", "url": url, "error": str(exc)}
    hostname = (parsed.hostname or "").lower()
    youtube_hosts = {"youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "www.youtu.be"}
    if hostname in youtube_hosts:
        try:
            from youtube_transcript_api import YouTubeTranscriptApi
            video_id = _extract_youtube_id(url)
            if not video_id:
                return {"title": "", "content": "", "url": url, "error": "无法从 YouTube 链接中识别视频"}
            transcript = YouTubeTranscriptApi().fetch(
                video_id,
                languages=["zh-Hans", "zh", "en"],
            )
            lines = []
            for item in transcript:
                text = item.get("text", "") if isinstance(item, dict) else getattr(item, "text", "")
                if text:
                    lines.append(str(text))
            content = clean_subtitle_text("\n".join(lines))
            if not content:
                return {"title": "", "content": "", "url": url, "error": "该视频没有可用字幕"}
            return {"title": video_id, "content": content, "url": url}
        except ImportError:
            return {
                "title": "",
                "content": "",
                "url": url,
                "error": "需要安装 youtube-transcript-api",
            }
        except Exception as exc:
            return {"title": "", "content": "", "url": url, "error": str(exc)}
    return {
        "title": "",
        "content": "",
        "url": url,
        "error": "暂支持直接字幕文件或 YouTube 链接，B 站请先导出字幕文件",
    }


def _extract_youtube_id(url: str) -> str:
    from urllib.parse import parse_qs, urlparse
    parsed = urlparse(url)
    hostname = (parsed.hostname or "").lower()
    if hostname in {"youtu.be", "www.youtu.be"}:
        return parsed.path.lstrip("/").split("/")[0]
    video_id = parse_qs(parsed.query).get("v", [""])[0]
    if video_id:
        return video_id
    path_parts = [part for part in parsed.path.split("/") if part]
    if len(path_parts) >= 2 and path_parts[0] in {"shorts", "embed", "live"}:
        return path_parts[1]
    return ""
