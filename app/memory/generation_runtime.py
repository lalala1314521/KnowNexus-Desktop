"""Local generation worker identity. Unknown owners retain their full lease."""

from __future__ import annotations

import hashlib
import os
from pathlib import Path
import re
import socket
import sys
import uuid


def _host_id() -> str:
    # A copied DB or an old opaque UUID must never become proof of process exit.
    host = f"{sys.platform}:{socket.gethostname()}"
    if sys.platform == "linux":
        host += f":{os.readlink('/proc/self/ns/pid')}"
    return hashlib.sha256(host.encode()).hexdigest()[:16]


def _windows_process_start(pid: int) -> int | None:
    # os.kill(pid, 0) would *terminate* the target on Windows. Query a handle
    # instead. A terminated process can still have an open handle in its parent.
    import ctypes
    from ctypes import wintypes

    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel.OpenProcess.argtypes = (wintypes.DWORD, wintypes.BOOL, wintypes.DWORD)
    kernel.OpenProcess.restype = wintypes.HANDLE
    kernel.WaitForSingleObject.argtypes = (wintypes.HANDLE, wintypes.DWORD)
    kernel.WaitForSingleObject.restype = wintypes.DWORD
    kernel.GetProcessTimes.argtypes = (wintypes.HANDLE,) + (ctypes.POINTER(wintypes.FILETIME),) * 4
    kernel.GetProcessTimes.restype = wintypes.BOOL
    kernel.CloseHandle.argtypes = (wintypes.HANDLE,)
    kernel.CloseHandle.restype = wintypes.BOOL
    handle = kernel.OpenProcess(0x100000 | 0x1000, False, pid)  # SYNCHRONIZE | PROCESS_QUERY_LIMITED_INFORMATION
    if not handle:
        if ctypes.get_last_error() == 87:  # ERROR_INVALID_PARAMETER for a nonexistent PID
            return None
        raise ctypes.WinError(ctypes.get_last_error())
    try:
        wait = kernel.WaitForSingleObject(handle, 0)
        if wait == 0:  # WAIT_OBJECT_0
            return None
        if wait != 258:  # WAIT_TIMEOUT
            raise ctypes.WinError(ctypes.get_last_error())
        created, exited, system, user = (wintypes.FILETIME() for _ in range(4))
        if not kernel.GetProcessTimes(handle, created, exited, system, user):
            raise ctypes.WinError(ctypes.get_last_error())
        return (created.dwHighDateTime << 32) | created.dwLowDateTime
    finally:
        kernel.CloseHandle(handle)


def _process_start(pid: int) -> int | None:
    """Return None only on positive evidence of exit. Probe errors propagate."""
    if os.name == "nt":
        return _windows_process_start(pid)
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return None
    if sys.platform == "linux":
        # Field 2 (comm) can itself contain spaces and parentheses.
        fields = Path(f"/proc/{pid}/stat").read_bytes().rsplit(b")", 1)[-1].split()
        if fields[0] in {b"Z", b"X"}:
            return None
        return int(fields[19])  # Field 22, start time in clock ticks since boot.
    return 0  # Other POSIX hosts: a reused PID conservatively keeps the lease.


def new_runtime_id() -> str:
    nonce = uuid.uuid4().hex
    pid = os.getpid()
    try:
        created = _process_start(pid)
        if created is not None:
            return f"gen1:{_host_id()}:{pid}:{created}:{nonce}"
    except (OSError, ValueError, IndexError):
        pass
    return nonce


def confirmed_exit(runtime_id: str) -> bool:
    match = re.fullmatch(r"gen1:([a-f0-9]{16}):([1-9][0-9]{0,9}):([0-9]{1,20}):[a-f0-9]{32}", runtime_id)
    if not match:
        return False
    host, pid, created = match.groups()
    try:
        if host != _host_id() or int(pid) > 0xFFFFFFFF:
            return False
        return _process_start(int(pid)) != int(created)
    except (OSError, ValueError, IndexError, OverflowError):
        return False
