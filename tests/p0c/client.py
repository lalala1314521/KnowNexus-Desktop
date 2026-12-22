"""Explicitly isolated adapters for the P0-C replay, not application providers."""
import hashlib
import json
import threading
import time
from pathlib import Path

import httpx
from langchain_core.messages import AIMessage, HumanMessage

WINDOW = 16384
OUTPUT = 2048
FLASH = "deepseek-flash"


def sha(text):
    return hashlib.sha256(text.encode("utf8")).hexdigest()


def json_reply(raw):
    raw = raw.strip()
    if raw.startswith(("```json\n", "```\n")) and raw.endswith("```"):
        raw = raw.partition("\n")[2][:-3]
    obj = json.loads(raw)
    if not isinstance(obj, dict):
        raise ValueError("expected one JSON object")
    return obj


class LimitReached(BaseException):
    """Business retry handlers may not bypass the test spending limit."""


class Ledger:
    """One writer. Reserve before dispatch, including requests with unknown outcomes."""
    def __init__(self, path: Path, max_yuan: float):
        self.path = path
        self.balance = int(max_yuan * 1_000_000)
        self.lock = threading.Lock()
        if path.exists():
            for line in path.read_text("utf8").splitlines():
                self.balance -= json.loads(line)["micro_yuan"]

    def add(self, amount, event):
        with self.lock:
            if amount > self.balance:
                raise LimitReached("Flash spend limit reached")
            with self.path.open("a", encoding="utf8") as file:
                print(json.dumps({"micro_yuan": amount, "event": event}), file=file, flush=True)
            self.balance -= amount


class Client:
    def __init__(self, *, port=None, key=None, ledger=None):
        if port is not None:
            if key or ledger or not 1 <= port <= 65535:
                raise ValueError("loopback only")
            self.http = httpx.Client(base_url=f"http://127.0.0.1:{port}/v1/", trust_env=False, timeout=300)
            self.model_name = self.http.get("models").raise_for_status().json()["data"][0]["id"]
        else:
            if not key or not ledger:
                raise ValueError("explicit credential and ledger required")
            self.http = httpx.Client(
                base_url="https://api.deepseek.com/", trust_env=False, follow_redirects=False,
                timeout=240, headers={"Authorization": f"Bearer {key}"},
            )
            self.model_name = FLASH
        self.ledger = ledger
        self.calls = []
        self.max_tokens = OUTPUT
        self.context_window = WINDOW
        self.phase = "production"
        self.lock = threading.Lock()

    def invoke(self, messages):
        with self.lock:
            chat = [{"role": {"human": "user", "system": "system", "ai": "assistant"}[m.type],
                     "content": m.content} for m in messages]
            raw = json.dumps(chat, ensure_ascii=False)
            body = {"messages": chat, "model": self.model_name, "temperature": 0, "max_tokens": self.max_tokens}
            if self.ledger:
                # Published peak rates, assuming every token misses the cache.
                reserve = 2 * (len(raw.encode("utf8")) + 1024) + 8 * self.max_tokens
                body["thinking"] = {"type": "disabled"}
                self.ledger.add(reserve, "reserve")
            else:
                body.update(cache_prompt=False, seed=42)
            start = time.perf_counter()
            attempt = dict(phase=self.phase, digest=sha(raw), cap=self.max_tokens)
            self.calls.append(attempt)
            try:
                response = self.http.post("chat/completions", json=body)
                attempt["http"] = response.status_code
                if response.status_code in {401, 402, 403}:
                    raise LimitReached(f"provider stopped: HTTP {response.status_code}")
                response.raise_for_status()
                data = response.json()
                usage = data["usage"]
                prompt, output = usage["prompt_tokens"], usage["completion_tokens"]
                if self.ledger:
                    self.ledger.add(2 * prompt + 8 * output - reserve, "settle")
                choice = data["choices"][0]
                reply = choice["message"]["content"] or ""
                stop = choice["finish_reason"]
                attempt.update(prompt=prompt, completion=output, reply=reply, stop=stop, model=data["model"],
                               cached=usage.get("prompt_cache_hit_tokens", (usage.get("prompt_tokens_details") or {}).get("cached_tokens")))
                return AIMessage(content=reply, response_metadata={"finish_reason": stop, "token_usage": usage})
            finally:
                attempt["seconds"] = round(time.perf_counter() - start, 4)

    def object(self, prompt, phase, cap=OUTPUT):
        self.phase = phase
        self.max_tokens = cap
        try:
            response = self.invoke([HumanMessage(content=prompt)])
            if response.response_metadata["finish_reason"] != "stop":
                raise ValueError("unfinished response")
            return json_reply(response.content)
        finally:
            self.max_tokens = OUTPUT
            self.phase = "production"
