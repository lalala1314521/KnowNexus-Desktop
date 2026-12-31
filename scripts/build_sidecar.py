"""Build and optionally smoke-test the standalone PyInstaller Sidecar for KnowNexus Desktop.

Outputs a PyInstaller ``--onedir`` bundle into ``src-tauri/sidecar/`` so Tauri v2
can bundle ``sidecar/knownexus-sidecar(.exe)`` and ``sidecar/_internal/`` directly
into the Windows/macOS/Linux installers without requiring a local Python install.

Usage:
    uv run --with pyinstaller python scripts/build_sidecar.py --smoke-test
"""

from __future__ import annotations

import argparse
import importlib.util
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
ENTRY_SCRIPT = REPO_ROOT / "app" / "web" / "sidecar.py"
OUTPUT_DIR = REPO_ROOT / "src-tauri" / "sidecar"
BUILD_ROOT = REPO_ROOT / "build" / "pyinstaller-sidecar"
BINARY_NAME = "knownexus-sidecar.exe" if os.name == "nt" else "knownexus-sidecar"

HIDDEN_IMPORTS = [
    # Uvicorn dynamic imports
    "uvicorn.logging",
    "uvicorn.loops",
    "uvicorn.loops.auto",
    "uvicorn.protocols",
    "uvicorn.protocols.http",
    "uvicorn.protocols.http.auto",
    "uvicorn.protocols.http.h11_impl",
    "uvicorn.protocols.websockets",
    "uvicorn.protocols.websockets.auto",
    "uvicorn.lifespan",
    "uvicorn.lifespan.on",
    "uvicorn.lifespan.off",
    # FastAPI / HTTP / parsing / crypto / LLM stack
    "multipart",
    "python_multipart",
    "anyio._backends._asyncio",
    "httpx",
    "httpcore",
    "h11",
    "cryptography",
    "cryptography.fernet",
    "docx",
    "pypdfium2",
    "pypdfium2_raw",
    "trafilatura",
    "lxml",
    "lxml.etree",
    "lxml.html",
    "dotenv",
    "langgraph",
    "langgraph.checkpoint.sqlite",
    "langchain_core",
    "langchain_openai",
    "langchain_deepseek",
    "tavily",
    "tiktoken_ext.openai_public",
    "tiktoken_ext",
    "sqlite3",
]

COLLECT_DATA_PACKAGES = [
    "certifi",
    "docx",
    "trafilatura",
    "tiktoken_ext",
    "langgraph",
    "langchain_core",
]

COLLECT_SUBMODULES_PACKAGES = [
    "app",
]

EXCLUDE_MODULES = [
    "tkinter",
    "_tkinter",
    "matplotlib",
    "pytest",
    "IPython",
    "jupyter",
    "notebook",
    "torch",
    "torchvision",
    "torchaudio",
    "scipy",
    "pandas",
    "cv2",
]


def _module_available(name: str) -> bool:
    try:
        return importlib.util.find_spec(name) is not None
    except (ImportError, ModuleNotFoundError, ValueError):
        return False


def _clean_output_dir() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    for item in OUTPUT_DIR.iterdir():
        if item.name == ".gitkeep":
            continue
        if item.is_dir():
            shutil.rmtree(item)
        else:
            item.unlink()


def build_sidecar() -> Path:
    if not ENTRY_SCRIPT.is_file():
        raise FileNotFoundError(f"Sidecar entrypoint not found: {ENTRY_SCRIPT}")

    if BUILD_ROOT.exists():
        shutil.rmtree(BUILD_ROOT)
    dist_dir = BUILD_ROOT / "dist"
    work_dir = BUILD_ROOT / "work"
    spec_dir = BUILD_ROOT / "spec"
    BUILD_ROOT.mkdir(parents=True, exist_ok=True)

    cmd = [
        sys.executable,
        "-m",
        "PyInstaller",
        "--noconfirm",
        "--clean",
        "--onedir",
        "--console",
        "--name",
        "knownexus-sidecar",
        "--paths",
        str(REPO_ROOT),
        "--distpath",
        str(dist_dir),
        "--workpath",
        str(work_dir),
        "--specpath",
        str(spec_dir),
    ]

    for pkg in COLLECT_SUBMODULES_PACKAGES:
        cmd.extend(["--collect-submodules", pkg])

    for pkg in COLLECT_DATA_PACKAGES:
        if _module_available(pkg):
            cmd.extend(["--collect-data", pkg])

    for mod in HIDDEN_IMPORTS:
        if _module_available(mod):
            cmd.extend(["--hidden-import", mod])

    for mod in EXCLUDE_MODULES:
        cmd.extend(["--exclude-module", mod])

    cmd.append(str(ENTRY_SCRIPT))

    print(f"[build_sidecar] Running PyInstaller for {ENTRY_SCRIPT} ...")
    subprocess.run(cmd, cwd=str(REPO_ROOT), check=True)

    built_bundle = dist_dir / "knownexus-sidecar"
    built_exe = built_bundle / BINARY_NAME
    if not built_exe.is_file():
        raise RuntimeError(f"Expected PyInstaller binary not found: {built_exe}")

    _clean_output_dir()
    for item in built_bundle.iterdir():
        target = OUTPUT_DIR / item.name
        if item.is_dir():
            shutil.copytree(item, target)
        else:
            shutil.copy2(item, target)

    gitkeep = OUTPUT_DIR / ".gitkeep"
    if not gitkeep.exists():
        gitkeep.write_text("", encoding="utf-8")

    total_bytes = sum(p.stat().st_size for p in OUTPUT_DIR.rglob("*") if p.is_file())
    file_count = sum(1 for p in OUTPUT_DIR.rglob("*") if p.is_file())
    final_exe = OUTPUT_DIR / BINARY_NAME
    print(
        f"[build_sidecar] Bundled {final_exe} "
        f"({file_count} files, {total_bytes / (1024 * 1024):.1f} MiB)"
    )
    return final_exe


def _http_json(url: str, token: str, method: str = "GET") -> tuple[int, dict]:
    req = urllib.request.Request(
        url,
        method=method,
        headers={
            "X-KnowNexus-Token": token,
            "Accept": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=10) as resp:
        body = resp.read().decode("utf-8", errors="replace")
        return resp.status, json.loads(body) if body.strip() else {}


def smoke_test_sidecar(exe_path: Path) -> None:
    if not exe_path.is_file():
        raise FileNotFoundError(f"Sidecar binary not found for smoke test: {exe_path}")

    token = "smoke-test-token-0123456789abcdef"
    with tempfile.TemporaryDirectory(prefix="knownexus-sidecar-smoke-") as tmp_str:
        tmp_dir = Path(tmp_str)
        data_dir = tmp_dir / "data"
        backup_dir = tmp_dir / "backups"
        log_dir = tmp_dir / "logs"
        neutral_cwd = tmp_dir / "cwd"
        for d in (data_dir, backup_dir, log_dir, neutral_cwd):
            d.mkdir(parents=True, exist_ok=True)

        env = os.environ.copy()
        env.update(
            {
                "KNOWNEXUS_DATA_DIR": str(data_dir),
                "KNOWNEXUS_BACKUP_DIR": str(backup_dir),
                "KNOWNEXUS_LOG_DIR": str(log_dir),
                "KNOWNEXUS_SIDECAR_TOKEN": token,
                "KNOWNEXUS_PARENT_PID": str(os.getpid()),
                "PYTHONUTF8": "1",
                "PYTHONUNBUFFERED": "1",
            }
        )
        # Ensure we don't leak workspace paths or developer API keys into the clean smoke test
        # An inherited DATABASE_PATH wins over KNOWNEXUS_DATA_DIR, even for a frozen build.
        for leak_var in ("DATABASE_PATH", "PYTHONPATH", "DEEPSEEK_API_KEY", "MOONSHOT_API_KEY", "MODEL_VAULT_KEY"):
            env.pop(leak_var, None)

        print(f"[smoke_test] Spawning {exe_path} from neutral cwd {neutral_cwd} ...")
        started = time.monotonic()
        proc = subprocess.Popen(
            [str(exe_path)],
            cwd=str(neutral_cwd),
            env=env,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            encoding="utf-8",
            errors="replace",
        )
        try:
            assert proc.stdout is not None
            port = 0
            deadline = time.monotonic() + 35.0
            while time.monotonic() < deadline:
                line = proc.stdout.readline()
                if not line:
                    if proc.poll() is not None:
                        stderr_out = proc.stderr.read() if proc.stderr else ""
                        raise RuntimeError(
                            f"Sidecar exited prematurely (code={proc.returncode}):\n{stderr_out}"
                        )
                    time.sleep(0.05)
                    continue
                trimmed = line.strip()
                if trimmed.startswith("{"):
                    try:
                        payload = json.loads(trimmed)
                    except json.JSONDecodeError:
                        continue
                    if payload.get("event") == "ready" and int(payload.get("port") or 0) > 0:
                        port = int(payload["port"])
                        break

            if port <= 0:
                stderr_out = proc.stderr.read() if proc.stderr else ""
                raise RuntimeError(f"Sidecar did not emit ready handshake within 35s:\n{stderr_out}")

            elapsed = time.monotonic() - started
            print(f"[smoke_test] Ready on 127.0.0.1:{port} in {elapsed:.2f}s")

            # Verify unauthenticated request is rejected with 401
            try:
                _http_json(f"http://127.0.0.1:{port}/api/v1/system/health", token="")
                raise RuntimeError("Unauthenticated request unexpectedly succeeded")
            except urllib.error.HTTPError as exc:
                if exc.code != 401:
                    raise RuntimeError(f"Expected 401 without token, got {exc.code}") from exc

            # Verify authenticated health, sources, and models endpoints
            for path in ("/api/v1/system/health", "/api/v1/sources", "/api/v1/models"):
                status, data = _http_json(f"http://127.0.0.1:{port}{path}", token=token)
                if status != 200 or not data.get("ok"):
                    raise RuntimeError(f"Endpoint {path} failed: status={status} body={data}")
                if path == "/api/v1/models":
                    profiles = (data.get("data") or {}).get("profiles")
                    if profiles != []:
                        raise RuntimeError(f"Expected empty model profiles on clean boot, got: {profiles}")
                print(f"[smoke_test] GET {path} -> 200 OK")

            # Verify clean shutdown endpoint
            status, data = _http_json(
                f"http://127.0.0.1:{port}/api/v1/system/shutdown",
                token=token,
                method="POST",
            )
            if status != 200:
                raise RuntimeError(f"Shutdown endpoint failed: status={status} body={data}")
            if proc.stdin:
                proc.stdin.close()
            exit_code = proc.wait(timeout=15)
            if exit_code != 0:
                stderr_out = proc.stderr.read() if proc.stderr else ""
                raise RuntimeError(f"Sidecar exited with non-zero code {exit_code}:\n{stderr_out}")
            print("[smoke_test] Graceful shutdown succeeded (exit code 0)")

            if not (data_dir / "learning_agent.db").is_file():
                raise RuntimeError("Sidecar did not create learning_agent.db in KNOWNEXUS_DATA_DIR")
            print("[smoke_test] Verified isolated SQLite database creation in KNOWNEXUS_DATA_DIR")
        finally:
            if proc.poll() is None:
                proc.kill()
                proc.wait(timeout=5)


def main() -> None:
    parser = argparse.ArgumentParser(description="Build KnowNexus Desktop Python Sidecar")
    parser.add_argument(
        "--smoke-test",
        action="store_true",
        help="Run an isolated end-to-end startup & API smoke test after building.",
    )
    parser.add_argument(
        "--smoke-test-only",
        action="store_true",
        help="Skip building and only run the smoke test against existing src-tauri/sidecar/.",
    )
    args = parser.parse_args()

    exe_path = OUTPUT_DIR / BINARY_NAME
    if not args.smoke_test_only:
        exe_path = build_sidecar()
    if args.smoke_test or args.smoke_test_only:
        smoke_test_sidecar(exe_path)


if __name__ == "__main__":
    main()
