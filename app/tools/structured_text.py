"""Keep source units and provenance separate from display text. No notebook execution."""
from __future__ import annotations

import base64
import binascii
import re


def looks_like_sphinx(text: str) -> bool:
    """Some exported Sphinx manuals use .txt. Require strong structural signals."""
    return bool(
        re.search(r"(?m)^\s*\.\. (?:note|warning|versionadded|versionchanged|code-block)::", text)
        or re.search(r"(?m)^[+|](?:={3,}[+|]){2,}\s*$", text)
        or re.search(r"(?m)^>>> |^[ \t]+>>> ", text) and '""' in text
        or len(re.findall(r"(?m)^\S[^\r\n]*\r?\n(?:={4,}|\*{4,}|~{4,}|-{4,})[ \t]*\r?$", text)) >= 2
    )


def fenced(text: str, language: str):
    marker = chr(96)
    fence = marker * max(3, 1 + max((len(m[0]) for m in re.finditer(r"\x60+", text)), default=0))
    lang = re.sub(r"[^a-zA-Z0-9_+.-]", "", language)[:42]
    return f"{fence}{lang}\n{text.rstrip(chr(10))}\n{fence}"


class Parts:
    def __init__(self, sep):
        self.sep = sep
        self.parts, self.spans = [], []
        self.offset = 0

    def add(self, text, **meta):
        if not text.strip():
            return
        if self.parts:
            self.offset += len(self.sep)
        self.parts.append(text)
        self.spans.append(dict(meta, start=self.offset, end=self.offset+len(text)))
        self.offset += len(text)

    def build(self, name):
        return self.sep.join(self.parts), {name: self.spans}


_CUE = re.compile(r"(?m)^[ \t]*((?:\d+:)?\d{2}:\d{2}[.,]\d{3})\s*-->\s*"
                  r"((?:\d+:)?\d{2}:\d{2}[.,]\d{3})[^\n]*$")


def _millis(timecode):
    hh, mm, ss, ms = ("0:" + timecode.replace(",", ":").replace(".", ":")).split(":")[-4:]
    return ((int(hh)*60 + int(mm))*60 + int(ss))*1000 + int(ms)


def subtitles(raw):
    text = raw.replace("\r\n", "\n").replace("\r", "\n")
    cues = list(_CUE.finditer(text))
    out = Parts("\n")
    for i, cue in enumerate(cues):
        stop = cues[i+1].start() if i+1 < len(cues) else len(text)
        block = text[cue.end():stop].lstrip("\n")
        lines = re.split(r"\n[ \t]*\n", block, maxsplit=1)[0].strip().splitlines()
        if len(lines)>1 and i+1 < len(cues) and lines[-1].isdigit() and "\n\n" not in block:
            lines.pop()
        for line in lines:
            speaker = re.search(r"<v(?:\.[^\s>]+)?\s+([^>]+)>", line)
            out.add(re.sub(r"<[^>]+>", "", line).strip(), start_ms=_millis(cue[1]), end_ms=_millis(cue[2]),
                    speaker=speaker[1] if speaker else None)
    if not cues:
        for line in text.splitlines():
            if not line.startswith(("WEBVTT", "Kind:", "Language:", "NOTE")):
                out.add(re.sub(r"<[^>]+>", "", line).strip())
    return out.build("cues")


def _string(data):
    if isinstance(data, list):
        return "".join(v for v in data if isinstance(v, str))
    return data if isinstance(data, str) else ""


def notebook(raw, lang):
    out = Parts("\n\n")
    for i, cell in enumerate(raw.get("cells", [])):
        kind = cell.get("cell_type", "markdown")
        meta = dict(cell_index=i, cell_id=cell.get("id"), kind=kind)
        source = _string(cell.get("source")).replace("\r\n", "\n")
        if source.strip():
            out.add(fenced(source, lang) if kind == "code" else source.strip(), **meta)
        if kind != "code":
            continue
        for n, output in enumerate(cell.get("outputs", [])):
            data = output.get("data") or {}
            text = _string(output.get("text") if output.get("output_type") == "stream" else data.get("text/plain"))
            if text.strip():
                out.add(fenced(text, "text"), **meta, output_index=n, mime="text/plain")
            png = _string(data.get("image/png"))
            if png and len(png) <= 21_000_000:
                try:
                    payload = base64.b64decode("".join(png.split()), validate=True)
                except (ValueError, binascii.Error):
                    continue
                if payload.startswith(b"\x89PNG\r\n\x1a\n"):
                    # Index the resource in the retained original. No base64 in model prompts.
                    out.add(f"〔第 {i+1} 个单元的图像输出 {n+1}〕", **meta, output_index=n, mime="image/png")
    return out.build("cells")
