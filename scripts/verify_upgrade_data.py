"""Check preserved synthetic workspace state against the installed Windows Sidecar."""
from contextlib import closing
import json
import os
from pathlib import Path
import secrets
import sqlite3
import subprocess
import sys
import tempfile
import time
from urllib.error import HTTPError
from urllib.request import ProxyHandler, Request, build_opener


def require(ok, message):
    if not ok:
        raise RuntimeError(message)


def run(exe, folder, mode):
    root = Path(tempfile.gettempdir()).resolve()
    wine = os.name == "posix" and os.getenv("WINEPREFIX") == "/work/prefix"
    require(mode in ("seed", "check") and (wine or os.name == "nt"), "Expected Windows or isolated Wine")
    if wine:
        root = Path("/work/prefix/drive_c")
        require(folder == root / "users/nobody/AppData", "Expected sandbox profile")
    require(exe.name == "knownexus-sidecar.exe" and exe.is_relative_to(root), "Test bundle required")
    require(folder.is_relative_to(root) and folder != root, "Test profile required")
    data = folder / "Roaming" / "com.knownexus.desktop"
    backup = folder / "Local" / "com.knownexus.desktop" / "backups"
    snapshot = folder / "expected.json"
    db = data / "learning_agent.db"
    if mode == "seed":
        folder.mkdir(exist_ok=wine)
        require(not db.exists() and not snapshot.exists(), "Refusing an existing profile")
        data.mkdir(parents=True, exist_ok=True)
        backup.mkdir(parents=True, exist_ok=True)
        (backup / "sentinel.bin").write_bytes(secrets.token_bytes(2048))
        (data / "preferences.json").write_text('{"theme":"dark"}', encoding="utf8")
    else:
        require(snapshot.is_file() and db.is_file(), "Missing pre-upgrade state")
    token = secrets.token_hex(32)
    env = {k: v for k, v in os.environ.items() if k.upper() in (
        "SYSTEMROOT", "WINDIR", "COMSPEC", "USERPROFILE", "SYSTEMDRIVE", "USERNAME", "PATH",
    )}
    env.update(TEMP=str(folder), TMP=str(folder), APPDATA=str(folder / "Roaming"),
               LOCALAPPDATA=str(folder / "Local"), KNOWNEXUS_DATA_DIR=str(data),
               KNOWNEXUS_LOG_DIR=str(folder / "logs"), KNOWNEXUS_BACKUP_DIR=str(backup),
               KNOWNEXUS_PARENT_PID=str(os.getpid()), KNOWNEXUS_SIDECAR_TOKEN=token,
               PYTHON_DOTENV_DISABLED="1", PYTHONUTF8="1")
    client = build_opener(ProxyHandler({}))
    if wine:
        env = {**os.environ, **env, "PYTHON_CPU_COUNT": "2"}
        env.pop("KNOWNEXUS_PARENT_PID")
        for key in ("KNOWNEXUS_DATA_DIR", "KNOWNEXUS_BACKUP_DIR", "KNOWNEXUS_LOG_DIR"):
            env[key] = "C:\\" + str(Path(env[key]).relative_to(root)).replace("/", "\\")
        for key in ("TEMP", "TMP", "LOCALAPPDATA", "APPDATA", "DATABASE_PATH"):
            env.pop(key, None)
    with (folder / "out.log").open("wb") as log, (folder / "err.log").open("wb") as err:
        proc = subprocess.Popen(["wine", exe] if wine else [exe], cwd=data,
                                stdin=subprocess.PIPE, stdout=log, stderr=err, env=env)
        try:
            deadline = time.monotonic() + 60
            port = None
            while not port and proc.poll() is None and time.monotonic() < deadline:
                for line in (folder / "out.log").read_bytes().splitlines():
                    if line.startswith(b'{"event":"ready"') and line.endswith(b"}"):
                        port = int(json.loads(line)["port"])
                time.sleep(.1)
            require(port, "Sidecar failed to start")

            def api(path, method="GET", **body):
                req = Request(f"http://127.0.0.1:{port}/api/v1/{path}", method=method,
                              data=json.dumps(body).encode() if method != "GET" else None,
                              headers={"X-KnowNexus-Token": token, "Content-Type": "application/json"})
                try:
                    with client.open(req, timeout=15) as response:
                        out = json.load(response)
                except HTTPError as exc:
                    raise RuntimeError(f"{path}: {exc.code} {exc.read()[:250]!r}") from exc
                require(out["ok"], path)
                return out["data"]

            def write(route, **payload):
                return api("workspace/" + route, "POST", **payload)

            if mode == "seed":
                require(not api("workspace/snapshot")["standalone_notes"], "Expected an empty test database")
                inbox = data / "inbox"
                inbox.mkdir(exist_ok=True)
                (inbox / "ship.txt").write_text("升级验收原文。\n第二段保留中文与符号 Ω。", encoding="utf8")
                src = api("sources/import-staged", "POST", staged_id="ship.txt", original_name="验收.txt")
                require(src["parse_status"] == "ready", "Source import failed")
                ref = [src["source_id"], src["version_id"]]
                (folder / "source.json").write_text(json.dumps(ref), encoding="utf8")
                api(f"sources/{ref[0]}/annotations", "POST", source_version_id=ref[1],
                    quote="升级验收原文", note="保留批注", char_start=0, char_end=6)
                write("spaces", id="ship-space", name="升级验收")
                for i in range(3):
                    write("notes", id=f"note-ship-{i}", title=f"验收 {i}", content="正文 📝\n" + "保留 " * 600,
                          pinned=i == 0, tags=["升级", "验收"], color="emerald", space_id="ship-space")
                write("note-links", from_type="note", from_id="note-ship-0", to_type="note",
                      to_id="note-ship-1", relation_label="supports")
                api("workspace/notes/note-ship-2", "DELETE")
                api("workspace/layouts/acceptance", "PUT", payload={"scale": 1.25})
                api("workspace/ask-sessions/test", "PUT", title="会话", messages=[{"role": "user", "content": "保留"}])
            sid, vid = json.loads((folder / "source.json").read_text(encoding="utf8"))
            version = api(f"sources/{sid}/versions/{vid}/content")["version"]
            require("升级验收原文" in version["parsed_content"], "Missing source version")
            state = api("workspace/snapshot")
            state["source"] = {k: version[k] for k in ("id", "content_hash", "parsed_content", "object_key")}
            state["annotations"] = api(f"sources/{sid}/annotations")
            if mode == "seed":
                snapshot.write_text(json.dumps(state, ensure_ascii=False), encoding="utf8")
            else:
                old = json.loads(snapshot.read_text(encoding="utf8"))
                require(all(state[k] == v for k, v in old.items()),
                        f"Snapshot differences: {[k for k, v in old.items() if state.get(k) != v]}")
            print(mode, {k: len(v) for k, v in state.items() if v})
            api("system/shutdown", "POST")
        finally:
            proc.stdin.close()
            try:
                proc.wait(timeout=20)
            except subprocess.TimeoutExpired:
                proc.terminate()
                proc.wait(timeout=10)
                raise
    require(proc.returncode == 0, "Unclean shutdown")
    with closing(sqlite3.connect(db.as_uri() + "?mode=ro", uri=True)) as conn:
        require(conn.execute("PRAGMA integrity_check").fetchall() == [("ok",)], "Integrity error")
        require(not conn.execute("PRAGMA foreign_key_check").fetchall(), "Foreign key error")
        rows = conn.execute("SELECT id, title, content, color, tags_json, pinned, source_id, created_at, "
                            "updated_at, deleted_at FROM standalone_notes ORDER BY id").fetchall()
        require(len(rows) == 3 and rows[-1][-1], "Missing deleted note")
        records = folder / "notes.json"
        if mode == "seed":
            records.write_text(json.dumps(rows), encoding="utf8")
        else:
            require(json.dumps(rows) == records.read_text(encoding="utf8"), "Note rows changed")
    print("SQLite OK, including trash")


if __name__ == "__main__":
    run(Path(sys.argv[1]).resolve(strict=True), Path(sys.argv[2]).resolve(), sys.argv[3])
