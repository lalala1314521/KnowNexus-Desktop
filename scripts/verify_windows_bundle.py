"""Opt-in Windows release acceptance for an isolated MSI administrative image.

Build with the acceptance identifier in docs/RELEASE_ACCEPTANCE.md. Requires
psutil and websocket-client in the test environment, never inside the bundle.
Run on an interactive desktop with Ctrl+Shift+N available.
"""
from __future__ import annotations

import argparse
from contextlib import closing, contextmanager, suppress
import ctypes
import json
import os
from pathlib import Path
import socket
import sqlite3
import subprocess
import tempfile
import time
from urllib.parse import urlsplit
from urllib.request import ProxyHandler, build_opener

import psutil
import websocket


def require(value, message):
    if not value:
        raise RuntimeError(message)
    return value


def until(check, message, seconds=30):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        value = check()
        if value:
            return value
        time.sleep(.08)
    raise TimeoutError(message)


class Page:
    """Only connect to local targets of the WebView2 process we started."""
    def __init__(self, target, port):
        url = target["webSocketDebuggerUrl"]
        parts = urlsplit(url)
        require((parts.scheme, parts.hostname, parts.port) == ("ws", "127.0.0.1", port), "Foreign target")
        self.ws = websocket.create_connection(url, timeout=12, origin=f"http://127.0.0.1:{port}")
        self.seq = 0

    def command(self, method, **params):
        self.seq += 1
        self.ws.send(json.dumps(dict(id=self.seq, method=method, params=params)))
        while True:
            response = json.loads(self.ws.recv())
            if response.get("id") == self.seq:
                require("result" in response, f"{method} failed")
                return response["result"]

    def js(self, expression):
        result = self.command("Runtime.evaluate", expression=expression, awaitPromise=True, returnByValue=True)
        require("exceptionDetails" not in result, f"WebView expression {self.seq} failed")
        return result["result"].get("value")

    def attach(self, data_dir):
        # Keep the token in the originating webview. Never log it or include it in test results.
        actual = self.js(r"""(async()=>{
          const c=await window.__TAURI__.core.invoke("get_sidecar_connection");
          if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(c.apiBaseUrl) || !c.authToken) return null;
          window.probeRequest=async (method,path,body)=>{
            const response=await fetch(c.apiBaseUrl+'/api/v1/workspace/'+path,{
              method,headers:{'Content-Type':'application/json','X-KnowNexus-Token':c.authToken},
              body:JSON.stringify(body)
            });
            const envelope=await response.json();
            if(!response.ok || !envelope.ok) throw Error("HTTP "+response.status);
            return envelope.data;
          };
          return c.dataDir;
        })()""")
        if not actual:
            return False  # WebView2 can be ready before the Sidecar handshake.
        require(Path(actual).resolve() == data_dir.resolve(), "Unexpected desktop data directory")
        return True

    def notes(self):
        return self.js("probeRequest('GET','snapshot').then(s=>s.standalone_notes.map(n=>[n.id,n.title,n.content]))")


@contextmanager
def launch(exe, root):
    data = root / "db"
    data.mkdir(exist_ok=True)
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    origin = f"http://127.0.0.1:{port}"
    env = {k: v for k, v in os.environ.items() if k.upper() in {
        "SYSTEMROOT", "WINDIR", "COMSPEC", "LOCALAPPDATA", "APPDATA", "USERPROFILE",
        "PROGRAMFILES", "PROGRAMFILES(X86)", "PROGRAMDATA", "SYSTEMDRIVE", "USERNAME",
    }}
    env.update(
        PATH=os.pathsep.join([os.path.join(env["SYSTEMROOT"], "System32"), env["SYSTEMROOT"]]),
        TEMP=str(root), TMP=str(root), KNOWNEXUS_DATA_DIR=str(data),
        KNOWNEXUS_WEBVIEW_DIR=str(root / "webview"), KNOWNEXUS_BACKUP_DIR=str(root / "backup"),
        KNOWNEXUS_LOG_DIR=str(root / "logs"), PYTHON_DOTENV_DISABLED="1",
        WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=(
            f"--remote-debugging-port={port} --remote-debugging-address=127.0.0.1 "
            f"--remote-allow-origins={origin} --disable-background-networking --disable-sync "
            "--disable-extensions --disable-component-update --disable-background-timer-throttling "
            "--proxy-server=http://127.0.0.1:9 --proxy-bypass-list=127.0.0.1;tauri.localhost"
        ),
    )
    opener = build_opener(ProxyHandler({}))
    proc = subprocess.Popen([exe], cwd=root, env=env)
    owner = psutil.Process(proc.pid)
    pages = {}

    def find(label):
        require(proc.poll() is None, "Application exited")
        with suppress(OSError, ValueError, psutil.NoSuchProcess):
            with opener.open(origin + "/json/list", timeout=1) as reply:
                targets = json.load(reply)
            require(any(f"--remote-debugging-port={port}" in child.cmdline()
                        for child in owner.children(recursive=True)), "Unexpected debugger owner")
            for target in targets:
                if urlsplit(target["url"]).hostname != "tauri.localhost":
                    continue
                page = pages.get(target["id"])
                if not page:
                    page = pages[target["id"]] = Page(target, port)
                if page.js("window.__TAURI_INTERNALS__?.metadata?.currentWindow?.label") == label:
                    return page

    def get(label):
        page = until(lambda: find(label), f"Missing window {label}")
        until(lambda: page.attach(data), f"Sidecar not ready for {label}", 45)
        return page

    main = None
    try:
        main = until(lambda: find("main"), "Missing main window")
        until(lambda: main.attach(data), "Sidecar not ready for main", 45)
        frozen = exe.parent / "sidecar" / "knownexus-sidecar.exe"
        require(any(Path(p.exe()).samefile(frozen) for p in owner.children()), "Missing bundled Sidecar")
        yield main, get, owner.pid
    finally:
        children = owner.children(recursive=True) if proc.poll() is None else []
        if main:
            with suppress(Exception):
                main.js("window.__TAURI__.core.invoke('quit_app')")
        for page in pages.values():
            with suppress(Exception):
                page.ws.close()
        try:
            code = proc.wait(timeout=15 if main else 2)
        except subprocess.TimeoutExpired:
            proc.terminate()
            proc.wait(timeout=8)
            raise
        psutil.wait_procs(children, timeout=5)
        require(code == 0, f"Unexpected desktop exit {code}")


def capture_window(pid):
    # document.hidden reports document visibility, not the native window's WS_VISIBLE.
    user = ctypes.windll.user32
    found = []

    @ctypes.WINFUNCTYPE(ctypes.c_bool, ctypes.c_void_p, ctypes.c_void_p)
    def visit(hwnd, _):
        owner = ctypes.c_ulong()
        user.GetWindowThreadProcessId(ctypes.c_void_p(hwnd), ctypes.byref(owner))
        if owner.value == pid:
            title = ctypes.create_unicode_buffer(256)
            user.GetWindowTextW(ctypes.c_void_p(hwnd), title, len(title))
            if "快速捕笔记" in title.value:
                found.append(ctypes.c_void_p(hwnd))
        return True

    user.EnumWindows(visit, 0)
    return found[0] if len(found) == 1 else None


def hotkey(main):
    status = main.js("window.__TAURI__.core.invoke('get_shortcut_statuses')")
    require(any(row["registered"] and row["accelerator"] == "CmdOrCtrl+Shift+N"
                for row in status), "Ctrl+Shift+N is not registered by the test instance")
    user = ctypes.windll.user32
    keys = (0x11, 0x10, 0x4E)
    require(not any(user.GetAsyncKeyState(k) & 0x8000 for k in (*keys, 0x12, 0x5B, 0x5C)),
            "Release keyboard modifiers before running this test")
    try:
        for key in keys:
            user.keybd_event(key, 0, 0, 0)
    finally:
        for key in reversed(keys):
            user.keybd_event(key, 0, 2, 0)


def race(pages, operation):
    # Schedule inside each renderer, so neither waits for the other's HTTP response.
    start = int(time.time() * 1000) + 350
    for page, body in zip(pages, operation, strict=True):
        page.js("""window.writeResult=new Promise((resolve,reject)=>setTimeout(async()=>{
          const start=Date.now();
          try {const note=await probeRequest(...%s); resolve([start, Date.now(),note.id])}
          catch (e) {reject(e)}
        }, %d-Date.now()));true""" % (json.dumps(body), start))
    return [page.js("window.writeResult") for page in pages]


def concurrent_editors(quick, notes, original_id):
    """Drive production React handlers. No transport stubs or injected API writes."""
    until(lambda: notes.js("!!document.querySelector('.ns-note-card')"), "Notes list did not mount")
    notes.js("document.querySelector('.ns-note-card').click()")
    until(lambda: notes.js("""!!document.querySelector('input[aria-label="笔记标题"]')"""),
          "Could not select the captured note")
    quick.js("document.querySelector('textarea').focus()")
    quick.command("Input.insertText", text="并发捕获正文")
    start = int(time.time() * 1000) + 400
    notes.js("""setTimeout(()=>{
      const title=document.querySelector('input[aria-label="笔记标题"]');
      title.focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(title,'独立笔记窗口');
      title.dispatchEvent(new Event('input',{bubbles:true}));
      title.blur();
    }, %d-Date.now());true""" % start)
    quick.js("""setTimeout(()=>{
      const input=document.querySelector('textarea');
      for(let i=0;i<2;i++) input.dispatchEvent(new KeyboardEvent('keydown',{
        key:'Enter',code:'Enter',ctrlKey:true,shiftKey:true,bubbles:true,cancelable:true
      }));
    }, %d-Date.now());true""" % start)

    def committed():
        rows = notes.notes()
        require(len(rows) <= 2, "Duplicate quick capture")
        if len(rows) != 2:
            return False
        by_id = {key: (title, body) for key, title, body in rows}
        return (by_id.get(original_id) == ("独立笔记窗口", "验收 · 快捷捕获")
                and any(body == "并发捕获正文" for _, body in by_id.values()))

    until(committed, "Concurrent editor writes did not persist")
    until(lambda: notes.js("document.querySelectorAll('.ns-note-card').length===2"),
          "Detached notes list did not receive the cross-window update")
    print("Concurrent editor blur + double capture and notes list refresh passed", flush=True)


def conflicting_titles(main, notes, peer, shared):
    """Both real editors start from the same title and submit different drafts."""
    require(peer not in (main, notes), "Expected two independent note editors")
    for page in (notes, peer):
        until(lambda: page.js("""(() => {
          const card = [...document.querySelectorAll('.ns-note-card')]
            .find(n => n.innerText.includes('独立笔记窗口'));
          if (!card) return false;
          card.click();
          return true;
        })()"""), "Shared card missing")
        until(lambda: page.js("""document.querySelector('input[aria-label="笔记标题"]')?.value
                                  ==='独立笔记窗口'"""), "Missing shared baseline")
    start = int(time.time() * 1000) + 500
    for page, value in ((notes, "甲窗修订"), (peer, "乙窗修订")):
        page.js("""setTimeout(() => {
          const title = document.querySelector('input[aria-label="笔记标题"]');
          title.focus();
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(title,%s);
          title.dispatchEvent(new Event('input', {bubbles:true}));
        }, %d-Date.now());true""" % (json.dumps(value), start))

    def both_saved():
        rows = main.notes()
        require(len(rows) <= 3, "Unexpected duplicate copies")
        titles = [title for _, title, content in rows if content == "验收 · 快捷捕获"]
        return (len(titles) == 2 and sum(t.endswith("（冲突副本）") for t in titles) == 1
                and {t.removesuffix("（冲突副本）") for t in titles} == {"甲窗修订", "乙窗修订"}
                and any(key == shared and title in ("甲窗修订", "乙窗修订") for key, title, _ in rows))

    until(both_saved, "Simultaneous title edits lost a draft or lacked a conflict copy")
    print("Two editor windows retained both titles and one conflict copy", flush=True)


def exercise(exe, root):
    with launch(exe, root) as (main, get, pid):
        require(not main.notes(), "Expected empty acceptance workspace")
        print("Bundled Sidecar ready", flush=True)
        hotkey(main)
        quick = get("quick-capture")
        require(quick != main, "Capture must have a distinct webview")
        until(lambda: quick.js("!!document.querySelector('textarea')"), "Missing capture textarea")
        hwnd = until(lambda: capture_window(pid), "Missing native quick capture window", 6)
        visible = lambda: ctypes.windll.user32.IsWindowVisible(hwnd)
        require(visible(), "Capture window not visible")
        quick.js("document.querySelector('textarea').focus()")
        quick.command("Input.insertText", text="验收 · 快捷捕获")
        for kind in ("keyDown", "keyUp"):
            quick.command("Input.dispatchKeyEvent", type=kind, key="Enter", code="Enter",
                          windowsVirtualKeyCode=13, modifiers=2)
        captured = until(main.notes, "Capture did not save")
        require(len(captured) == 1 and captured[0][2] == "验收 · 快捷捕获", "Unexpected capture content")
        until(lambda: not visible(), "Capture did not hide", 7)
        hotkey(main)
        until(lambda: visible() and quick.js("document.querySelector('textarea')?.value===''"),
              "Reopening did not clear the saved draft")
        print("Hotkey, capture, hide and reopen passed", flush=True)

        # Exercise additional detached workspace as well as the global capture window.
        label = main.js("window.__TAURI__.core.invoke('open_workspace_window',"
                        "{route:'/notes',title:'验收笔记',label:'acceptance-notes'})")
        notes = get(label)
        require(notes not in (main, quick), "Expected a detached notes window")
        require(quick.notes() == notes.notes() == main.notes(), "Windows disagree on saved capture")
        shared = captured[0][0]
        concurrent_editors(quick, notes, shared)
        peer = get(main.js("window.__TAURI__.core.invoke('open_workspace_window',"
                           "{route:'/notes',title:'验收笔记副窗',label:'acceptance-peer'})"))
        conflicting_titles(main, notes, peer, shared)
        expected = main.notes()
        original = next(row for row in expected if row[0] == shared)
        overlaps = 0
        for i in range(8):
            pages = (main, notes if i % 2 else quick)
            batch = ["main-" + str(i), "secondary-" + str(i)]
            results = race(pages, [("POST", "notes", dict(title=k, content=k)) for k in batch])
            overlaps += max(row[0] for row in results) <= min(row[1] for row in results)
            expected.extend([[row[2], k, k] for row, k in zip(results, batch, strict=True)])
        require(overlaps > 0, "No concurrent request intervals observed")
        results = race((main, notes), [("PATCH", "notes/" + shared, patch) for patch in
                                        ({"title": "主窗口改标题"}, {"content": "副窗口改正文"})])
        require(all(row[2] == shared for row in results), "PATCH returned another note")
        original[1:] = ["主窗口改标题", "副窗口改正文"]
        for page in (main, notes, quick, peer):
            require(sorted(page.notes()) == sorted(expected), "Lost or duplicated writes")
        print(f"Concurrent creates: {overlaps}/8 overlapping HTTP pairs, same-note PATCH passed", flush=True)

    with launch(exe, root) as (main, _, _):
        require(sorted(main.notes()) == sorted(expected), "Restart lost writes")
    db = root / "db" / "learning_agent.db"
    with closing(sqlite3.connect(db.as_uri() + "?mode=ro", uri=True)) as conn:
        require(conn.execute("PRAGMA integrity_check").fetchall() == [("ok",)], "SQLite integrity failure")
        require(not conn.execute("PRAGMA foreign_key_check").fetchall(), "Broken foreign keys")
        rows = conn.execute("SELECT id,title,content FROM standalone_notes ORDER BY id").fetchall()
        require([list(row) for row in rows] == sorted(expected), "Unexpected SQLite rows")
    print("Restart + read-only SQLite check passed", len(expected))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("executable", type=Path)
    args = parser.parse_args()
    exe = args.executable.resolve(strict=True)
    require(os.name == "nt" and exe.name == "knownexus-desktop.exe", "Expected a Windows release build")
    require(exe.is_relative_to(Path(tempfile.gettempdir()).resolve()), "Use a temporary installation")
    require(b"com.knownexus.acceptance." in exe.read_bytes(), "Refusing a production app identifier")
    with tempfile.TemporaryDirectory(prefix="kn-acceptance-", ignore_cleanup_errors=True) as scratch:
        exercise(exe, Path(scratch))
