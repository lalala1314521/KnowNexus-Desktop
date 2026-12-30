"""Keep provider tool addresses out of rendered answers, including partial SSE chunks."""
import re

_LABELS = {"source_id": "资料", "source_version_id": "资料版本", "space_id": "专题", "turn_id": "任务",
           "graph_id": "白板", "note_id": "笔记", "card_id": "卡片", "receipt_id": "操作记录",
           "annotation_id": "批注", "concept_id": "概念", "link_id": "关系",
           "from_concept_id": "概念", "to_concept_id": "概念", "other_concept_id": "概念"}
_GENERATED = re.compile(r"(note_|spc_|ag_|pnote-|source-board:)[0-9a-f]{12,32}\Z")
_PREFIX = {"note_": "笔记", "spc_": "专题", "ag_": "操作记录", "pnote-": "卡片", "source-board:": "白板"}
_TOKEN = re.compile(r"(?:(?:source-board|gr):)?[a-zA-Z0-9_-]+")
_TAIL = re.compile(r"[a-zA-Z0-9_:-]{1,160}\Z")


class PublicText:
    def __init__(self, send):
        self.send = send
        self.names = {}
        self.counts = {}
        self.tail = ""

    def register(self, data):
        if isinstance(data, list):
            for item in data:
                self.register(item)
        elif isinstance(data, dict):
            for key, value in data.items():
                if key in _LABELS and isinstance(value, str) and len(value) >= 8:
                    self.label(value, _LABELS[key])
                elif key == "card_id" and isinstance(value, str) and re.fullmatch(r"[A-Za-z]+\d+", value):
                    self.label(value, _LABELS[key])
                elif key == "source_version_ids" and isinstance(value, list):
                    for version in value:
                        self.register({"source_version_id": version})
                elif isinstance(value, (list, dict)):
                    self.register(value)

    def label(self, key, category):
        if key not in self.names:
            number = self.counts.get(category, 0) + 1
            self.counts[category] = number
            self.names[key] = f"{category} {number}"
        return self.names[key]

    def replace(self, match):
        token = match[0]
        if token in self.names:
            return self.names[token]
        if token.startswith("source-board:") and token.removeprefix("source-board:") in self.names:
            return self.label(token, "白板")
        generated = _GENERATED.fullmatch(token)
        return self.label(token, _PREFIX[generated[1]]) if generated else token

    def clean(self, text):
        return _TOKEN.sub(self.replace, text)

    def feed(self, text):
        text = self.tail + text
        last = _TAIL.search(text, max(0, len(text) - 160))
        self.tail = last[0] if last else ""
        if last:
            text = text[:last.start()]
        if text:
            self.send(self.clean(text))

    def finish(self):
        if self.tail:
            self.send(self.clean(self.tail))
            self.tail = ""
