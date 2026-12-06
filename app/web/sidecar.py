"""桌面端 Python Sidecar 启动入口、动态端口绑定、Token 鉴权与父进程存活看门狗。"""

from __future__ import annotations

import hmac
import json
import logging
import os
import socket
import sys
import threading
import time
from typing import Callable

from app.config import config
from app.logging_config import setup_logging

logger = logging.getLogger(__name__)

SIDECAR_TOKEN_HEADER = "X-KnowNexus-Token"
DESKTOP_RELEASE_ORIGINS = frozenset({
    "tauri://localhost",
    "http://tauri.localhost",
    "https://tauri.localhost",
})
DESKTOP_DEV_ORIGINS = frozenset({
    "http://127.0.0.1:5173",
    "http://localhost:5173",
})
DESKTOP_ALLOWED_ORIGINS = DESKTOP_RELEASE_ORIGINS | DESKTOP_DEV_ORIGINS

_shutdown_lock = threading.Lock()
_shutdown_callback: Callable[[], None] | None = None


def allowed_desktop_origins() -> frozenset[str]:
    """Return allowed CORS origins for active Sidecar mode (dev origins only when KNOWNEXUS_DEV_MODE=1)."""
    if os.getenv("KNOWNEXUS_DEV_MODE", "").strip() == "1":
        return DESKTOP_ALLOWED_ORIGINS
    return DESKTOP_RELEASE_ORIGINS


def active_sidecar_token() -> str:
    """Return the active Sidecar shared secret token (empty in legacy web mode)."""
    return (os.getenv("KNOWNEXUS_SIDECAR_TOKEN", "") or config.SIDECAR_TOKEN).strip()


def is_valid_sidecar_token(provided: str | None) -> bool:
    """Constant-time byte validation of the X-KnowNexus-Token header (safe for arbitrary bytes)."""
    expected = active_sidecar_token()
    if not expected:
        return True
    if not provided:
        return False
    return hmac.compare_digest(
        expected.encode("utf-8"),
        provided.strip().encode("utf-8", errors="surrogatepass"),
    )


def register_shutdown_callback(callback: Callable[[], None] | None) -> None:
    global _shutdown_callback
    with _shutdown_lock:
        _shutdown_callback = callback


def trigger_shutdown_callback() -> bool:
    with _shutdown_lock:
        callback = _shutdown_callback
    if callback is None:
        return False
    callback()
    return True


def bind_loopback_socket(host: str = "127.0.0.1", port: int = 0) -> tuple[socket.socket, int]:
    """Bind an OS-assigned loopback TCP socket atomically (zero TOCTOU)."""
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    sock.bind((host, port))
    sock.listen(128)
    sock.set_inheritable(False)
    bound_port = int(sock.getsockname()[1])
    return sock, bound_port


def _is_pid_alive(pid: int) -> bool:
    if pid <= 0:
        return False
    if os.name == "nt":
        try:
            import ctypes
            from ctypes import wintypes

            SYNCHRONIZE = 0x00100000
            PROCESS_QUERY_LIMITED_INFORMATION = 0x1000
            STILL_ACTIVE = 259
            kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
            kernel32.OpenProcess.argtypes = [wintypes.DWORD, wintypes.BOOL, wintypes.DWORD]
            kernel32.OpenProcess.restype = wintypes.HANDLE
            kernel32.GetExitCodeProcess.argtypes = [wintypes.HANDLE, ctypes.POINTER(wintypes.DWORD)]
            kernel32.GetExitCodeProcess.restype = wintypes.BOOL
            kernel32.CloseHandle.argtypes = [wintypes.HANDLE]
            kernel32.CloseHandle.restype = wintypes.BOOL

            handle = kernel32.OpenProcess(
                SYNCHRONIZE | PROCESS_QUERY_LIMITED_INFORMATION,
                False,
                int(pid),
            )
            if not handle:
                return False
            try:
                exit_code = wintypes.DWORD()
                if not kernel32.GetExitCodeProcess(handle, ctypes.byref(exit_code)):
                    return False
                return int(exit_code.value) == STILL_ACTIVE
            finally:
                kernel32.CloseHandle(handle)
        except Exception:
            return True
    try:
        os.kill(pid, 0)
        return True
    except ProcessLookupError:
        return False
    except PermissionError:
        return True
    except OSError:
        return False


def _start_parent_watchdog(stop_server: Callable[[], None], parent_pid: int | None) -> None:
    """Exit cleanly if the desktop parent process terminates or closes stdin."""

    def _trigger_exit(reason: str) -> None:
        logger.info("Sidecar parent watchdog triggered (%s); stopping server", reason)
        try:
            stop_server()
        except Exception:
            logger.exception("Sidecar graceful stop callback failed")
        time.sleep(6.0)
        os._exit(0)

    def _watch_stdin() -> None:
        try:
            if sys.stdin is None or sys.stdin.isatty():
                return
            while True:
                chunk = sys.stdin.read(1)
                if not chunk:
                    _trigger_exit("stdin_eof")
                    return
        except Exception:
            _trigger_exit("stdin_closed")

    def _watch_pid() -> None:
        if not parent_pid:
            return
        while True:
            time.sleep(1.5)
            if not _is_pid_alive(parent_pid):
                _trigger_exit(f"parent_pid_{parent_pid}_gone")
                return

    threading.Thread(target=_watch_stdin, name="sidecar-stdin-watchdog", daemon=True).start()
    if parent_pid:
        threading.Thread(target=_watch_pid, name="sidecar-pid-watchdog", daemon=True).start()


def emit_ready_handshake(port: int) -> None:
    """Emit the single-line JSON readiness handshake on stdout for the desktop host."""
    payload = {
        "event": "ready",
        "port": int(port),
        "pid": os.getpid(),
        "protocol": "v1",
    }
    sys.stdout.write(json.dumps(payload, separators=(",", ":")) + "\n")
    sys.stdout.flush()


def main() -> None:
    import uvicorn
    from app.memory.database import init_db
    from app.web.server import create_app

    setup_logging(force_reconfigure=True)
    # Initialize schema before the event loop starts so a slow optional
    # extension import cannot delay the readiness handshake past the host
    # timeout; failures surface immediately with a traceback instead.
    init_db()
    try:
        from app.web.routers.trash import run_startup_trash_purge
        run_startup_trash_purge()
    except Exception:
        logger.exception("Sidecar startup trash retention purge skipped")
    requested_port = int(os.getenv("KNOWNEXUS_SIDECAR_PORT", "0") or "0")
    parent_pid_raw = os.getenv("KNOWNEXUS_PARENT_PID", "").strip()
    parent_pid = int(parent_pid_raw) if parent_pid_raw.isdigit() else None

    sock, bound_port = bind_loopback_socket("127.0.0.1", requested_port)
    app = create_app()

    class _SidecarUvicornServer(uvicorn.Server):
        async def startup(self, sockets=None) -> None:
            await super().startup(sockets=sockets)
            emit_ready_handshake(bound_port)

    uv_config = uvicorn.Config(
        app,
        host="127.0.0.1",
        port=bound_port,
        log_level="info",
        access_log=False,
    )
    server = _SidecarUvicornServer(uv_config)

    def _stop() -> None:
        server.should_exit = True

    register_shutdown_callback(_stop)
    _start_parent_watchdog(_stop, parent_pid)

    try:
        server.run(sockets=[sock])
    finally:
        register_shutdown_callback(None)
        try:
            sock.close()
        except OSError:
            pass


if __name__ == "__main__":
    import multiprocessing

    multiprocessing.freeze_support()
    main()
