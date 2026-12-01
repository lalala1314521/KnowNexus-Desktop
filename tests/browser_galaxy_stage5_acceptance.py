"""Isolated Stage 5 browser/API acceptance driver.

This file is deliberately a single-use acceptance runner rather than a test
that pytest discovers automatically.  It needs an explicit source pin and the
``--authorize-single-run`` switch before it creates a temporary database,
builds the default frontend bundle, starts the application, or launches Edge.

All application traffic is sent to one newly selected loopback port.  The
database, source-object directory, browser profile, logs, screenshots, and
result records live below one newly-created owned TEMP root. The only
repository-output exception is Vite's standard generated
``app/web/static/app`` tree: the runner snapshots and byte-backs it up under
TEMP before the build, then serves an independently verified TEMP copy of the
new bundle. No user database or ``.env`` file is read.
"""

from __future__ import annotations

import argparse
import base64
import contextlib
import dataclasses
import datetime as dt
import hashlib
import http.client
import json
import os
import platform
from pathlib import Path
import random
import shutil
import socket
import sqlite3
import subprocess
import sys
import tempfile
import threading
import time
import traceback
import urllib.error
import types
import unittest
import urllib.parse
import urllib.request
import uuid
from typing import Any, Iterable


REPO_ROOT = Path(__file__).resolve().parents[1]
sys.dont_write_bytecode = True
MARKER_NAME = ".galaxy-stage5-owned"
MARKER_TEXT = "galaxy-stage5-acceptance-v1\n"
MAX_PROCESS_SECONDS = 120
BUILD_TIMEOUT_SECONDS = 900
SERVER_READY_TIMEOUT_SECONDS = 45
EDGE_READY_TIMEOUT_SECONDS = 45
EDGE_EXE = Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe")
API_PREFIX = "/api/v1/galaxy"
DATASET_SIZES = (500, 800, 2_000, 10_000)
LINK_COUNTS = {500: 1_000, 800: 1_800, 2_000: 5_000, 10_000: 30_000}
EXPECTED_PERF_GATES = {
    "api_hot_p95_ms": 250.0,
    "first_screen_10k_ms": 2_000.0,
    "frame_interval_2k_p95_ms": 33.3,
    "frame_interval_500_p95_ms": 20.0,
    "frame_interval_800_p95_ms": 20.0,
    "active_concept_cache_max": 2_000,
}
PROVIDER_ENV_KEYS = (
    "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "AZURE_OPENAI_API_KEY",
    "DEEPSEEK_API_KEY", "MOONSHOT_API_KEY", "TAVILY_API_KEY",
    "OPEN_METEO_API_KEY", "MODEL_VAULT_KEY",
)
APP_TIMER_SOURCE_PINS = {
    "frontend/src/study-ui/app/App.tsx": "8587A4C632D158A3E4254E28E928F489628CC3B37B6665B92D40FFB562F25A59",
    "frontend/src/study-ui/app/latestTimeout.ts": "25FA4DDC369F14909E6F2197CF3BE610265C10B5A906B8A00D9D64C5E206E46E",
}
TIMER_MAPPING_AST_SCRIPT = r"""
const path = require('path');
const input = JSON.parse(require('fs').readFileSync(0, 'utf8'));
const ts = require(path.join(input.root, 'frontend', 'node_modules', 'typescript'));
function parse(text, file, kind) {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind);
  if (sf.parseDiagnostics.length) throw new Error(`${file}: parser errors=${sf.parseDiagnostics.length}`);
  return sf;
}
function walk(node, predicate, out = []) {
  if (predicate(node)) out.push(node);
  ts.forEachChild(node, child => { walk(child, predicate, out); });
  return out;
}
function nameOf(node) { return node && ts.isIdentifier(node) ? node.text : null; }
function prop(node, name) { return ts.isPropertyAccessExpression(node) && node.name.text === name; }
function thisProp(node, name) { return prop(node, name) && node.expression.kind === ts.SyntaxKind.ThisKeyword; }
function windowCall(node, method) {
  return ts.isCallExpression(node) && prop(node.expression, method)
    && ts.isIdentifier(node.expression.expression) && node.expression.expression.text === 'window';
}
function assigned(node, left, right) {
  return ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken
    && left(node.left) && right(node.right);
}
function methodsOf(node) {
  const result = new Map();
  for (const member of node.members) if (ts.isMethodDeclaration(member)) {
    const name = nameOf(member.name); if (name) result.set(name, [...(result.get(name) || []), member]);
  }
  return result;
}
function timeoutShape(node) {
  const methods = methodsOf(node), ss = methods.get('schedule') || [], cs = methods.get('cancel') || [];
  if (ss.length !== 1 || cs.length !== 1) return null;
  const schedule = ss[0], cancel = cs[0], callbackParam = nameOf(schedule.parameters[0]?.name), delayParam = nameOf(schedule.parameters[1]?.name);
  if (!schedule.body || !cancel.body || !callbackParam || !delayParam) return null;
  const timeouts = walk(schedule.body, item => windowCall(item, 'setTimeout'));
  const cancelCalls = walk(schedule.body, item => ts.isCallExpression(item) && prop(item.expression, 'cancel')
    && item.expression.expression.kind === ts.SyntaxKind.ThisKeyword);
  if (timeouts.length !== 1 || cancelCalls.length !== 1 || timeouts[0].arguments.length < 2) return null;
  const timeout = timeouts[0], parent = timeout.parent;
  if (!assigned(parent, item => thisProp(item, 'handle'), item => item === timeout) || cancelCalls[0].getStart() >= timeout.getStart()) return null;
  const callback = timeout.arguments[0];
  if (!(ts.isArrowFunction(callback) || ts.isFunctionExpression(callback))) return null;
  const clearsInCallback = walk(callback.body, item => assigned(item,
    left => thisProp(left, 'handle'), right => right.kind === ts.SyntaxKind.NullKeyword)).length === 1;
  const callsCallback = walk(callback.body, item => ts.isCallExpression(item)
    && ts.isIdentifier(item.expression) && item.expression.text === callbackParam).length === 1;
  if (!clearsInCallback || !callsCallback || !ts.isIdentifier(timeout.arguments[1]) || timeout.arguments[1].text !== delayParam) return null;
  const clears = walk(cancel.body, item => windowCall(item, 'clearTimeout'));
  const handleField = node.members.some(member => ts.isPropertyDeclaration(member) && nameOf(member.name) === 'handle');
  const clearsHandle = clears.length === 1 && clears[0].arguments.length === 1 && thisProp(clears[0].arguments[0], 'handle');
  const cancelNullsHandle = walk(cancel.body, item => assigned(item,
    left => thisProp(left, 'handle'), right => right.kind === ts.SyntaxKind.NullKeyword)).length === 1;
  if (!handleField || !clearsHandle || !cancelNullsHandle) return null;
  return {schedule, timeout, checks:{uniqueScheduleCancel:true,handleField:true,cancelBeforeReschedule:true,
    uniqueWindowSetTimeout:true,callbackClearsHandleAndRuns:true,delayParameterForwarded:true,
    clearTimeoutUsesHandle:true,cancelClearsHandle:true}};
}
function range(sf, node) {
  const start=node.getStart(sf), end=node.getEnd(), a=sf.getLineAndCharacterOfPosition(start), b=sf.getLineAndCharacterOfPosition(end);
  return {startOffset:start,endOffsetExclusive:end,start:{line:a.line+1,column:a.character+1},end:{line:b.line+1,column:b.character+1}};
}
function commonFunction(a,b) {
  const kinds = node => ts.isFunctionDeclaration(node)||ts.isFunctionExpression(node)||ts.isArrowFunction(node)
    ||ts.isMethodDeclaration(node)||ts.isConstructorDeclaration(node);
  const ancestors=new Set(); for(let n=a.parent;n;n=n.parent) if(kinds(n)) ancestors.add(n);
  for(let n=b.parent;n;n=n.parent) if(kinds(n)&&ancestors.has(n)) return n;
  return null;
}
function isCurrentSchedule(node, instance) {
  return ts.isCallExpression(node) && prop(node.expression,'schedule') && prop(node.expression.expression,'current')
    && ts.isIdentifier(node.expression.expression.expression) && node.expression.expression.expression.text===instance;
}
function initializedVariable(node) {
  for(let n=node.parent;n;n=n.parent) if(ts.isVariableDeclaration(n)) return n;
  return null;
}
function callContains(call,node) { return call && call.arguments.some(arg=>arg.getStart()<=node.getStart()&&arg.getEnd()>=node.getEnd()); }
function proof(app, latest, bundle) {
  const sourceClasses=walk(latest,node=>ts.isClassDeclaration(node)&&node.name?.text==='LatestTimeout'&&timeoutShape(node));
  if(sourceClasses.length!==1) throw new Error(`source LatestTimeout class count=${sourceClasses.length}`);
  const imports=walk(app,node=>ts.isImportDeclaration(node)&&ts.isStringLiteral(node.moduleSpecifier)
    &&node.moduleSpecifier.text==='./latestTimeout'&&node.importClause?.namedBindings&&ts.isNamedImports(node.importClause.namedBindings)
    &&node.importClause.namedBindings.elements.some(item=>item.name.text==='LatestTimeout'));
  if(imports.length!==1) throw new Error(`App LatestTimeout import count=${imports.length}`);
  const news=walk(app,node=>ts.isNewExpression(node)&&ts.isIdentifier(node.expression)&&node.expression.text==='LatestTimeout');
  if(news.length!==1) throw new Error(`App LatestTimeout construction count=${news.length}`);
  const appVariable=initializedVariable(news[0]), instance=appVariable&&nameOf(appVariable.name);
  if(!instance||!appVariable.initializer||!ts.isCallExpression(appVariable.initializer)||!callContains(appVariable.initializer,news[0]))
    throw new Error('App LatestTimeout instance is not held by one initialized ref');
  const appCalls=walk(app,node=>isCurrentSchedule(node,instance));
  if(appCalls.length!==1) throw new Error(`App ref.current.schedule call count=${appCalls.length}`);
  const subs=walk(app,node=>ts.isCallExpression(node)&&prop(node.expression,'subscribe')&&callContains(node,appCalls[0]));
  const appOwner=commonFunction(news[0],appCalls[0]);
  if(subs.length!==1||!appOwner||!ts.isFunctionDeclaration(appOwner)||nameOf(appOwner.name)!=='App')
    throw new Error('App construction or schedule callback is not uniquely owned by App.subscribe');
  const compiledClasses=walk(bundle,node=>(ts.isClassDeclaration(node)||ts.isClassExpression(node))&&timeoutShape(node));
  if(compiledClasses.length!==1) throw new Error(`compiled LatestTimeout class count=${compiledClasses.length}`);
  const klass=compiledClasses[0], shape=timeoutShape(klass);
  let className=nameOf(klass.name);
  if(!className) for(let n=klass.parent;n;n=n.parent) { if(ts.isVariableDeclaration(n)){className=nameOf(n.name);break;} if(ts.isFunctionLike(n))break; }
  if(!className) throw new Error('compiled LatestTimeout has no unique class identifier');
  const compiledNews=walk(bundle,node=>ts.isNewExpression(node)&&ts.isIdentifier(node.expression)&&node.expression.text===className);
  if(compiledNews.length!==1) throw new Error(`compiled LatestTimeout construction count=${compiledNews.length}`);
  const compiledVariable=initializedVariable(compiledNews[0]), compiledInstance=compiledVariable&&nameOf(compiledVariable.name);
  if(!compiledInstance||!compiledVariable.initializer||!ts.isCallExpression(compiledVariable.initializer))
    throw new Error('compiled LatestTimeout instance is not held by a call-initialized variable');
  const compiledCalls=walk(bundle,node=>isCurrentSchedule(node,compiledInstance));
  if(compiledCalls.length!==1) throw new Error(`compiled ref.current.schedule call count=${compiledCalls.length}`);
  const compiledSubs=walk(bundle,node=>ts.isCallExpression(node)&&prop(node.expression,'subscribe')&&callContains(node,compiledCalls[0]));
  const compiledOwner=commonFunction(compiledNews[0],compiledCalls[0]);
  if(compiledSubs.length!==1||!compiledOwner) throw new Error('compiled schedule owner is not uniquely inside subscribe');
  if(JSON.stringify(shape.checks)!==JSON.stringify(timeoutShape(sourceClasses[0]).checks))
    throw new Error('compiled LatestTimeout structure differs from pinned source');
  return {status:'verified-static-source-bundle-map',typescriptVersion:ts.version,
    source:{latestTimeoutClass:range(latest,sourceClasses[0]),scheduleMethod:range(latest,timeoutShape(sourceClasses[0]).schedule),
      windowSetTimeoutCall:range(latest,timeoutShape(sourceClasses[0]).timeout),appScheduleCall:range(app,appCalls[0]),appComponent:range(app,appOwner)},
    compiled:{className,classRange:range(bundle,klass),scheduleMethod:range(bundle,shape.schedule),
      windowSetTimeoutCall:range(bundle,shape.timeout),appScheduleCall:range(bundle,compiledCalls[0]),appComponent:range(bundle,compiledOwner)},
    uniqueness:{sourceClass:sourceClasses.length,sourceConstruction:news.length,sourceScheduleCall:appCalls.length,
      compiledClass:compiledClasses.length,compiledConstruction:compiledNews.length,compiledScheduleCall:compiledCalls.length},
    structureChecks:shape.checks};
}
try {
  process.stdout.write(JSON.stringify(proof(parse(input.appText,'App.tsx',ts.ScriptKind.TSX),
    parse(input.timeoutText,'latestTimeout.ts',ts.ScriptKind.TS),parse(input.bundleText,'loaded-app-bundle.js',ts.ScriptKind.JS))));
} catch(error) {
  process.stdout.write(JSON.stringify({status:'unknown-fail-closed',typescriptVersion:ts.version,
    error:error instanceof Error?error.message:String(error)})); process.exitCode=2;
}
"""
SOURCE_SUFFIXES = {".py", ".ts", ".tsx", ".mts", ".cts", ".mjs", ".css", ".scss", ".html"}
SOURCE_CONFIGS = (
    Path("pyproject.toml"), Path("uv.lock"),
    Path("frontend/package.json"), Path("frontend/package-lock.json"),
    Path("frontend/vite.config.ts"), Path("frontend/tsconfig.json"),
    Path("frontend/tsconfig.app.json"), Path("frontend/tsconfig.node.json"),
    Path("frontend/index.html"),
)


class AcceptanceError(RuntimeError):
    pass


def utc_now() -> str:
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec="microseconds")


def host_profile() -> dict[str, Any]:
    profile: dict[str, Any] = {
        "os": {"system": platform.system(), "release": platform.release(), "version": platform.version()},
        "cpu_model": platform.processor() or None,
        "logical_cpu_count": os.cpu_count(),
        "physical_cpu_count": None,
        "ram_total_bytes": None,
        "memory_probe": "unavailable",
    }
    try:
        import psutil

        profile["physical_cpu_count"] = psutil.cpu_count(logical=False)
        profile["ram_total_bytes"] = int(psutil.virtual_memory().total)
        profile["memory_probe"] = f"psutil {psutil.__version__}"
    except Exception as exc:
        profile["memory_probe_error"] = f"{type(exc).__name__}: {exc}"
    return profile


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest().upper()


def tree_manifest(root: Path) -> dict[str, dict[str, Any]]:
    root = root.resolve(strict=True)
    result: dict[str, dict[str, Any]] = {}
    for path in sorted(root.rglob("*")):
        if path.is_symlink() or _is_reparse(path):
            raise AcceptanceError(f"reparse/symlink found in measured tree: {path}")
        if path.is_file():
            rel = path.relative_to(root).as_posix()
            result[rel] = {"sha256": sha256_file(path), "bytes": path.stat().st_size}
    return result


def tree_sha256(root: Path) -> str:
    encoded = json.dumps(tree_manifest(root), ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest().upper()


def _is_reparse(path: Path) -> bool:
    try:
        return bool(path.lstat().st_file_attributes & 0x400)
    except (AttributeError, OSError):
        return path.is_symlink()


def assert_plain_chain(path: Path, *, stop_at: Path | None = None) -> None:
    target = path.resolve(strict=False)
    limit = stop_at.resolve(strict=False) if stop_at else None
    chain = [target, *target.parents]
    found_limit = limit is None
    for item in chain:
        if _is_reparse(item):
            raise AcceptanceError(f"reparse point in path chain: {item}")
        if limit is not None and item == limit:
            found_limit = True
            break
    if not found_limit:
        raise AcceptanceError(f"path escapes required root: {target}")


def atomic_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_name(path.name + ".tmp")
    temp.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temp.replace(path)


def repo_source_paths() -> list[Path]:
    selected: set[Path] = {Path(__file__).resolve()}
    generated_app = (REPO_ROOT / "app" / "web" / "static" / "app").resolve()
    for area in (REPO_ROOT / "app", REPO_ROOT / "frontend" / "src"):
        if not area.exists():
            continue
        selected.update(
            p for p in area.rglob("*")
            if p.is_file() and p.suffix.lower() in SOURCE_SUFFIXES
            and generated_app not in p.resolve().parents
        )
    selected.update(REPO_ROOT / rel for rel in SOURCE_CONFIGS if (REPO_ROOT / rel).is_file())
    public_assets = REPO_ROOT / "frontend" / "public"
    if public_assets.is_dir():
        selected.update(p for p in public_assets.rglob("*") if p.is_file())
    for rel in (
        Path("tests/test_galaxy_snapshot_api.py"), Path("tests/test_galaxy_snapshot.py"),
        Path("tests/test_domain_refresh_jobs.py"),
        Path("tests/test_galaxy_stage5_integration.py"),
        Path("tests/benchmark_galaxy_stage5_http.py"),
        Path("frontend/scripts/galaxy-snapshot-broker.test.mjs"),
        Path("frontend/scripts/galaxy-layout-worker.test.mjs"),
        Path("frontend/scripts/galaxy-snapshot-store.test.mjs"),
    ):
        path = REPO_ROOT / rel
        if path.is_file():
            selected.add(path)
    for rel in (Path("app/web/server.py"), Path("app/web/api.py"), Path("app/web/routers/galaxy.py"),
                Path("app/services/galaxy_snapshot.py"), Path("app/services/domain_refresh_jobs.py"),
                Path("app/memory/database.py"), Path("app/memory/models.py")):
        path = REPO_ROOT / rel
        if path.is_file():
            selected.add(path)
    return sorted(selected, key=lambda value: value.relative_to(REPO_ROOT).as_posix())


def source_bindings() -> dict[str, dict[str, Any]]:
    result = {}
    for path in repo_source_paths():
        rel = path.relative_to(REPO_ROOT).as_posix()
        result[rel] = {"sha256": sha256_file(path), "bytes": path.stat().st_size}
    return result


def _git_read(args: list[str]) -> dict[str, Any]:
    env = minimal_child_env()
    env["GIT_OPTIONAL_LOCKS"] = "0"
    # Scope safe.directory to this read-only invocation; do not modify the
    # user's global or repository Git configuration.
    command = ["git", "-c", f"safe.directory={REPO_ROOT.as_posix()}", "-C", str(REPO_ROOT), *args]
    try:
        proc = subprocess.run(command, capture_output=True, timeout=20, env=env, check=False)
        return {"command": command, "exit_code": proc.returncode,
                "stdout": proc.stdout.decode("utf-8", "replace"),
                "stderr": proc.stderr.decode("utf-8", "replace")}
    except Exception as exc:
        return {"command": command, "exception": f"{type(exc).__name__}: {exc}"}


def git_state() -> dict[str, Any]:
    head = _git_read(["rev-parse", "HEAD"])
    branch = _git_read(["branch", "--show-current"])
    status = _git_read(["status", "--porcelain=v2", "--untracked-files=all"])
    available = all(command.get("exit_code") == 0 for command in (head, branch, status))
    status_available = status.get("exit_code") == 0
    status_text = status.get("stdout", "") if status_available else None
    return {
        "metadata_available": available,
        "head": head.get("stdout", "").strip() if head.get("exit_code") == 0 else None,
        "branch": branch.get("stdout", "").strip() if branch.get("exit_code") == 0 else None,
        "status_available": status_available,
        "status_text": status_text,
        "status_sha256": hashlib.sha256(status_text.encode("utf-8")).hexdigest().upper()
        if status_text is not None else None,
        "commands": [head, branch, status],
    }


def minimal_child_env(*, database_path: Path | None = None, runtime_root: Path | None = None) -> dict[str, str]:
    # Keep only OS launch essentials; never copy the caller's model/provider or
    # application configuration environment into a child.
    env: dict[str, str] = {}
    for key in ("SystemRoot", "WINDIR", "PATH", "TEMP", "TMP", "COMSPEC"):
        value = os.environ.get(key)
        if value:
            env[key] = value
    env.update({
        "PYTHONUTF8": "1",
        "PYTHONIOENCODING": "utf-8",
        "PYTHONDONTWRITEBYTECODE": "1",
        "PYTHONNOUSERSITE": "1",
        "PYTHON_DOTENV_DISABLED": "1",
        "EMBEDDING_PROVIDER": "ngram",
        "EMBEDDING_MODEL": "stage5-offline-ngram",
        "APP_ENV": "test",
        "LOG_LEVEL": "WARNING",
    })
    for key in PROVIDER_ENV_KEYS:
        env[key] = ""
    if database_path is not None:
        env["DATABASE_PATH"] = str(database_path.resolve())
    if runtime_root is not None:
        runtime_path = Path(runtime_root).resolve()
        env["GALAXY_STAGE5_TEST_ROOT"] = str(runtime_path)
        # Worker processes redirect TEMP/TMP into owned runtime. Pass the
        # original TEMP parent separately so OwnedPaths can verify that the
        # owned root is its direct child instead of comparing it with the
        # redirected process-temp directory.
        if len(runtime_path.parents) < 2:
            raise AcceptanceError("runtime path cannot identify its owned TEMP parent")
        env["GALAXY_STAGE5_TEMP_PARENT"] = str(runtime_path.parents[1])
        # Keep npm/Edge preferences and caches inside the owned acceptance root.
        process_temp = runtime_path / "process-temp"
        process_temp.mkdir(parents=True, exist_ok=True)
        env["TEMP"] = str(process_temp)
        env["TMP"] = str(process_temp)
        profile = runtime_path / "process-profile"
        roaming_profile = profile / "Roaming"
        local_profile = profile / "Local"
        for profile_path in (profile, roaming_profile, local_profile):
            profile_path.mkdir(parents=True, exist_ok=True)
            assert_plain_chain(profile_path, stop_at=runtime_path)
        env["USERPROFILE"] = str(profile)
        env["APPDATA"] = str(roaming_profile)
        env["LOCALAPPDATA"] = str(local_profile)
        env["npm_config_cache"] = str(runtime_path / "npm-cache")
    env["npm_config_offline"] = "true"
    env["npm_config_audit"] = "false"
    env["npm_config_fund"] = "false"
    env["npm_config_update_notifier"] = "false"
    return env


@dataclasses.dataclass
class OwnedPaths:
    root: Path
    raw: Path
    runtime: Path
    marker: Path

    @classmethod
    def create(cls) -> "OwnedPaths":
        temp_parent = Path(tempfile.gettempdir()).resolve(strict=True)
        root = Path(tempfile.mkdtemp(prefix="g5a-", dir=temp_parent)).resolve(strict=True)
        assert_plain_chain(root, stop_at=temp_parent)
        marker = root / MARKER_NAME
        marker.write_text(MARKER_TEXT, encoding="ascii", newline="")
        paths = cls(root=root, raw=root / "raw", runtime=root / "runtime", marker=marker)
        paths.raw.mkdir()
        paths.runtime.mkdir()
        paths.verify(expected_temp_parent=temp_parent)
        return paths

    def verify(self, *, expected_temp_parent: Path | None = None) -> None:
        temp_parent = (expected_temp_parent or Path(tempfile.gettempdir())).resolve(strict=True)
        if self.root.parent.resolve(strict=True) != temp_parent:
            raise AcceptanceError("owned root is not a direct child of the expected TEMP parent")
        assert_plain_chain(self.root, stop_at=temp_parent)
        for path in (self.marker, self.raw, self.runtime):
            assert_plain_chain(path, stop_at=self.root)
        if self.marker.read_text(encoding="ascii") != MARKER_TEXT:
            raise AcceptanceError("owned TEMP marker mismatch")
        if self.marker.parent.resolve() != self.root.resolve():
            raise AcceptanceError("owned TEMP marker is outside root")

    def owned(self, path: Path) -> bool:
        try:
            path.resolve(strict=False).relative_to(self.root.resolve())
        except ValueError:
            return False
        return True


def write_stream_file(path: Path, data: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("wb") as stream:
        stream.write(data)


def _terminate_owned_process_tree(proc: subprocess.Popen[bytes]) -> dict[str, Any]:
    details: dict[str, Any] = {"root_pid": proc.pid, "method": None}
    if os.name == "nt":
        taskkill = shutil.which("taskkill.exe") or shutil.which("taskkill")
        if taskkill:
            try:
                completed = subprocess.run(
                    [taskkill, "/PID", str(proc.pid), "/T", "/F"],
                    capture_output=True, timeout=15,
                    env=minimal_child_env(), check=False,
                )
                details.update({"method": "taskkill-owned-pid-tree", "exit_code": completed.returncode,
                                "stdout": completed.stdout.decode("utf-8", "replace"),
                                "stderr": completed.stderr.decode("utf-8", "replace")})
            except Exception as exc:
                details["taskkill_error"] = f"{type(exc).__name__}: {exc}"
    if proc.poll() is None:
        with contextlib.suppress(Exception):
            proc.kill()
        details["fallback_kill_used"] = True
    try:
        details["exit_code"] = proc.wait(timeout=10)
    except subprocess.TimeoutExpired:
        details["wait_timeout"] = True
    return details


def run_process(command: list[str], *, cwd: Path, env: dict[str, str], stdout_path: Path,
                stderr_path: Path, timeout: float, creationflags: int = 0) -> dict[str, Any]:
    started = utc_now()
    monotonic_start = time.monotonic()
    stdout_path.parent.mkdir(parents=True, exist_ok=True)
    stderr_path.parent.mkdir(parents=True, exist_ok=True)
    timed_out = False
    proc: subprocess.Popen[bytes] | None = None
    with stdout_path.open("wb") as stdout_stream, stderr_path.open("wb") as stderr_stream:
        try:
            proc = subprocess.Popen(command, cwd=cwd, env=env, stdin=subprocess.DEVNULL,
                                    stdout=stdout_stream, stderr=stderr_stream,
                                    shell=False, creationflags=creationflags)
            try:
                exit_code = proc.wait(timeout=timeout)
            except subprocess.TimeoutExpired:
                timed_out = True
                timeout_cleanup = _terminate_owned_process_tree(proc)
                exit_code = proc.poll()
        except Exception as exc:
            exit_code = None
            error = f"{type(exc).__name__}: {exc}"
        else:
            error = None
    ended = utc_now()
    return {
        "command": command, "cwd": str(cwd), "started_at_utc": started,
        "ended_at_utc": ended, "elapsed_monotonic_ms": round((time.monotonic() - monotonic_start) * 1000, 3),
        "pid": proc.pid if proc else None, "exit_code": exit_code, "timed_out": timed_out,
        "timeout_cleanup": locals().get("timeout_cleanup"),
        "exception": error, "stdout_path": str(stdout_path), "stdout_sha256": sha256_file(stdout_path),
        "stdout_bytes": stdout_path.stat().st_size, "stderr_path": str(stderr_path),
        "stderr_sha256": sha256_file(stderr_path), "stderr_bytes": stderr_path.stat().st_size,
    }


def build_default_frontend(paths: OwnedPaths, result: dict[str, Any]) -> Path:
    before = REPO_ROOT / "app" / "web" / "static" / "app"
    result["generated_bundle_before_build"] = tree_manifest(before) if before.is_dir() else None
    result["generated_bundle_before_build_sha256"] = tree_sha256(before) if before.is_dir() else None
    backup = paths.runtime / "generated-bundle-before-build" / "static" / "app"
    if before.is_dir():
        backup.parent.mkdir(parents=True, exist_ok=True)
        shutil.copytree(before, backup)
        if tree_sha256(before) != tree_sha256(backup):
            raise AcceptanceError("TEMP backup of existing generated bundle did not byte-match")
    result["generated_bundle_prebuild_backup"] = {
        "source": str(before), "destination": str(backup) if before.is_dir() else None,
        "tree_sha256": tree_sha256(backup) if before.is_dir() else None,
        "file_count": len(tree_manifest(backup)) if before.is_dir() else 0,
    }
    npm = shutil.which("npm.cmd") or shutil.which("npm")
    if not npm:
        raise AcceptanceError("npm executable unavailable")
    if os.name == "nt" and Path(npm).suffix.lower() in {".cmd", ".bat"}:
        # Invoke batch files through cmd's CALL builtin. Keeping the executable
        # and script arguments separate lets subprocess quote each argument for
        # Windows; /s plus a manually quoted command string made cmd treat the
        # quotes around npm.cmd as part of the executable name.
        command = [os.environ.get("COMSPEC", "cmd.exe"), "/d", "/c", "call", npm, "run", "build"]
    else:
        command = [npm, "run", "build"]
    build = run_process(command, cwd=REPO_ROOT / "frontend", env=minimal_child_env(runtime_root=paths.runtime),
                        stdout_path=paths.raw / "build.stdout.bin", stderr_path=paths.raw / "build.stderr.bin",
                        timeout=BUILD_TIMEOUT_SECONDS)
    result["default_build"] = build
    if build.get("exit_code") != 0 or build.get("timed_out"):
        raise AcceptanceError("the single default frontend build failed or timed out")
    built = REPO_ROOT / "app" / "web" / "static" / "app"
    if not (built / "index.html").is_file():
        raise AcceptanceError("default build did not produce the served app index")
    result["generated_bundle_after_build_sha256"] = tree_sha256(built)
    dest = paths.runtime / "server-base" / "static" / "app"
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copytree(built, dest)
    if tree_sha256(built) != tree_sha256(dest):
        raise AcceptanceError("owned static copy does not byte-match default build")
    result["owned_static_copy"] = {
        "source": str(built), "destination": str(dest),
        "tree_sha256": tree_sha256(dest), "file_count": len(tree_manifest(dest)),
    }
    return paths.runtime / "server-base"


def reuse_accepted_v5_frontend(paths: OwnedPaths, result: dict[str, Any]) -> Path:
    """Copy the already accepted v5 generated tree without rebuilding it."""
    accepted_tree_sha256 = "5F6D67B82F8E853A526745AC61D7D878B3215928306F697FA22B9B0F02B3209C"
    accepted_summary = (REPO_ROOT / "docs" / "evidence" / "raw"
                        / "galaxy-stage5-browser-acceptance-2026-10-07"
                        / "attempt-v5-g5a-eucys39x" / "summary.json")
    accepted_summary_sha256 = "7BE96D6983674247132F8A7E09808E476973F635D1CA40980D65295FFCCBC1BB"
    source = REPO_ROOT / "app" / "web" / "static" / "app"
    if not accepted_summary.is_file() or not source.is_dir():
        raise AcceptanceError("accepted v5 bundle evidence or current generated app tree is unavailable")
    actual_summary_sha256 = sha256_file(accepted_summary)
    if actual_summary_sha256.upper() != accepted_summary_sha256:
        raise AcceptanceError("accepted v5 summary SHA does not match its frozen evidence pin")
    try:
        summary = json.loads(accepted_summary.read_text(encoding="utf-8"))
        build_evidence = summary["build_and_served_bundle"]
    except (OSError, json.JSONDecodeError, KeyError, TypeError) as exc:
        raise AcceptanceError(f"accepted v5 bundle summary is unreadable: {exc}") from exc
    if (build_evidence.get("default_build_exit_code") != 0
            or build_evidence.get("timed_out")
            or build_evidence.get("postbuild_tree_sha256") != accepted_tree_sha256
            or build_evidence.get("owned_server_static_copy_tree_sha256") != accepted_tree_sha256):
        raise AcceptanceError("accepted v5 default-build/owned-copy evidence does not bind the expected tree")

    current_manifest = tree_manifest(source)
    current_tree_sha256 = tree_sha256(source)
    if current_tree_sha256 != accepted_tree_sha256:
        raise AcceptanceError("current generated app tree differs from the accepted v5 tree; targeted mode will not build")
    served_artifact_checks: list[dict[str, Any]] = []
    for artifact in build_evidence.get("served_artifacts", []):
        url_path = str(artifact.get("path") or "")
        marker = "/static/app/"
        if marker not in url_path:
            raise AcceptanceError(f"accepted v5 served artifact is outside /static/app: {url_path!r}")
        relative = url_path.split(marker, 1)[1]
        current = current_manifest.get(relative)
        expected_sha = artifact.get("disk_sha256")
        if not current or not expected_sha or current.get("sha256") != expected_sha:
            raise AcceptanceError(f"current generated bundle does not match accepted v5 served artifact: {url_path}")
        served_artifact_checks.append({
            "path": url_path, "relative_path": relative, "status": artifact.get("status"),
            "accepted_v5_disk_sha256": expected_sha,
            "current_sha256": current.get("sha256"), "current_bytes": current.get("bytes"),
            "matched": True,
        })

    destination = paths.runtime / "server-base" / "static" / "app"
    destination.parent.mkdir(parents=True, exist_ok=True)
    shutil.copytree(source, destination)
    copied_manifest = tree_manifest(destination)
    copied_tree_sha256 = tree_sha256(destination)
    if copied_tree_sha256 != current_tree_sha256 or copied_manifest != current_manifest:
        raise AcceptanceError("owned TEMP v5 bundle copy failed full-tree byte manifest verification")
    result["default_build"] = {"status": "not_run", "exit_code": None,
                               "reason": "targeted functional mode reuses the accepted v5 generated tree"}
    result["bundle_reuse_preflight"] = {
        "status": "passed", "accepted_v5_summary": str(accepted_summary),
        "accepted_v5_summary_sha256": actual_summary_sha256,
        "accepted_v5_postbuild_tree_sha256": build_evidence.get("postbuild_tree_sha256"),
        "accepted_v5_owned_copy_tree_sha256": build_evidence.get("owned_server_static_copy_tree_sha256"),
        "current_source": str(source), "current_tree_sha256": current_tree_sha256,
        "current_file_count": len(current_manifest), "current_manifest": current_manifest,
        "individually_verified_accepted_v5_served_artifacts": served_artifact_checks,
        "unavailable_prior_per_file_served_hashes": [
            path for path in current_manifest if path not in {
                row["relative_path"] for row in served_artifact_checks
            }
        ],
        "limitation": "The accepted v5 summary stores the full six-file tree digest and three independent served-artifact hashes; the remaining files are bound by the full tree digest, not claimed to have independent prior served hashes.",
        "owned_destination": str(destination), "owned_tree_sha256": copied_tree_sha256,
        "owned_file_count": len(copied_manifest), "owned_manifest": copied_manifest,
        "copy_manifest_exact_match": copied_manifest == current_manifest,
        "build_started": False,
    }
    result["owned_static_copy"] = {
        "source": str(source), "destination": str(destination),
        "tree_sha256": copied_tree_sha256, "file_count": len(copied_manifest),
    }
    return paths.runtime / "server-base"


class NetworkGuard:
    """Deny outbound/DNS and all bind operations except one owned app socket."""

    def __init__(self, *, allowed_port: int | None = None):
        self.allowed_port = allowed_port
        self.counts = {"connect_attempts": 0, "blocked_connects": 0, "dns_attempts": 0,
                       "blocked_dns": 0, "bind_attempts": 0, "blocked_binds": 0,
                       "allowed_owned_loopback_binds": 0, "framework_socketpair_events": [], "events": []}
        self._originals: dict[str, Any] = {}
        self._pair_state = threading.local()

    @staticmethod
    def _loopback(address: Any) -> bool:
        if not isinstance(address, tuple) or not address:
            return False
        host = address[0]
        return host in {"127.0.0.1", "::1", "localhost"}

    def install(self) -> None:
        self._originals["connect"] = socket.socket.connect
        self._originals["connect_ex"] = socket.socket.connect_ex
        self._originals["bind"] = socket.socket.bind
        self._originals["getaddrinfo"] = socket.getaddrinfo
        self._originals["socketpair"] = socket.socketpair
        original_socketpair_code = getattr(self._originals["socketpair"], "__code__", None)
        socket_module_path = os.path.normcase(os.path.abspath(getattr(socket, "__file__", "")))
        original_connect = self._originals["connect"]
        original_connect_ex = self._originals["connect_ex"]
        original_bind = self._originals["bind"]
        original_getaddrinfo = self._originals["getaddrinfo"]

        def in_native_socketpair() -> bool:
            if not getattr(self._pair_state, "depth", 0) or original_socketpair_code is None:
                return False
            frame = sys._getframe(1)
            while frame is not None:
                code = frame.f_code
                if code is original_socketpair_code:
                    return os.path.normcase(os.path.abspath(code.co_filename)) == socket_module_path
                frame = frame.f_back
            return False

        def guarded_socketpair(*args, **kwargs):
            depth = getattr(self._pair_state, "depth", 0)
            if not depth:
                self._pair_state.targets = set()
            self._pair_state.depth = depth + 1
            try:
                return self._originals["socketpair"](*args, **kwargs)
            finally:
                self._pair_state.depth = depth
                if not depth:
                    self._pair_state.targets = set()

        socket.socketpair = guarded_socketpair

        def guarded_connect(sock, address):
            self.counts["connect_attempts"] += 1
            allowed = (self.allowed_port is not None and self._loopback(address)
                       and len(address) > 1 and int(address[1]) == self.allowed_port)
            pair_allowed = in_native_socketpair() and self._loopback(address) and address in getattr(self._pair_state, "targets", set())
            if pair_allowed:
                self.counts["framework_socketpair_events"].append({"operation": "connect", "address": repr(address)})
                return original_connect(sock, address)
            self.counts["events"].append({"operation": "connect", "address": repr(address), "allowed": allowed})
            if not allowed:
                self.counts["blocked_connects"] += 1
                raise PermissionError("stage5 isolated runner blocked non-owned socket connect")
            return original_connect(sock, address)

        def guarded_connect_ex(sock, address):
            self.counts["connect_attempts"] += 1
            allowed = (self.allowed_port is not None and self._loopback(address)
                       and len(address) > 1 and int(address[1]) == self.allowed_port)
            pair_allowed = in_native_socketpair() and self._loopback(address) and address in getattr(self._pair_state, "targets", set())
            if pair_allowed:
                self.counts["framework_socketpair_events"].append({"operation": "connect_ex", "address": repr(address)})
                return original_connect_ex(sock, address)
            self.counts["events"].append({"operation": "connect_ex", "address": repr(address), "allowed": allowed})
            if not allowed:
                self.counts["blocked_connects"] += 1
                raise PermissionError("stage5 isolated runner blocked non-owned socket connect_ex")
            return original_connect_ex(sock, address)

        def guarded_bind(sock, address):
            self.counts["bind_attempts"] += 1
            allowed = (self.allowed_port is not None and self._loopback(address)
                       and len(address) > 1 and int(address[1]) == self.allowed_port)
            pair_allowed = in_native_socketpair() and self._loopback(address) and int(address[1]) == 0
            if pair_allowed:
                original_bind(sock, address)
                bound_address = sock.getsockname()
                self._pair_state.targets.add(bound_address)
                self.counts["framework_socketpair_events"].append({"operation": "bind", "address": repr(bound_address)})
                return None
            self.counts["events"].append({"operation": "bind", "address": repr(address), "allowed": allowed})
            if not allowed:
                self.counts["blocked_binds"] += 1
                raise PermissionError("stage5 isolated runner blocked non-owned socket bind")
            self.counts["allowed_owned_loopback_binds"] += 1
            return original_bind(sock, address)

        def guarded_getaddrinfo(host, *args, **kwargs):
            self.counts["dns_attempts"] += 1
            if host not in {"127.0.0.1", "::1", "localhost", None}:
                self.counts["blocked_dns"] += 1
                self.counts["events"].append({"operation": "dns", "host": str(host), "allowed": False})
                raise PermissionError("stage5 isolated runner blocked external DNS")
            self.counts["events"].append({"operation": "dns", "host": str(host), "allowed": True})
            return original_getaddrinfo(host, *args, **kwargs)

        def guarded_audit_socketpair(event: str, args: tuple[Any, ...]) -> bool:
            address = args[1] if len(args) > 1 else None
            if event == "socket.bind":
                if in_native_socketpair() and self._loopback(address) and int(address[1]) == 0:
                    self.counts["framework_socketpair_events"].append({"operation": "audit.bind", "address": repr(address)})
                    return True
            elif event == "socket.connect":
                if in_native_socketpair() and self._loopback(address) and address in getattr(self._pair_state, "targets", set()):
                    self.counts["framework_socketpair_events"].append({"operation": "audit.connect", "address": repr(address)})
                    return True
            return False

        # The audit hook runs after this function returns, so keep its narrow
        # native-socketpair predicate on this guard instance instead of
        # referring to the local closure from _audit.
        self._audit_socketpair = guarded_audit_socketpair

        socket.socket.connect = guarded_connect
        socket.socket.connect_ex = guarded_connect_ex
        socket.socket.bind = guarded_bind
        socket.getaddrinfo = guarded_getaddrinfo
        sys.addaudithook(self._audit)

    def _audit(self, event: str, args: tuple[Any, ...]) -> None:
        if event == "socket.connect":
            address = args[1] if len(args) > 1 else None
            if self._audit_socketpair(event, args):
                return
            if (self.allowed_port is None or not self._loopback(address) or len(address) < 2
                    or int(address[1]) != self.allowed_port):
                self.counts["blocked_connects"] += 1
                self.counts["events"].append({"operation": "audit.socket.connect", "address": repr(address), "allowed": False})
                raise PermissionError("stage5 audit blocked socket.connect")
        elif event == "socket.bind":
            address = args[1] if len(args) > 1 else None
            if self._audit_socketpair(event, args):
                return
            allowed = (self.allowed_port is not None and self._loopback(address)
                       and len(address) > 1 and int(address[1]) == self.allowed_port)
            if not allowed:
                self.counts["blocked_binds"] += 1
                self.counts["events"].append({"operation": "audit.socket.bind", "address": repr(address), "allowed": False})
                raise PermissionError("stage5 audit blocked socket.bind")


def _worker_guard(root: Path, port: int, *, expected_temp_parent: Path) -> NetworkGuard:
    marker = root / MARKER_NAME
    temp_parent = expected_temp_parent.resolve(strict=True)
    if root.parent.resolve(strict=True) != temp_parent:
        raise AcceptanceError("worker root is not a direct child of the expected TEMP parent")
    assert_plain_chain(root, stop_at=temp_parent)
    if not marker.is_file() or marker.read_text(encoding="ascii") != MARKER_TEXT:
        raise AcceptanceError("worker refused root without owned marker")
    guard = NetworkGuard(allowed_port=port)
    guard.install()
    return guard


def _seed_database(root: Path, db_path: Path, size: int) -> dict[str, Any]:
    assert_plain_chain(db_path, stop_at=root)
    if not str(db_path.resolve()).lower().startswith(str(root.resolve()).lower() + os.sep):
        raise AcceptanceError("seed DB path escaped owned root")
    guard = NetworkGuard(allowed_port=None)
    guard.install()
    import dotenv  # noqa: E402

    dotenv.load_dotenv = lambda *args, **kwargs: False
    sys.path.insert(0, str(REPO_ROOT))
    from app.memory.database import init_db  # noqa: E402

    init_db()
    conn = sqlite3.connect(db_path)
    try:
        conn.execute("PRAGMA foreign_keys=ON")
        link_target = LINK_COUNTS[size]
        domain_id = f"stage5-size-{size}"
        domain_columns = {row[1] for row in conn.execute("PRAGMA table_info(domains)")}
        def insert_domain(domain_key: str, name: str, owner_kind: str, generated_key: str | None, count: int) -> None:
            values: dict[str, Any] = {"id": domain_key, "name": name, "color": "#7180ad", "concept_count": count}
            if "owner_kind" in domain_columns:
                values["owner_kind"] = owner_kind
            if "generated_key" in domain_columns:
                values["generated_key"] = generated_key
            columns = list(values)
            conn.execute(f"INSERT INTO domains ({','.join(columns)}) VALUES ({','.join('?' for _ in columns)})",
                         [values[column] for column in columns])

        legacy_domain = "stage5-protected-legacy"
        custom_domain = "stage5-protected-custom"
        insert_domain(domain_id, f"Stage 5 {size} concepts", "generated", f"stage5-{size}", max(0, size - 3))
        insert_domain(legacy_domain, "Stage 5 protected legacy", "legacy", None, 1)
        insert_domain(custom_domain, "Stage 5 protected custom", "custom", None, 1)

        concepts = []
        for index in range(size):
            concept_id = f"s5-{size}-{index:06d}"
            label = f"Stage 5 concept {index:06d} size {size}"
            concept_domain = legacy_domain if index == 0 else custom_domain if index == 1 else "stage5-missing-domain" if index == 2 else domain_id
            # Only the first two concepts have seeded graph_nodes mentions;
            # keep their denormalized mention counts aligned so the real
            # offline Feynman review flow chooses a concept with a source graph.
            mention_count = 1 if index < 2 else 0
            concepts.append((concept_id, label, f"Synthetic acceptance fixture concept {index} in {size} set", concept_domain, mention_count, "2026-10-05T00:00:00+00:00", "2026-10-05T00:00:00+00:00"))
        conn.executemany(
            "INSERT INTO concepts (id, canonical_label, summary, domain_id, mention_count, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            concepts,
        )
        conn.execute("UPDATE domains SET concept_count=? WHERE id=?", (max(0, size - 3), domain_id))
        if size > 1:
            conn.execute("INSERT INTO concept_aliases (id, concept_id, alias) VALUES (?, ?, ?)",
                         (f"alias-s5-{size}", f"s5-{size}-{size - 1:06d}", f"S5-REMOTE-ALIAS-{size}"))

        links: list[tuple[Any, ...]] = []
        link_no = 0
        # Keep concept-zero's evidence edge first and insert a direct
        # whole-dataset shortcut as the next readable edge. This makes a
        # globally unloaded end-point path test deterministic within tiny
        # traversal budgets while preserving the full requested edge count.
        first_edge_id = f"s5-link-{size}-0000000"
        full_scope_edge_id = f"s5-link-{size}-0000001"
        links.append((first_edge_id, f"s5-{size}-000000", f"s5-{size}-000001", "related", 0.93,
                      "Synthetic source evidence for edge 0", "stage5_fixture", "confirmed", "2026-10-05T00:00:00+00:00"))
        links.append((full_scope_edge_id, f"s5-{size}-000000", f"s5-{size}-{size - 1:06d}", "related", 0.91,
                      "Synthetic full-scope shortcut for isolated path acceptance", "stage5_fixture", "confirmed", "2026-10-05T00:00:00+00:00"))
        link_no = 2
        for index in range(1, size - 1):
            links.append((f"s5-link-{size}-{link_no:07d}", f"s5-{size}-{index:06d}", f"s5-{size}-{index + 1:06d}", "related", 0.93, f"Synthetic source evidence for edge {index}", "stage5_fixture", "confirmed", "2026-10-05T00:00:00+00:00"))
            link_no += 1
        jumps = (17, 97, 1009, 4093)
        for jump in jumps:
            for index in range(max(0, size - jump)):
                if link_no >= link_target:
                    break
                links.append((f"s5-link-{size}-{link_no:07d}", f"s5-{size}-{index:06d}", f"s5-{size}-{index + jump:06d}", "related", 0.81, f"Synthetic relation evidence for jump {jump}", "stage5_fixture", "confirmed", "2026-10-05T00:00:00+00:00"))
                link_no += 1
            if link_no >= link_target:
                break
        if link_no < link_target:
            raise AcceptanceError(f"could not seed requested link count {link_target}; created {link_no}")
        conn.executemany(
            "INSERT INTO concept_links (id, from_concept, to_concept, relation_type, confidence, evidence, source, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            links,
        )

        evidence_link_id = first_edge_id
        _seed_exact_evidence(conn, size, evidence_link_id)
        conn.commit()
        conn.execute("PRAGMA wal_checkpoint(TRUNCATE)")
        concept_count = conn.execute("SELECT count(*) FROM concepts").fetchone()[0]
        actual_link_count = conn.execute("SELECT count(*) FROM concept_links").fetchone()[0]
        if concept_count != size or actual_link_count < link_target:
            raise AcceptanceError("synthetic seed row count mismatch")
    finally:
        conn.close()
    from app.memory.database import get_connection
    from app.memory.repos.galaxy_snapshot_repo import create_snapshot

    snapshot_conn = get_connection(db_path)
    try:
        expired_snapshot = create_snapshot(
            snapshot_conn,
            now=dt.datetime.now(dt.timezone.utc) - dt.timedelta(minutes=10),
        )
    finally:
        snapshot_conn.close()
    return {"size": size, "database_path": str(db_path), "concepts": size,
            "links_requested": link_target, "links_created": actual_link_count,
            "domain_id": domain_id, "first_id": f"s5-{size}-000000",
            "last_id": f"s5-{size}-{size - 1:06d}",
            "remote_alias": f"S5-REMOTE-ALIAS-{size}", "evidence_link_id": evidence_link_id,
            "full_scope_edge_id": full_scope_edge_id,
            "full_scope_edge": {"from": f"s5-{size}-000000", "to": f"s5-{size}-{size - 1:06d}",
                                "relation_type": "related", "traversal_direction": "forward"},
            "source_quote": "Synthetic exact source relation: concept zero is related to concept one.",
            "source_version_id": f"s5-version-{size}",
            "source_chunk_id": f"s5-source-chunk-{size}",
            "expired_snapshot_token": expired_snapshot["token"],
            "protected_rows": {"legacy_domain": legacy_domain, "custom_domain": custom_domain,
                               "dangling_concept_id": f"s5-{size}-000002"},
            "db_sha256_after_seed": sha256_file(db_path)}


def _seed_exact_evidence(conn: sqlite3.Connection, size: int, link_id: str) -> None:
    source_id = f"s5-source-{size}"
    version_id = f"s5-version-{size}"
    graph_id = f"s5-graph-{size}"
    from_node = f"s5-node-from-{size}"
    to_node = f"s5-node-to-{size}"
    relation_text = "Synthetic exact source relation: concept zero is related to concept one."
    conn.execute("INSERT INTO source_documents (id, canonical_key, title, source_type, source_name) VALUES (?, ?, ?, ?, ?)",
                 (source_id, f"stage5:{size}", "Stage 5 synthetic source", "text", "stage5-evidence.txt"))
    conn.execute("INSERT INTO source_versions (id, source_id, version_number, content_hash, original_filename, mime_type, original_size, parsed_content, parse_status) VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?)",
                 (version_id, source_id, hashlib.sha256(relation_text.encode()).hexdigest(), "stage5-evidence.txt", "text/plain", len(relation_text.encode()), relation_text, "parsed"))
    conn.execute("INSERT INTO knowledge_graphs (id, title, raw_content, source_type, source_id, source_version_id) VALUES (?, ?, ?, ?, ?, ?)",
                 (graph_id, "Stage 5 exact source evidence", relation_text, "source", source_id, version_id))
    conn.execute("INSERT INTO graph_nodes (id, graph_id, label, node_type, concept_id) VALUES (?, ?, ?, 'concept', ?)",
                 (from_node, graph_id, "Stage 5 concept 000000", f"s5-{size}-000000"))
    conn.execute("INSERT INTO graph_nodes (id, graph_id, label, node_type, concept_id) VALUES (?, ?, ?, 'concept', ?)",
                 (to_node, graph_id, "Stage 5 concept 000001", f"s5-{size}-000001"))
    exact_quote = relation_text
    relation_evidence = json.dumps([{"valid": True, "quote": exact_quote, "start": 0, "end": len(exact_quote)}], ensure_ascii=False)
    conn.execute("INSERT INTO graph_relations (id, graph_id, from_node_id, to_node_id, relation_type, directed, review_status, evidence) VALUES (?, ?, ?, ?, 'related', 0, 'confirmed', ?)",
                 (f"s5-source-rel-{size}", graph_id, from_node, to_node, relation_evidence))
    conn.execute("INSERT INTO source_version_chunks (source_version_id, legacy_chunk_id, graph_id, chunk_index, text, char_start, char_end, locator_status) VALUES (?, ?, ?, 0, ?, 0, ?, 'exact')",
                 (version_id, f"s5-source-chunk-{size}", graph_id, relation_text, len(relation_text)))


def _seed_worker(args: argparse.Namespace) -> int:
    root = Path(args.root).resolve(strict=True)
    temp_parent = os.environ.get("GALAXY_STAGE5_TEMP_PARENT")
    if not temp_parent:
        raise AcceptanceError("worker is missing the original owned TEMP parent")
    OwnedPaths(root, root / "raw", root / "runtime", root / MARKER_NAME).verify(
        expected_temp_parent=Path(temp_parent))
    db_path = Path(args.database).resolve(strict=False)
    info = _seed_database(root, db_path, int(args.size))
    print(json.dumps({"seed": info}, ensure_ascii=False, sort_keys=True))
    return 0


def _serve_worker(args: argparse.Namespace) -> int:
    root = Path(args.root).resolve(strict=True)
    temp_parent = os.environ.get("GALAXY_STAGE5_TEMP_PARENT")
    if not temp_parent:
        raise AcceptanceError("worker is missing the original owned TEMP parent")
    OwnedPaths(root, root / "raw", root / "runtime", root / MARKER_NAME).verify(
        expected_temp_parent=Path(temp_parent))
    database = Path(args.database).resolve(strict=True)
    static_base = Path(args.static_base).resolve(strict=True)
    for item in (database, static_base, static_base / "static" / "app" / "index.html"):
        assert_plain_chain(item, stop_at=root)
    guard = _worker_guard(root, int(args.port), expected_temp_parent=Path(temp_parent))
    try:
        import dotenv  # noqa: E402

        dotenv.load_dotenv = lambda *a, **kw: False
        sys.path.insert(0, str(REPO_ROOT))
        from app.web import server  # noqa: E402

        server.BASE_DIR = static_base
        app = server.create_app()
        import uvicorn  # noqa: E402

        config = uvicorn.Config(app, host="127.0.0.1", port=int(args.port), log_level="warning",
                                access_log=True, lifespan="on", server_header=False, date_header=False)
        uvicorn.Server(config).run()
    finally:
        print(json.dumps({"guard": guard.counts}, ensure_ascii=False, sort_keys=True), flush=True)
    return 0


@dataclasses.dataclass
class HttpObservation:
    method: str
    path: str
    status: int
    elapsed_ms: float
    response_bytes: int
    response_sha256: str
    body_path: str
    content_type: str | None
    payload: Any = None


class LocalHttp:
    def __init__(self, host: str, port: int, raw_dir: Path):
        self.host = host
        self.port = port
        self.raw_dir = raw_dir
        self.observations: list[dict[str, Any]] = []

    def request(self, method: str, path: str, *, body: Any = None, timeout: float = 20.0,
                label: str | None = None) -> tuple[HttpObservation, bytes]:
        if not path.startswith("/") or path.startswith("//"):
            raise AcceptanceError(f"HTTP path must be relative to the owned app: {path}")
        encoded = None if body is None else json.dumps(body, ensure_ascii=False).encode("utf-8")
        conn = http.client.HTTPConnection(self.host, self.port, timeout=timeout)
        started = time.perf_counter_ns()
        conn.request(method, path, body=encoded, headers={"Content-Type": "application/json", "Accept": "application/json"})
        response = conn.getresponse()
        payload = response.read()
        elapsed = (time.perf_counter_ns() - started) / 1_000_000
        content_type = response.getheader("Content-Type")
        digest = hashlib.sha256(payload).hexdigest().upper()
        stem = label or f"http-{len(self.observations):05d}"
        body_path = self.raw_dir / "http" / f"{stem}.body.bin"
        write_stream_file(body_path, payload)
        try:
            parsed = json.loads(payload.decode("utf-8")) if content_type and "json" in content_type else None
        except (UnicodeDecodeError, json.JSONDecodeError):
            parsed = None
        observation = HttpObservation(method, path, response.status, round(elapsed, 3), len(payload), digest,
                                      str(body_path), content_type, parsed)
        self.observations.append(dataclasses.asdict(observation))
        conn.close()
        return observation, payload


class CDPClient:
    """Small CDP transport using the already-installed websocket-client."""

    def __init__(self, ws_url: str, allowed_origin: str, record_dir: Path):
        import websocket

        self.ws = websocket.create_connection(ws_url, timeout=5, origin=allowed_origin,
                                              suppress_origin=False, enable_multithread=True)
        self.allowed_origin_host = urllib.parse.urlsplit(allowed_origin).netloc
        self.ws.settimeout(1)
        self.next_id = 1
        self.events: list[dict[str, Any]] = []
        self.network: dict[str, dict[str, Any]] = {}
        self.external_attempts: list[dict[str, Any]] = []
        self.record_dir = record_dir
        self.pointer_interactions: list[dict[str, Any]] = []
        self.input_interactions: list[dict[str, Any]] = []
        self.input_command_batches: list[dict[str, Any]] = []
        self.responses: dict[int, dict[str, Any]] = {}
        self.internal_command_ids: set[int] = set()
        self.read_response_ids: set[str] = set()
        self._event_lock = threading.Lock()

    def close(self) -> None:
        with contextlib.suppress(Exception):
            self.ws.close()

    def _process_message(self, message: dict[str, Any]) -> dict[str, Any] | None:
        if "method" not in message:
            return message
        method = message["method"]
        params = message.get("params", {})
        self.events.append({"method": method, "params": params})
        if method == "Fetch.requestPaused":
            request = params.get("request", {})
            url = request.get("url", "")
            parsed = urllib.parse.urlparse(url)
            if parsed.scheme in {"http", "https", "ws", "wss"} and parsed.hostname not in {"127.0.0.1", "::1", "localhost"}:
                self.external_attempts.append({"url": url, "request_id": params.get("requestId")})
                method_name = "Fetch.failRequest"
                method_params = {"requestId": params["requestId"], "errorReason": "BlockedByClient"}
            else:
                method_name = "Fetch.continueRequest"
                method_params = {"requestId": params["requestId"]}
            internal_id = self.next_id
            self.next_id += 1
            self.internal_command_ids.add(internal_id)
            self.ws.send(json.dumps({"id": internal_id, "method": method_name, "params": method_params}))
        elif method == "Network.requestWillBeSent":
            req = params.get("request", {})
            self.network[params.get("requestId", "")] = {
                "url": req.get("url"), "method": req.get("method"),
                "observed_monotonic": time.perf_counter(),
            }
        elif method == "Network.responseReceived":
            entry = self.network.setdefault(params.get("requestId", ""), {})
            response = params.get("response", {})
            entry.update({"status": response.get("status"), "mimeType": response.get("mimeType"),
                          "encodedDataLength": response.get("encodedDataLength"),
                          "fromDiskCache": response.get("fromDiskCache"),
                          "response_received_monotonic": time.perf_counter()})
        elif method == "Network.loadingFinished":
            entry = self.network.setdefault(params.get("requestId", ""), {})
            entry["loading_finished_timestamp"] = params.get("timestamp")
            entry["encodedDataLength_final"] = params.get("encodedDataLength")
            entry["loading_finished_monotonic"] = time.perf_counter()
        elif method == "Network.loadingFailed":
            self.network.setdefault(params.get("requestId", ""), {}).update({"loadingFailed": params.get("errorText")})
        return None

    def _recv_one(self, timeout: float) -> dict[str, Any] | None:
        self.ws.settimeout(timeout)
        try:
            message = json.loads(self.ws.recv())
        except Exception as exc:
            if "timeout" in type(exc).__name__.lower():
                return None
            raise
        return self._process_message(message)

    def command(self, method: str, params: dict[str, Any] | None = None, *,
                timeout: float = 20.0, _internal: bool = False) -> dict[str, Any]:
        message_id = self.next_id
        self.next_id += 1
        self.ws.send(json.dumps({"id": message_id, "method": method, "params": params or {}}))
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            if message_id in self.responses:
                message = self.responses.pop(message_id)
                if "error" in message:
                    raise AcceptanceError(f"CDP {method} failed: {message['error']}")
                return message.get("result", {})
            message = self._recv_one(min(1.0, max(0.05, deadline - time.monotonic())))
            if message is None:
                continue
            if message.get("id") == message_id:
                if "error" in message:
                    raise AcceptanceError(f"CDP {method} failed: {message['error']}")
                return message.get("result", {})
            if "id" in message:
                response_id = int(message["id"])
                if response_id in self.internal_command_ids:
                    self.internal_command_ids.discard(response_id)
                else:
                    self.responses[response_id] = message
        raise TimeoutError(f"CDP command timed out: {method}")

    def dispatch_input_sequence(self, commands: list[tuple[str, dict[str, Any]]], *,
                                timeout: float = 5.0) -> list[dict[str, Any]]:
        """Send a real CDP Input sequence without a response round-trip between events."""
        if not commands or any(not method.startswith("Input.") for method, _ in commands):
            raise ValueError("dispatch_input_sequence accepts only non-empty Input.* commands")
        pending: dict[int, dict[str, Any]] = {}
        records: list[dict[str, Any]] = []
        batch_record = {"commands": records, "started_monotonic": time.perf_counter()}
        self.input_command_batches.append(batch_record)
        for method, params in commands:
            message_id = self.next_id
            self.next_id += 1
            sent_at = time.perf_counter()
            record = {
                "id": message_id,
                "method": method,
                "params": params,
                "sent_monotonic": sent_at,
            }
            records.append(record)
            pending[message_id] = record
            self.ws.send(json.dumps({"id": message_id, "method": method, "params": params}))

        deadline = time.monotonic() + timeout
        while pending and time.monotonic() < deadline:
            message = self._recv_one(min(1.0, max(0.05, deadline - time.monotonic())))
            if message is None or "id" not in message:
                continue
            response_id = int(message["id"])
            record = pending.pop(response_id, None)
            if record is not None:
                record["acknowledged_monotonic"] = time.perf_counter()
                if "error" in message:
                    record["error"] = message["error"]
                else:
                    record["result"] = message.get("result", {})
            elif response_id in self.internal_command_ids:
                self.internal_command_ids.discard(response_id)
            else:
                self.responses[response_id] = message
        if pending:
            missing = [{"id": message_id, "method": record["method"]}
                       for message_id, record in pending.items()]
            batch_record["missing_acknowledgements"] = missing
            raise TimeoutError(f"CDP Input sequence did not acknowledge all commands: {missing}")
        failures = [{"method": record["method"], "error": record["error"]}
                    for record in records if "error" in record]
        if failures:
            batch_record["failures"] = failures
            raise AcceptanceError(f"CDP Input sequence failed: {failures}")
        batch_record["completed_monotonic"] = time.perf_counter()
        return records

    def diagnostic_events(self, start_index: int = 0) -> list[dict[str, Any]]:
        """Return reviewable navigation/runtime/network evidence for this page."""
        relevant_methods = {
            "Runtime.exceptionThrown", "Runtime.consoleAPICalled",
            "Runtime.executionContextCreated", "Runtime.executionContextDestroyed",
            "Runtime.executionContextsCleared", "Debugger.scriptParsed",
            "Page.frameNavigated", "Page.navigatedWithinDocument",
            "Page.frameStartedLoading", "Page.frameStoppedLoading",
            "Page.domContentEventFired", "Page.loadEventFired", "Page.lifecycleEvent",
        }
        records: list[dict[str, Any]] = []

        def url_record(value: str) -> dict[str, Any]:
            parsed = urllib.parse.urlsplit(value)
            return {
                "scheme": parsed.scheme,
                "netloc": parsed.netloc,
                "path": parsed.path,
                "fragment": parsed.fragment,
                "query_keys": sorted(urllib.parse.parse_qs(parsed.query, keep_blank_values=True)),
            }

        start = max(0, start_index)
        for index, event in enumerate(self.events[start:], start=start):
            method = event.get("method")
            params = event.get("params", {})
            record: dict[str, Any] | None = None
            if method in relevant_methods:
                if method == "Page.frameNavigated":
                    frame = params.get("frame", {})
                    record = {"event_index": index, "method": method, "params": {
                        key: frame.get(key) for key in (
                            "id", "parentId", "loaderId", "url", "securityOrigin", "mimeType",
                        ) if key in frame
                    }}
                elif method == "Runtime.executionContextCreated":
                    context = params.get("context", {})
                    aux = context.get("auxData", {})
                    record = {"event_index": index, "method": method, "params": {
                        key: context.get(key) for key in ("id", "uniqueId", "origin", "name", "type")
                        if key in context
                    }}
                    record["params"]["auxData"] = {
                        key: aux.get(key) for key in ("frameId", "isDefault", "type") if key in aux
                    }
                elif method == "Runtime.executionContextDestroyed":
                    record = {"event_index": index, "method": method, "params": {
                        key: params.get(key) for key in ("executionContextId", "executionContextUniqueId")
                        if key in params
                    }}
                elif method == "Runtime.executionContextsCleared":
                    record = {"event_index": index, "method": method, "params": {}}
                elif method == "Debugger.scriptParsed":
                    script_url = str(params.get("url", ""))
                    parsed = urllib.parse.urlsplit(script_url)
                    if (parsed.scheme == "http" and parsed.netloc == self.allowed_origin_host
                            and parsed.path.startswith("/static/app/assets/") and parsed.path.endswith(".js")):
                        record = {"event_index": index, "method": method, "params": {
                            key: params.get(key) for key in (
                                "scriptId", "executionContextId", "hash", "startLine", "startColumn",
                                "endLine", "endColumn",
                            ) if key in params
                        }}
                        record["params"]["url"] = url_record(script_url)
                else:
                    record = {"event_index": index, "method": method, "params": params}
            elif method == "Network.requestWillBeSent":
                request = params.get("request", {})
                url = str(request.get("url", ""))
                parsed = urllib.parse.urlsplit(url)
                resource_type = params.get("type")
                if resource_type == "Document" or parsed.path.startswith(("/api/", "/static/app/")):
                    record = {"event_index": index, "method": method, "params": {
                        "requestId": params.get("requestId"),
                        "loaderId": params.get("loaderId"),
                        "documentURL": url_record(str(params.get("documentURL", ""))),
                        "type": resource_type,
                        "timestamp": params.get("timestamp"),
                        "request": {"url": url_record(url), "method": request.get("method")},
                    }}
            elif method == "Network.responseReceived":
                response = params.get("response", {})
                url = str(response.get("url", ""))
                parsed = urllib.parse.urlsplit(url)
                resource_type = params.get("type")
                if resource_type == "Document" or parsed.path.startswith(("/api/", "/static/app/")):
                    record = {"event_index": index, "method": method, "params": {
                        "requestId": params.get("requestId"),
                        "loaderId": params.get("loaderId"),
                        "type": resource_type,
                        "timestamp": params.get("timestamp"),
                        "response": {
                            "url": url_record(url), "status": response.get("status"),
                            "protocol": response.get("protocol"), "mimeType": response.get("mimeType"),
                            "fromDiskCache": response.get("fromDiskCache"),
                            "fromServiceWorker": response.get("fromServiceWorker"),
                            "encodedDataLength": response.get("encodedDataLength"),
                        },
                    }}
            elif method in {"Network.loadingFinished", "Network.loadingFailed"}:
                request_id = str(params.get("requestId", ""))
                entry = self.network.get(request_id, {})
                parsed = urllib.parse.urlsplit(str(entry.get("url", "")))
                if parsed.path.startswith(("/api/", "/static/app/")) or entry.get("type") == "Document":
                    record = {"event_index": index, "method": method, "params": params}
            if record is not None:
                records.append(record)
        return records

    def evaluate(self, expression: str, *, timeout: float = 20.0) -> Any:
        result = self.command("Runtime.evaluate", {"expression": expression, "awaitPromise": True,
                                                    "returnByValue": True, "userGesture": True}, timeout=timeout)
        if result.get("exceptionDetails"):
            raise AcceptanceError(f"browser expression failed: {result['exceptionDetails']}")
        remote = result.get("result", {})
        if remote.get("type") == "undefined":
            return None
        return remote.get("value")

    def wait_for(self, expression: str, *, timeout: float = 45.0, interval: float = 0.25) -> Any:
        deadline = time.monotonic() + timeout
        last = None
        while time.monotonic() < deadline:
            last = self.evaluate(expression, timeout=5)
            if last:
                return last
            time.sleep(interval)
        raise TimeoutError(f"browser condition timed out: {expression}; last={last!r}")

    def screenshot(self, name: str) -> dict[str, Any]:
        result = self.command("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": False})
        raw = base64.b64decode(result["data"])
        path = self.record_dir / "screenshots" / f"{name}.png"
        write_stream_file(path, raw)
        return {"path": str(path), "sha256": hashlib.sha256(raw).hexdigest().upper(), "bytes": len(raw)}

    def _click_candidate(self, target_expression: str, description: str) -> bool:
        self.evaluate(
            "(()=>{const target=" + target_expression + ";if(target)target.scrollIntoView({block:'center',inline:'center',behavior:'instant'});return !!target})()"
        )
        hit = None
        stable_samples = 0
        previous_rect: tuple[float, float, float, float] | None = None
        deadline = time.monotonic() + 2.5
        while time.monotonic() < deadline:
            hit = self.evaluate(
                "(()=>{const target=" + target_expression + ";if(!target)return {target_present:false};"
                "const r=target.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,"
                "hit=document.elementFromPoint(x,y),style=getComputedStyle(target);"
                "const describe=e=>e?{tag:e.tagName,class_name:String(e.className?.baseVal??e.className??''),"
                "outer_html:String(e.outerHTML??'').slice(0,1200)}:null;"
                "return {target_present:true,visible:r.width>0&&r.height>0&&r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight"
                "&&style.display!=='none'&&style.visibility!=='hidden'&&Number(style.opacity)!==0,enabled:target.disabled!==true,"
                "rect:{left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height},x,y,"
                "viewport:{inner_width:innerWidth,inner_height:innerHeight,scroll_x:scrollX,scroll_y:scrollY},"
                "target:describe(target),hit:describe(hit),hit_matches_target:!!hit&&(hit===target||target.contains(hit))}})()"
            )
            rect = hit.get("rect") if hit else None
            current_rect = tuple(float(rect[key]) for key in ("left", "top", "width", "height")) if rect else None
            accepted_now = bool(hit and hit.get("target_present") and hit.get("visible") and hit.get("enabled")
                                and hit.get("hit_matches_target"))
            if accepted_now and current_rect is not None and previous_rect is not None and all(
                    abs(left - right) <= 0.5 for left, right in zip(current_rect, previous_rect)):
                stable_samples += 1
            else:
                stable_samples = 0
            previous_rect = current_rect
            if accepted_now and stable_samples >= 2:
                break
            time.sleep(0.06)
        record: dict[str, Any] = {"kind": "selector_click", "target": description, **(hit or {}),
                                  "geometry_stable_samples": stable_samples + 1,
                                  "stability_wait_seconds_max": 2.5}
        accepted = bool(hit and hit.get("target_present") and hit.get("visible") and hit.get("enabled")
                        and hit.get("hit_matches_target") and stable_samples >= 2)
        if not accepted:
            screenshot = self.screenshot(f"pointer-blocked-{len(self.pointer_interactions) + 1:04d}")
            record["screenshot"] = screenshot
            record["dispatched"] = False
            self.pointer_interactions.append(record)
            return False
        self.command("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": hit["x"], "y": hit["y"], "buttons": 0})
        self.command("Input.dispatchMouseEvent", {"type": "mousePressed", "x": hit["x"], "y": hit["y"],
                                                   "button": "left", "buttons": 1, "clickCount": 1})
        self.command("Input.dispatchMouseEvent", {"type": "mouseReleased", "x": hit["x"], "y": hit["y"],
                                                   "button": "left", "buttons": 0, "clickCount": 1})
        record["dispatched"] = True
        self.pointer_interactions.append(record)
        return True

    def click(self, selector: str) -> bool:
        return self._click_candidate(f"document.querySelector({json.dumps(selector)})", selector)

    def click_text(self, selector: str, text: str) -> bool:
        expression = (f"[...document.querySelectorAll({json.dumps(selector)})]"
                      f".find(x=>x.innerText.includes({json.dumps(text)}))")
        return self._click_candidate(expression, f"{selector} text={text}")

    def click_at(self, x: float, y: float, *, expected_selector: str | None = None,
                 screenshot_on_miss: bool = False) -> bool:
        expected = f"document.querySelector({json.dumps(expected_selector)})" if expected_selector else "null"
        hit = None
        stable_samples = 0
        deadline = time.monotonic() + 1.0
        while time.monotonic() < deadline:
            hit = self.evaluate(
                f"(()=>{{const x={x!r},y={y!r},expected={expected},target=document.elementFromPoint(x,y);"
                "const r=expected?.getBoundingClientRect();const describe=e=>e?{tag:e.tagName,"
                "class_name:String(e.className?.baseVal??e.className??''),outer_html:String(e.outerHTML??'').slice(0,1200)}:null;"
                "return {x,y,expected_selector:" + json.dumps(expected_selector) + ",in_viewport:x>=0&&y>=0&&x<innerWidth&&y<innerHeight,"
                "viewport:{inner_width:innerWidth,inner_height:innerHeight,scroll_x:scrollX,scroll_y:scrollY},"
                "expected_rect:r?{left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height}:null,"
                "hit:describe(target),expected:describe(expected),hit_matches_target:!expected||!!target&&(target===expected||expected.contains(target))}})()"
            )
            accepted_now = bool(hit and hit.get("in_viewport") and hit.get("hit_matches_target"))
            stable_samples = stable_samples + 1 if accepted_now else 0
            if stable_samples >= 2:
                break
            time.sleep(0.05)
        record: dict[str, Any] = {"kind": "coordinate_click", **(hit or {}),
                                  "unobscured_hit_samples": stable_samples,
                                  "stability_wait_seconds_max": 1.0}
        accepted = bool(hit and hit.get("in_viewport") and hit.get("hit_matches_target") and stable_samples >= 2)
        if not accepted:
            if screenshot_on_miss:
                record["screenshot"] = self.screenshot(f"pointer-blocked-{len(self.pointer_interactions) + 1:04d}")
            record["dispatched"] = False
            self.pointer_interactions.append(record)
            return False
        self.command("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": x, "y": y, "buttons": 0})
        self.command("Input.dispatchMouseEvent", {"type": "mousePressed", "x": x, "y": y,
                                                   "button": "left", "buttons": 1, "clickCount": 1})
        self.command("Input.dispatchMouseEvent", {"type": "mouseReleased", "x": x, "y": y,
                                                   "button": "left", "buttons": 0, "clickCount": 1})
        record["dispatched"] = True
        self.pointer_interactions.append(record)
        return True

    def click_at_immediate(self, x: float, y: float, *, expected_selector: str) -> bool:
        """Hit-check once at the supplied point, then dispatch without a stability delay."""
        hit_test = IMMEDIATE_COORDINATE_HIT_TEST_JS.replace("__X__", repr(x)).replace(
            "__Y__", repr(y)
        ).replace("__EXPECTED_SELECTOR__", json.dumps(expected_selector))
        hit = self.evaluate(hit_test)
        record: dict[str, Any] = {"kind": "immediate_coordinate_click", **(hit or {}),
                                  "verification_samples": 1,
                                  "stability_wait_seconds": 0.0,
                                  "verification_stage": "single fresh hit-test immediately before dispatch"}
        accepted = bool(hit and hit.get("in_viewport") and hit.get("expected_enabled")
                        and hit.get("hit_matches_target"))
        if not accepted:
            record["dispatched"] = False
            record["screenshot"] = self.screenshot(
                f"pointer-blocked-{len(self.pointer_interactions) + 1:04d}"
            )
            self.pointer_interactions.append(record)
            return False
        self.command("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": x, "y": y, "buttons": 0})
        self.command("Input.dispatchMouseEvent", {"type": "mousePressed", "x": x, "y": y,
                                                   "button": "left", "buttons": 1, "clickCount": 1})
        self.command("Input.dispatchMouseEvent", {"type": "mouseReleased", "x": x, "y": y,
                                                   "button": "left", "buttons": 0, "clickCount": 1})
        record["dispatched"] = True
        self.pointer_interactions.append(record)
        return True

    def replace_input(self, selector: str, value: str) -> bool:
        if not self.click(selector):
            return False
        read_value = (
            f"(()=>{{const e=document.querySelector({json.dumps(selector)});return e?{{active:document.activeElement===e,"
            "editable:('value' in e)||e.isContentEditable,value:('value' in e)?e.value:(e.isContentEditable?e.textContent:null)}:null})()"
        )
        state = self.evaluate(read_value)
        record: dict[str, Any] = {"selector": selector, "requested_value": value, "focused_before_clear": bool(state and state.get("active")),
                                  "value_before": state.get("value") if state else None}
        if not state or not state.get("active") or not state.get("editable"):
            record["error"] = "target did not receive focus or is not an editable input"
            record["screenshot"] = self.screenshot(f"input-not-focused-{len(self.input_interactions) + 1:04d}")
            self.input_interactions.append(record)
            raise AcceptanceError(record["error"])
        self.command("Input.dispatchKeyEvent", {"type": "keyDown", "key": "Control", "code": "ControlLeft",
                                                 "windowsVirtualKeyCode": 17, "nativeVirtualKeyCode": 17, "modifiers": 2})
        self.command("Input.dispatchKeyEvent", {"type": "keyDown", "key": "a", "code": "KeyA",
                                                 "windowsVirtualKeyCode": 65, "nativeVirtualKeyCode": 65, "modifiers": 2})
        self.command("Input.dispatchKeyEvent", {"type": "keyUp", "key": "a", "code": "KeyA",
                                                 "windowsVirtualKeyCode": 65, "nativeVirtualKeyCode": 65, "modifiers": 2})
        self.command("Input.dispatchKeyEvent", {"type": "keyUp", "key": "Control", "code": "ControlLeft",
                                                 "windowsVirtualKeyCode": 17, "nativeVirtualKeyCode": 17})
        self.command("Input.dispatchKeyEvent", {"type": "keyDown", "key": "Backspace", "code": "Backspace",
                                                 "windowsVirtualKeyCode": 8, "nativeVirtualKeyCode": 8})
        self.command("Input.dispatchKeyEvent", {"type": "keyUp", "key": "Backspace", "code": "Backspace",
                                                 "windowsVirtualKeyCode": 8, "nativeVirtualKeyCode": 8})
        cleared = self.evaluate(read_value)
        record["value_after_clear"] = cleared.get("value") if cleared else None
        record["focused_after_clear"] = bool(cleared and cleared.get("active"))
        if not cleared or not cleared.get("active") or cleared.get("value") != "":
            record["error"] = "real Ctrl+A/Backspace did not leave the focused input empty"
            record["screenshot"] = self.screenshot(f"input-not-cleared-{len(self.input_interactions) + 1:04d}")
            self.input_interactions.append(record)
            raise AcceptanceError(record["error"])
        if value:
            self.command("Input.insertText", {"text": value})
        final_state = self.evaluate(read_value)
        record["value_after_insert"] = final_state.get("value") if final_state else None
        record["focused_after_insert"] = bool(final_state and final_state.get("active"))
        record["value_verified"] = bool(final_state and final_state.get("active") and final_state.get("value") == value)
        self.input_interactions.append(record)
        if not record["value_verified"]:
            record["error"] = "CDP text insertion did not produce the requested DOM value"
            record["screenshot"] = self.screenshot(f"input-value-mismatch-{len(self.input_interactions):04d}")
            raise AcceptanceError(record["error"])
        return True

    def drag_canvas(self, dx: float = 42, dy: float = 19) -> bool:
        point = self.evaluate("""(()=>{
          const dx=__DX__,dy=__DY__;
          const canvas=document.querySelector('.galaxy-scene canvas');
          if(!canvas)return {canvas_present:false};
          const r=canvas.getBoundingClientRect();
          const points=[];
          for(let row=1;row<=5;row++)for(let col=1;col<=5;col++){
            const x=r.left+r.width*col/6,y=r.top+r.height*row/6;
            const hit=document.elementFromPoint(x,y);
            const endHit=document.elementFromPoint(x+dx,y+dy);
            if(hit===canvas&&endHit===canvas)points.push({x,y,end_x:x+dx,end_y:y+dy});
          }
          points.sort((a,b)=>Math.hypot(a.x-(r.left+r.width/2),a.y-(r.top+r.height/2))-
                            Math.hypot(b.x-(r.left+r.width/2),b.y-(r.top+r.height/2)));
          const describe=e=>e?{tag:e.tagName,class_name:String(e.className?.baseVal??e.className??''),
            outer_html:String(e.outerHTML??'').slice(0,1200)}:null;
          const p=points[0]||null;
          return {canvas_present:true,canvas_rect:{left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height},
            candidate_count:points.length,point:p,hit:p?describe(document.elementFromPoint(p.x,p.y)):null,
            end_hit:p?describe(document.elementFromPoint(p.end_x,p.end_y)):null,
            viewport:{inner_width:innerWidth,inner_height:innerHeight,scroll_x:scrollX,scroll_y:scrollY}};
        })()""".replace("__DX__", repr(dx)).replace("__DY__", repr(dy)))
        record: dict[str, Any] = {"kind": "canvas_drag", **(point or {})}
        if not point or not point.get("point"):
            record["dispatched"] = False
            record["screenshot"] = self.screenshot(f"pointer-blocked-{len(self.pointer_interactions) + 1:04d}")
            self.pointer_interactions.append(record)
            return False
        x, y = float(point["point"]["x"]), float(point["point"]["y"])
        end_x, end_y = float(point["point"]["end_x"]), float(point["point"]["end_y"])
        self.command("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": x, "y": y, "buttons": 0})
        self.command("Input.dispatchMouseEvent", {"type": "mousePressed", "x": x, "y": y,
                                                   "button": "left", "buttons": 1, "clickCount": 1})
        self.command("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": end_x, "y": end_y,
                                                   "button": "left", "buttons": 1, "clickCount": 1})
        self.command("Input.dispatchMouseEvent", {"type": "mouseReleased", "x": end_x, "y": end_y,
                                                   "button": "left", "buttons": 0, "clickCount": 1})
        record["dispatched"] = True
        self.pointer_interactions.append(record)
        return True

    def collect_galaxy_api_bodies(self) -> dict[str, Any]:
        summary: dict[str, Any] = {"concept_items": 0, "link_items": 0,
                                   "concept_page_sizes": [], "link_page_sizes": [],
                                   "unique_concept_ids": set(), "unique_link_ids": set(),
                                   "overview_snapshots": [], "overview_totals": [], "response_errors": []}
        for request_id, entry in list(self.network.items()):
            url = entry.get("url", "")
            if request_id in self.read_response_ids or not entry.get("loading_finished_timestamp"):
                continue
            if not (f"{API_PREFIX}/concepts" in url or f"{API_PREFIX}/links" in url
                    or f"{API_PREFIX}/overview" in url):
                continue
            self.read_response_ids.add(request_id)
            try:
                result = self.command("Network.getResponseBody", {"requestId": request_id}, timeout=10)
                raw = base64.b64decode(result["body"]) if result.get("base64Encoded") else result.get("body", "").encode("utf-8")
                body = json.loads(raw.decode("utf-8"))
                items = body.get("data", {}).get("items", [])
                if urllib.parse.urlparse(url).path == f"{API_PREFIX}/overview":
                    snapshot = body.get("data", {}).get("snapshot", {})
                    summary["overview_snapshots"].append({
                        "db_uuid": snapshot.get("db_uuid"),
                        "semantic_revision": snapshot.get("semantic_revision"),
                        "snapshot_token_present": bool(snapshot.get("token")),
                    })
                    summary["overview_totals"].append(body.get("data", {}).get("totals", {}))
                elif f"{API_PREFIX}/concepts" in url and "/concepts/" not in url:
                    summary["concept_items"] += len(items)
                    summary["concept_page_sizes"].append(len(items))
                    summary["unique_concept_ids"].update(str(item.get("id")) for item in items if item.get("id") is not None)
                else:
                    summary["link_items"] += len(items)
                    summary["link_page_sizes"].append(len(items))
                    summary["unique_link_ids"].update(str(item.get("id")) for item in items if item.get("id") is not None)
            except Exception as exc:
                summary["response_errors"].append({"request_id": request_id, "url": url,
                                                    "exception": f"{type(exc).__name__}: {exc}"})
        summary["unique_concept_ids"] = sorted(summary["unique_concept_ids"])
        summary["unique_link_ids"] = sorted(summary["unique_link_ids"])
        return summary


def percentile(values: Iterable[float], quantile: float) -> float | None:
    ordered = sorted(float(value) for value in values)
    if not ordered:
        return None
    index = max(0, min(len(ordered) - 1, int((len(ordered) - 1) * quantile + 0.5)))
    return round(ordered[index], 3)


def _copy_owned_static(source: Path, server_base: Path) -> dict[str, Any]:
    target = server_base / "static" / "app"
    if target.exists():
        raise AcceptanceError("owned static target already exists")
    if not (source / "index.html").is_file():
        raise AcceptanceError("production build index is missing")
    shutil.copytree(source, target)
    source_hash = tree_sha256(source)
    target_hash = tree_sha256(target)
    if source_hash != target_hash:
        raise AcceptanceError("static bundle byte tree differs after owned copy")
    return {"source": str(source), "copy": str(target), "source_tree_sha256": source_hash,
            "copy_tree_sha256": target_hash, "files": len(tree_manifest(target))}


def _start_server(paths: OwnedPaths, db_path: Path, static_base: Path, port: int,
                  raw_dir: Path) -> tuple[subprocess.Popen[bytes], dict[str, Any]]:
    command = [sys.executable, "-I", str(Path(__file__).resolve()), "--serve-worker",
               "--root", str(paths.root), "--database", str(db_path),
               "--static-base", str(static_base), "--port", str(port)]
    stdout_path = raw_dir / f"server-{port}.stdout.bin"
    stderr_path = raw_dir / f"server-{port}.stderr.bin"
    stdout_stream = stdout_path.open("wb")
    stderr_stream = stderr_path.open("wb")
    flags = getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0)
    proc = subprocess.Popen(command, cwd=REPO_ROOT, env=minimal_child_env(database_path=db_path, runtime_root=paths.runtime),
                            stdin=subprocess.DEVNULL, stdout=stdout_stream, stderr=stderr_stream,
                            shell=False, creationflags=flags)
    return proc, {"command": command, "pid": proc.pid, "started_at_utc": utc_now(),
                  "stdout_path": str(stdout_path), "stderr_path": str(stderr_path)}


def _await_server(http: LocalHttp, process: subprocess.Popen[bytes]) -> None:
    deadline = time.monotonic() + SERVER_READY_TIMEOUT_SECONDS
    last: str | None = None
    while time.monotonic() < deadline:
        if process.poll() is not None:
            raise AcceptanceError(f"owned app process exited before ready: {process.returncode}")
        try:
            observation, _ = http.request("GET", "/", timeout=2, label="server-ready")
            if observation.status == 200:
                return
            last = str(observation.status)
        except OSError as exc:
            last = f"{type(exc).__name__}: {exc}"
        time.sleep(0.2)
    raise TimeoutError(f"owned app server did not become ready within {SERVER_READY_TIMEOUT_SECONDS}s: {last}")


def _seed_owned_dataset(paths: OwnedPaths, size: int, label: str) -> tuple[Path, dict[str, Any], dict[str, Any]]:
    database = paths.runtime / "databases" / f"{label}.sqlite"
    database.parent.mkdir(parents=True, exist_ok=True)
    command = [sys.executable, "-I", str(Path(__file__).resolve()), "--seed-worker",
               "--root", str(paths.root), "--database", str(database), "--size", str(size)]
    run = run_process(command, cwd=REPO_ROOT,
                      env=minimal_child_env(database_path=database, runtime_root=paths.runtime),
                      stdout_path=paths.raw / f"{label}.stdout.bin", stderr_path=paths.raw / f"{label}.stderr.bin",
                      timeout=MAX_PROCESS_SECONDS)
    if run.get("exit_code") != 0 or run.get("timed_out"):
        raise AcceptanceError(f"owned dataset seed failed: {label}")
    lines = (paths.raw / f"{label}.stdout.bin").read_text(encoding="utf-8", errors="replace").splitlines()
    return database, json.loads(lines[-1])["seed"], run


def _cross_database_conflict(ctx: "AcceptanceRun", token: str) -> dict[str, Any]:
    database, seed, seed_run = _seed_owned_dataset(ctx.paths, 500, "cross-database")
    port = _select_port()
    process, server_run = _start_server(ctx.paths, database, ctx.static_base, port, ctx.paths.raw)
    http = LocalHttp("127.0.0.1", port, ctx.paths.raw)
    response = None
    try:
        _await_server(http, process)
        response, _ = http.request(
            "GET", f"{API_PREFIX}/concepts?" + urllib.parse.urlencode({"snapshot_token": token}),
            label="conflict-cross-database",
        )
        ctx.extra_http_observations.extend(http.observations)
    finally:
        stop_record = _stop_process(process)
        ctx.paths.verify()
    if response is None:
        raise AcceptanceError("cross-database HTTP request did not complete")
    return {"status": response.status, "seed": seed, "seed_process": seed_run,
            "server": server_run, "server_stop": stop_record, "http": http.observations}


def _stop_process(process: subprocess.Popen[bytes] | None, *, timeout: float = 12.0) -> dict[str, Any]:
    if process is None:
        return {"pid": None, "already_exited": True}
    result: dict[str, Any] = {"pid": process.pid, "exit_before_stop": process.poll()}
    psutil_module = None
    owned_descendants: list[dict[str, Any]] = []
    if process.poll() is None:
        try:
            import psutil as psutil_module

            root_process = psutil_module.Process(process.pid)
            root_created = root_process.create_time()
            if process.poll() is None and root_process.is_running():
                for child in root_process.children(recursive=True):
                    try:
                        owned_descendants.append({
                            "pid": child.pid,
                            "created_at": child.create_time(),
                            "name": child.name(),
                        })
                    except psutil_module.Error as exc:
                        result.setdefault("descendant_capture_errors", []).append(
                            f"{type(exc).__name__}: {exc}")
            result["root_process_identity"] = {"pid": process.pid, "created_at": root_created}
        except Exception as exc:
            result["descendant_capture_error"] = f"{type(exc).__name__}: {exc}"
        result["owned_descendants_captured"] = owned_descendants

        # Terminate only descendant identities captured under this live Popen
        # root. Reopening each PID and matching its creation time prevents a
        # reused PID from being mistaken for one of this run's children.
        descendant_processes = []
        if psutil_module is not None:
            for identity in reversed(owned_descendants):
                try:
                    child = psutil_module.Process(identity["pid"])
                    if abs(child.create_time() - identity["created_at"]) > 0.001:
                        result.setdefault("descendant_cleanup", []).append({
                            **identity, "status": "skipped_pid_reused"})
                        continue
                    if child.is_running():
                        child.terminate()
                        descendant_processes.append((identity, child))
                    else:
                        result.setdefault("descendant_cleanup", []).append({
                            **identity, "status": "already_exited"})
                except psutil_module.NoSuchProcess:
                    result.setdefault("descendant_cleanup", []).append({
                        **identity, "status": "already_exited"})
                except psutil_module.Error as exc:
                    result.setdefault("descendant_cleanup", []).append({
                        **identity, "status": "terminate_error",
                        "error": f"{type(exc).__name__}: {exc}"})
        process.terminate()
        try:
            result["exit_code"] = process.wait(timeout=timeout)
        except subprocess.TimeoutExpired:
            process.kill()
            result["exit_code"] = process.wait(timeout=5)
            result["forced_kill"] = True
        if psutil_module is not None and descendant_processes:
            _, alive = psutil_module.wait_procs(
                [child for _, child in descendant_processes], timeout=min(timeout, 5.0))
            for identity, child in descendant_processes:
                try:
                    if child in alive and child.is_running():
                        if abs(child.create_time() - identity["created_at"]) > 0.001:
                            status = "skipped_pid_reused_before_kill"
                        else:
                            child.kill()
                            try:
                                child.wait(timeout=3)
                            except psutil_module.TimeoutExpired:
                                pass
                            status = "killed_after_terminate_timeout"
                    else:
                        status = "terminated"
                    result.setdefault("descendant_cleanup", []).append({**identity, "status": status})
                except psutil_module.NoSuchProcess:
                    result.setdefault("descendant_cleanup", []).append({
                        **identity, "status": "exited_during_cleanup"})
                except psutil_module.Error as exc:
                    result.setdefault("descendant_cleanup", []).append({
                        **identity, "status": "cleanup_error",
                        "error": f"{type(exc).__name__}: {exc}"})
    else:
        result["exit_code"] = process.returncode
        result["descendant_cleanup"] = "not_attempted_root_already_exited"
    return result


def _find_edge() -> Path:
    if EDGE_EXE.is_file():
        return EDGE_EXE
    raise AcceptanceError(f"Edge executable not found at the previously checked path: {EDGE_EXE}")


def _start_edge(paths: OwnedPaths, app_port: int, raw_dir: Path) -> tuple[subprocess.Popen[bytes], Path, dict[str, Any]]:
    executable = _find_edge()
    profile = paths.runtime / "edge-profiles" / f"profile-{app_port}"
    profile.mkdir(parents=True)
    assert_plain_chain(profile, stop_at=paths.root)
    command = [str(executable), "--headless=new", "--no-first-run",
               "--no-default-browser-check", "--disable-background-networking", "--disable-sync",
               "--disable-component-update", "--disable-features=OptimizationGuideModelDownloading,MediaRouter",
               "--disable-extensions", "--disable-popup-blocking", "--remote-allow-origins=*",
               "--remote-debugging-port=0", f"--user-data-dir={profile}",
               "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
               "about:blank"]
    stdout_path = raw_dir / "edge.stdout.bin"
    stderr_path = raw_dir / "edge.stderr.bin"
    stdout_stream = stdout_path.open("wb")
    stderr_stream = stderr_path.open("wb")
    proc = subprocess.Popen(command, cwd=paths.runtime, env=minimal_child_env(runtime_root=paths.runtime),
                            stdin=subprocess.DEVNULL, stdout=stdout_stream, stderr=stderr_stream,
                            shell=False, creationflags=getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0))
    return proc, profile, {"command": command, "pid": proc.pid, "started_at_utc": utc_now(),
                           "stdout_path": str(stdout_path), "stderr_path": str(stderr_path),
                           "initial_url": "about:blank",
                           "browser_version_sha256": sha256_file(executable)}


def _discover_cdp(profile: Path, edge_proc: subprocess.Popen[bytes]) -> tuple[int, str, str]:
    active_file = profile / "DevToolsActivePort"
    deadline = time.monotonic() + EDGE_READY_TIMEOUT_SECONDS
    while time.monotonic() < deadline:
        if edge_proc.poll() is not None:
            raise AcceptanceError(f"owned Edge exited before DevTools ready: {edge_proc.returncode}")
        if active_file.is_file():
            lines = active_file.read_text(encoding="ascii").splitlines()
            if len(lines) >= 2 and lines[0].isdigit():
                debug_port = int(lines[0])
                version = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{debug_port}/json/version", timeout=2).read())
                pages = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{debug_port}/json/list", timeout=2).read())
                target = next((page for page in pages if page.get("type") == "page"), None)
                if target and version.get("webSocketDebuggerUrl"):
                    return debug_port, target["webSocketDebuggerUrl"], version["webSocketDebuggerUrl"]
        time.sleep(0.2)
    raise TimeoutError("owned Edge did not create a CDP page target in time")


class Stage5HttpAndBrowserContracts(unittest.TestCase):
    """Actual HTTP/browser checks. Shared state is installed by AcceptanceRun."""

    ctx: "AcceptanceRun"

    def _require_galaxy_scene(self) -> None:
        cdp = self.ctx.cdp
        self._set_desktop_viewport(context="ui_test_entry")
        route = str(cdp.evaluate("location.hash || ''"))
        canvas_before = bool(cdp.evaluate("!!document.querySelector('.galaxy-scene canvas')"))
        try:
            before = cdp.evaluate("(()=>{const s=window.__stage5Lifecycle?.snapshot?.();return s?{draws:s.canvasDrawCalls,successes:s.successfulLayoutResponses}:null})()")
        except Exception:
            before = None
        before_draws = int(before.get("draws", 0)) if before else 0
        before_successes = int(before.get("successes", 0)) if before else 0
        route_changed = route.split("?", 1)[0] != "#/galaxy"
        if route_changed:
            cdp.evaluate("location.hash='#/galaxy'")
        cdp.wait_for("document.readyState === 'complete' && location.hash.startsWith('#/galaxy') "
                     "&& !!document.querySelector('.galaxy-scene canvas')", timeout=45)
        if route_changed or not canvas_before:
            cdp.wait_for(f"window.__stage5Lifecycle?.snapshot?.().canvasDrawCalls > {before_draws}", timeout=45)
            cdp.wait_for(f"window.__stage5Lifecycle?.snapshot?.().successfulLayoutResponses > {before_successes}", timeout=45)
        else:
            cdp.wait_for("window.__stage5Lifecycle?.snapshot?.().canvasDrawCalls > 0 "
                         "&& window.__stage5Lifecycle?.snapshot?.().successfulLayoutResponses > 0", timeout=45)
        self._close_galaxy_list_if_open()

    def _set_desktop_viewport(self, *, context: str, verify: bool = True) -> dict[str, Any]:
        cdp = self.ctx.cdp
        requested = {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False}
        cdp.command("Emulation.setDeviceMetricsOverride", requested)
        observed = cdp.evaluate("({innerWidth,innerHeight,devicePixelRatio})")
        record = {"context": context, "requested": requested, "observed": observed,
                  "clock_origin_note": "First-screen timing remains anchored to NavigationTiming.startTime; this viewport setup precedes navigation."}
        self.ctx.browser_instrumentation.setdefault("desktop_viewport_records", []).append(record)
        if verify:
            self.assertEqual((int(observed["innerWidth"]), int(observed["innerHeight"])), (1440, 900),
                             f"desktop viewport baseline was not applied: {record}")
        return record

    def _restore_desktop_viewport(self) -> None:
        with contextlib.suppress(Exception):
            self._set_desktop_viewport(context="ui_test_cleanup", verify=False)

    def _close_galaxy_list_if_open(self) -> None:
        cdp = self.ctx.cdp
        if cdp.evaluate("!!document.querySelector('.galaxy-list')"):
            self.assertTrue(cdp.click('button[aria-label="关闭列表"]'),
                            "the open accessible list must close through its visible control")
            cdp.wait_for("!document.querySelector('.galaxy-list')", timeout=15)

    def _restore_galaxy_scene(self) -> None:
        self._require_galaxy_scene()
        self._close_galaxy_list_if_open()

    def test_palette_and_report_use_paged_snapshot_consumers(self) -> None:
        ctx = self.ctx
        cdp = ctx.cdp
        self.addCleanup(self._restore_galaxy_scene)
        palette_result: dict[str, Any] = {"status": "in_progress", "network_attempts": []}
        ctx.consumer_functional["palette_recovery"] = palette_result

        def close_palette_dialog() -> None:
            dialog_before = bool(cdp.evaluate("!!document.querySelector('[role=dialog][aria-label=\"全局搜索\"]')"))
            if dialog_before:
                cdp.command("Input.dispatchKeyEvent", {"type": "keyDown", "key": "Escape", "code": "Escape",
                                                          "windowsVirtualKeyCode": 27, "nativeVirtualKeyCode": 27})
                cdp.command("Input.dispatchKeyEvent", {"type": "keyUp", "key": "Escape", "code": "Escape",
                                                          "windowsVirtualKeyCode": 27, "nativeVirtualKeyCode": 27})
                cdp.wait_for("!document.querySelector('[role=dialog][aria-label=\"全局搜索\"]')", timeout=10)
            palette_result["dialog_cleanup"] = {
                "dialog_was_open_at_cleanup": dialog_before,
                "dialog_closed": not bool(cdp.evaluate("!!document.querySelector('[role=dialog][aria-label=\"全局搜索\"]')")),
                "method": "real Escape key through CDP",
            }

        self.addCleanup(close_palette_dialog)
        reload_url = (f"http://127.0.0.1:{ctx.port}/static/app/index.html"
                      f"?stage5_palette_reload={uuid.uuid4().hex}#/galaxy")
        reload_network_before = set(cdp.network)
        reload_started = time.perf_counter()
        navigation = cdp.command("Page.navigate", {"url": reload_url}, timeout=30)
        palette_result["fresh_document_navigation"] = {
            "url_path": "/static/app/index.html", "query_keys": ["stage5_palette_reload"],
            "loader_id_present": bool(navigation.get("loaderId")), "error_text": navigation.get("errorText"),
            "elapsed_ms": round((time.perf_counter() - reload_started) * 1000, 3),
        }
        ctx.record_browser_phase("palette_fresh_document_navigation", network_before=reload_network_before,
                                 details=palette_result["fresh_document_navigation"])
        cdp.wait_for("document.readyState === 'complete' && !!document.querySelector('.galaxy-scene canvas')", timeout=60)
        cdp.wait_for("window.__stage5Lifecycle?.snapshot?.().canvasDrawCalls > 0", timeout=45)

        def path_query(entry: dict[str, Any]) -> tuple[str, dict[str, list[str]]]:
            parsed = urllib.parse.urlsplit(str(entry.get("url", "")))
            return parsed.path, urllib.parse.parse_qs(parsed.query, keep_blank_values=True)

        def browser_api_requests(path: str, after_ids: set[str], *, query: str | None = None) -> list[tuple[str, dict[str, Any]]]:
            matched = []
            for request_id, entry in cdp.network.items():
                if request_id in after_ids or entry.get("method") != "GET":
                    continue
                request_path, params = path_query(entry)
                if request_path != path or (query is not None and params.get("query") != [query]):
                    continue
                matched.append((request_id, entry))
            return matched

        def response_payload(request_id: str) -> dict[str, Any]:
            body = cdp.command("Network.getResponseBody", {"requestId": request_id}, timeout=10)
            raw = base64.b64decode(body["body"]) if body.get("base64Encoded") else body.get("body", "").encode("utf-8")
            return json.loads(raw.decode("utf-8"))

        def wait_for_request(predicate: Any, *, timeout: float, description: str) -> list[tuple[str, dict[str, Any]]]:
            deadline = time.monotonic() + timeout
            latest: list[tuple[str, dict[str, Any]]] = []
            while time.monotonic() < deadline:
                cdp.evaluate("document.readyState")
                latest = predicate()
                if latest:
                    return latest
                time.sleep(0.05)
            raise AssertionError(f"timed out waiting for browser request: {description}; observed={latest!r}")

        overview_path = f"{API_PREFIX}/overview"
        initial_overview = wait_for_request(
            lambda: [(request_id, entry) for request_id, entry in browser_api_requests(overview_path, reload_network_before)
                     if int(entry.get("status", 0)) == 200 and entry.get("loading_finished_timestamp") is not None],
            timeout=45, description="fresh-page GET overview 200",
        )[-1]
        initial_snapshot_envelope = response_payload(initial_overview[0])
        self.assertIs(initial_snapshot_envelope.get("ok"), True)
        initial_snapshot = initial_snapshot_envelope["data"]["snapshot"]
        self.assertTrue(initial_snapshot.get("token"))
        self.assertEqual(int(initial_snapshot_envelope["data"]["totals"]["stored_concepts"]), int(ctx.dataset["size"]))
        palette_result["fresh_snapshot"] = {
            "overview_request_id": initial_overview[0], "status": initial_overview[1].get("status"),
            "snapshot_token_sha256": hashlib.sha256(str(initial_snapshot["token"]).encode("ascii")).hexdigest().upper(),
            "stored_concepts": initial_snapshot_envelope["data"]["totals"]["stored_concepts"],
        }

        cdp.command("Input.dispatchKeyEvent", {"type": "keyDown", "key": "Control", "code": "ControlLeft",
                                                 "windowsVirtualKeyCode": 17, "nativeVirtualKeyCode": 17, "modifiers": 2})
        cdp.command("Input.dispatchKeyEvent", {"type": "keyDown", "key": "k", "code": "KeyK",
                                                 "windowsVirtualKeyCode": 75, "nativeVirtualKeyCode": 75, "modifiers": 2})
        cdp.command("Input.dispatchKeyEvent", {"type": "keyUp", "key": "k", "code": "KeyK",
                                                 "windowsVirtualKeyCode": 75, "nativeVirtualKeyCode": 75, "modifiers": 2})
        cdp.command("Input.dispatchKeyEvent", {"type": "keyUp", "key": "Control", "code": "ControlLeft",
                                                 "windowsVirtualKeyCode": 17, "nativeVirtualKeyCode": 17})
        cdp.wait_for("!!document.querySelector('[role=dialog][aria-label=\"全局搜索\"]')", timeout=20)

        search_path = f"{API_PREFIX}/search"
        palette_network_before = set(cdp.network)
        warmup_query = f"Stage 5 concept 000000 size {ctx.dataset['size']}"
        self.assertTrue(cdp.replace_input('input[aria-label="搜索"]', warmup_query))
        warmup_requests = wait_for_request(
            lambda: [(request_id, entry) for request_id, entry in browser_api_requests(search_path, palette_network_before, query=warmup_query)
                     if int(entry.get("status", 0)) == 200 and entry.get("loading_finished_timestamp") is not None],
            timeout=45, description="non-empty warm-up palette search 200 on the current snapshot",
        )
        cdp.wait_for(f"[...document.querySelectorAll('.palette__item')].some(e=>e.innerText.includes({json.dumps(warmup_query)}) && e.querySelector('.palette__kind')?.textContent?.trim()==='概念')", timeout=30)
        warmup_id, warmup_entry = warmup_requests[-1]
        _, warmup_params = path_query(warmup_entry)
        warmup_token = (warmup_params.get("snapshot_token") or [""])[0]
        self.assertTrue(warmup_token)
        warmup_body = cdp.command("Network.getResponseBody", {"requestId": warmup_id}, timeout=10)
        warmup_raw = base64.b64decode(warmup_body["body"]) if warmup_body.get("base64Encoded") else warmup_body.get("body", "").encode("utf-8")
        warmup_payload = json.loads(warmup_raw.decode("utf-8"))
        warmup_items = warmup_payload.get("data", {}).get("items", [])
        self.assertTrue(any(str(item.get("id")) == str(ctx.dataset["first_id"]) for item in warmup_items),
                        "warm-up palette query must show a real concept from the owned synthetic snapshot")
        initial_token = str(initial_snapshot["token"])
        self.assertEqual(warmup_token, initial_token, "warm-up query must use the fresh page snapshot")
        palette_result["warmup_search"] = {
            "request_id": warmup_id, "status": warmup_entry.get("status"), "query": warmup_query,
            "snapshot_token_sha256": hashlib.sha256(warmup_token.encode("ascii")).hexdigest().upper(),
            "returned_concept_ids": [str(item.get("id")) for item in warmup_items],
        }

        db_conn = sqlite3.connect(ctx.db_path)
        try:
            before_revision = db_conn.execute(
                "SELECT data_revision FROM knowledge_db_metadata WHERE singleton_id=1"
            ).fetchone()
            self.assertIsNotNone(before_revision)
            changed = db_conn.execute(
                "UPDATE concepts SET summary=coalesce(summary,'') || ? WHERE id=?",
                (f" stage5-palette-recovery-{uuid.uuid4().hex}", str(ctx.dataset["first_id"])),
            ).rowcount
            db_conn.commit()
            after_revision = db_conn.execute(
                "SELECT data_revision FROM knowledge_db_metadata WHERE singleton_id=1"
            ).fetchone()
        finally:
            db_conn.close()
        self.assertEqual(changed, 1)
        self.assertIsNotNone(after_revision)
        self.assertGreater(int(after_revision[0]), int(before_revision[0]))
        palette_result["owned_fixture_revision_change"] = {
            "concept_id": str(ctx.dataset["first_id"]), "data_revision_before": int(before_revision[0]),
            "data_revision_after": int(after_revision[0]), "rows_changed": changed,
            "scope": "direct controlled update in this run's synthetic SQLite fixture only",
        }

        remote_alias = str(ctx.dataset["remote_alias"])
        selected_label = f"Stage 5 concept {int(ctx.dataset['size']) - 1:06d} size {ctx.dataset['size']}"
        alias_network_before = set(cdp.network)
        self.assertTrue(cdp.replace_input('input[aria-label="搜索"]', remote_alias))
        ctx.record_browser_phase("palette_stale_alias_search_entered", network_before=alias_network_before,
                                 details={"query": remote_alias,
                                          "old_token_sha256": hashlib.sha256(warmup_token.encode("ascii")).hexdigest().upper(),
                                          "fixture_revision": palette_result["owned_fixture_revision_change"]})

        def alias_requests() -> list[tuple[str, dict[str, Any]]]:
            return browser_api_requests(search_path, alias_network_before, query=remote_alias)

        def request_record(request_id: str, entry: dict[str, Any]) -> dict[str, Any]:
            request_path, params = path_query(entry)
            token = (params.get("snapshot_token") or [""])[0]
            return {"request_id": request_id, "path": request_path, "query": (params.get("query") or [None])[0],
                    "snapshot_token_sha256": hashlib.sha256(token.encode("ascii")).hexdigest().upper() if token else None,
                    "status": entry.get("status"), "observed_monotonic": entry.get("observed_monotonic"),
                    "loading_finished": entry.get("loading_finished_timestamp") is not None}

        recovered: list[tuple[Any, ...]] = []
        deadline = time.monotonic() + 90
        while time.monotonic() < deadline:
            cdp.evaluate("document.readyState")
            requests = alias_requests()
            palette_result["network_attempts"] = [request_record(request_id, entry) for request_id, entry in requests]
            stale = [(rid, entry) for rid, entry in requests
                     if int(entry.get("status", 0)) == 409 and entry.get("loading_finished_timestamp") is not None]
            if stale:
                stale_id, stale_entry = stale[0]
                stale_observed = float(stale_entry.get("observed_monotonic", 0))
                refreshed_overviews = [(rid, entry) for rid, entry in browser_api_requests(overview_path, alias_network_before)
                                       if int(entry.get("status", 0)) == 200
                                       and entry.get("loading_finished_timestamp") is not None
                                        and float(entry.get("observed_monotonic", 0)) > stale_observed]
                retries = [(rid, entry) for rid, entry in requests
                           if int(entry.get("status", 0)) == 200 and entry.get("loading_finished_timestamp") is not None
                           and float(entry.get("observed_monotonic", 0)) > stale_observed]
                for overview_id, overview_entry in refreshed_overviews:
                    overview_payload = response_payload(overview_id)
                    refreshed_token = str(overview_payload.get("data", {}).get("snapshot", {}).get("token", ""))
                    for retry_id, retry_entry in retries:
                        _, retry_params = path_query(retry_entry)
                        retry_token = (retry_params.get("snapshot_token") or [""])[0]
                        if retry_token and retry_token != warmup_token and retry_token == refreshed_token:
                            recovered.append((stale_id, stale_entry, overview_id, overview_entry,
                                              overview_payload, retry_id, retry_entry, retry_token))
                if recovered:
                    break
            time.sleep(0.05)
        self.assertTrue(recovered,
                        "Palette must recover stale-token alias search as real 409 -> fresh overview -> same-query 200 on a new token")
        stale_id, stale_entry, refreshed_overview_id, refreshed_overview_entry, refreshed_overview_payload, retry_id, retry_entry, refreshed_token = recovered[0]
        self.assertEqual(path_query(stale_entry)[1].get("snapshot_token"), [warmup_token])
        self.assertEqual(path_query(retry_entry)[1].get("query"), [remote_alias])
        self.assertEqual(int(refreshed_overview_payload["data"]["totals"]["stored_concepts"]), int(ctx.dataset["size"]))
        self.assertNotEqual(refreshed_token, warmup_token)
        retry_payload = response_payload(retry_id)
        retry_items = retry_payload.get("data", {}).get("items", [])
        expected_concept_id = str(ctx.dataset["last_id"])
        self.assertTrue(any(str(item.get("id")) == expected_concept_id for item in retry_items),
                        "recovered alias search must return the expected full-dataset concept id")
        retry_observed = float(retry_entry.get("observed_monotonic", 0))
        self.assertLess(float(stale_entry.get("observed_monotonic", 0)),
                        float(refreshed_overview_entry.get("observed_monotonic", 0)))
        self.assertLess(float(refreshed_overview_entry.get("observed_monotonic", 0)), retry_observed)
        palette_result["refresh_overview"] = request_record(refreshed_overview_id, refreshed_overview_entry)
        palette_result["recovery"] = {
            "stale_request": request_record(stale_id, stale_entry),
            "retry_request": request_record(retry_id, retry_entry),
            "new_snapshot_token_sha256": hashlib.sha256(refreshed_token.encode("ascii")).hexdigest().upper(),
            "new_data_revision": int(after_revision[0]), "expected_concept_id": expected_concept_id,
            "returned_concept_ids": [str(item.get("id")) for item in retry_items],
        }
        ctx.record_browser_phase("palette_stale_search_recovery_complete", network_before=alias_network_before,
                                 details={"stale_request_id": stale_id, "refresh_overview_request_id": refreshed_overview_id,
                                          "retry_request_id": retry_id,
                                          "old_snapshot_token_sha256": hashlib.sha256(warmup_token.encode("ascii")).hexdigest().upper(),
                                          "new_snapshot_token_sha256": hashlib.sha256(refreshed_token.encode("ascii")).hexdigest().upper()})
        cdp.wait_for(f"[...document.querySelectorAll('.palette__item')].some(e=>e.innerText.includes({json.dumps(selected_label)}) && e.querySelector('.palette__kind')?.textContent?.trim()==='概念')", timeout=30)
        self.assertTrue(cdp.click_text(".palette__item", selected_label),
                        "CommandPalette must navigate using the real concept id returned by the recovered full-snapshot search")
        cdp.wait_for(f"location.hash.includes('focus=') && document.querySelector('.galaxy-detail h2')?.textContent?.includes({json.dumps(selected_label)})", timeout=60)
        palette_result["actual_navigation"] = {"selected_label": selected_label,
                                                "expected_concept_id": expected_concept_id,
                                                "url": cdp.evaluate("location.href")}
        palette_result["status"] = "recovered_and_navigated"

        legacy_reads = [entry.get("url") for entry in cdp.network.values()
                        if urllib.parse.urlparse(entry.get("url", "")).path == API_PREFIX]
        self.assertFalse(legacy_reads, "snapshot consumers must not call the legacy full-dataset Galaxy route")

        cdp.evaluate("location.hash='#/report'")
        cdp.wait_for("!!document.querySelector('.report-scene') && !!document.querySelector('[data-testid=report-galaxy-overview]')", timeout=60)
        cdp.wait_for("document.querySelector('[data-testid=report-galaxy-stored-links]')?.textContent?.trim() !== '—'", timeout=45)
        overview, _ = ctx.http.request("GET", f"{API_PREFIX}/overview", label="report-full-overview-crosscheck")
        self.assertEqual(overview.status, 200)
        totals = overview.payload["data"]["totals"]
        get_displayed = lambda selector: cdp.evaluate(f"document.querySelector('[data-testid={selector}]')?.textContent?.trim() || ''")
        self.assertEqual(get_displayed("report-galaxy-stored-concepts"), f"{int(totals['stored_concepts']):,}")
        self.assertEqual(get_displayed("report-galaxy-stored-links"), f"{int(totals['stored_links']):,}")
        self.assertEqual(get_displayed("report-galaxy-visible-links"), f"{int(totals['explorable_links']):,}")
        self.assertEqual(get_displayed("report-galaxy-pending-links"), f"{int(totals['pending_links']):,}")
        denominators = get_displayed("report-galaxy-status-denominators")
        self.assertIn(f"{int(totals['stored_links']):,}", denominators)
        self.assertIn(f"{int(totals['explorable_links']):,}", denominators)
        self.assertEqual(int(totals["stored_concepts"]), int(ctx.dataset["size"]))
        report_result = {"palette_recovery_status": palette_result["status"],
                         "selected_concept_label": selected_label,
                         "report_totals_http": {key: totals[key] for key in ("stored_concepts", "stored_links", "explorable_links", "pending_links")},
                         "report_displayed": {"stored_concepts": get_displayed("report-galaxy-stored-concepts"),
                                              "stored_links": get_displayed("report-galaxy-stored-links"),
                                              "visible_links": get_displayed("report-galaxy-visible-links"),
                                              "pending_links": get_displayed("report-galaxy-pending-links")},
                         "legacy_full_dataset_reads": legacy_reads}
        palette_result["report"] = report_result
        ctx.consumer_functional["report"] = report_result
        cdp.evaluate("location.hash='#/galaxy'")
        cdp.wait_for("!!document.querySelector('.galaxy-scene canvas')", timeout=45)

    def test_review_consumer_reads_real_snapshot_neighborhood_after_rating(self) -> None:
        ctx = self.ctx
        cdp = ctx.cdp
        self.addCleanup(self._restore_galaxy_scene)
        self._require_galaxy_scene()
        cdp.evaluate("location.hash='#/galaxy'")
        cdp.wait_for("!!document.querySelector('.galaxy-scene canvas') && !document.querySelector('.review-scene')", timeout=45)
        ctx.record_browser_phase("review_galaxy_unmounted_before_session_reset",
                                 details={"url": cdp.evaluate("location.href"),
                                          "galaxy_canvas_present": True,
                                          "review_scene_absent": True})
        review_started = time.monotonic()
        reset_record = cdp.evaluate("""(()=>{
          const key = 'kq-review-sessions';
          const previous = localStorage.getItem(key);
          localStorage.removeItem(key);
          return {key, removed: previous !== null, previous_length: previous?.length ?? 0,
            current_present: localStorage.getItem(key) !== null};
        })()""")
        ctx.consumer_functional.setdefault("review_setup", {})["session_storage_reset"] = reset_record
        network_before = set(cdp.network)
        ctx.record_browser_phase("review_before_fresh_route_mount", network_before=network_before,
                                 details={"url": cdp.evaluate("location.href"),
                                          "session_storage_reset": reset_record})
        cdp.evaluate("location.hash='#/review'")
        review_input_selector = '.review-scene .review-desk textarea[aria-label="作答"]'
        cdp.wait_for(f"!!document.querySelector({json.dumps(review_input_selector, ensure_ascii=False)})", timeout=60)
        ctx.record_browser_phase("review_scene_ready", network_before=network_before,
                                 details={"url": cdp.evaluate("location.href"),
                                          "review_input_ready": True,
                                          "review_input_selector": review_input_selector,
                                          "session_storage_reset": reset_record})
        self.assertTrue(cdp.evaluate("[...document.querySelectorAll('.review-mode-switch button')].some(e=>e.textContent.trim()==='费曼解释' && e.getAttribute('aria-pressed')==='true')"),
                        "review consumer must use the real offline Feynman session")

        session_requests = [request_id for request_id, entry in cdp.network.items()
                            if request_id not in network_before and entry.get("method") == "POST"
                            and urllib.parse.urlparse(entry.get("url", "")).path == "/api/v1/review/session"]
        ctx.record_browser_phase("review_session_request_check", network_before=network_before,
                                 details={"matching_post_request_ids": session_requests})
        self.assertTrue(session_requests, "Review must create its real public review session")
        session_request = session_requests[-1]
        self.assertEqual(int(cdp.network[session_request].get("status", 0)), 200)
        session_response = cdp.command("Network.getResponseBody", {"requestId": session_request}, timeout=10)
        session_bytes = base64.b64decode(session_response["body"]) if session_response.get("base64Encoded") else session_response.get("body", "").encode("utf-8")
        session = json.loads(session_bytes.decode("utf-8"))["data"]
        self.assertEqual(session.get("mode"), "feynman")
        session_item = next((item for item in session.get("items", [])
                             if item.get("concept_id") and item.get("review_id")), None)
        self.assertIsNotNone(session_item, "synthetic source graph must produce a real concept-bound review item")
        concept_id = str(session_item["concept_id"])
        concept_label = str(session_item["concept_label"])
        self.assertIn(concept_id, {ctx.dataset["first_id"], f"s5-{ctx.dataset['size']}-000001"})
        rendered_concepts = cdp.evaluate("document.querySelector('.review-card__concepts')?.textContent || ''")
        self.assertIn(concept_label, rendered_concepts)

        self.assertTrue(cdp.replace_input(review_input_selector, "这是隔离合成资料中的离线复习答案。"))
        self.assertTrue(cdp.click_text(".review-card__actions button", "提交并查看依据"))
        cdp.wait_for("document.querySelector('.review-sync-status')?.textContent.includes('回答已保存')", timeout=45)
        self.assertTrue(cdp.click_text(".review-feedback__ratings button", "一般"))
        cdp.wait_for("!!document.querySelector('.review-network__viz svg text') && document.querySelector('.review-sync-status')?.textContent.includes('已写入')", timeout=60)

        review_focus = []
        for request_id, entry in cdp.network.items():
            if request_id in network_before or entry.get("method") != "GET":
                continue
            parsed = urllib.parse.urlparse(entry.get("url", ""))
            if parsed.path == f"{API_PREFIX}/focus" and urllib.parse.parse_qs(parsed.query).get("concept_id") == [concept_id]:
                review_focus.append((request_id, entry))
        self.assertTrue(review_focus, "Review must load the actual current item's neighborhood from the snapshot focus API")
        focus_id, focus_entry = review_focus[-1]
        self.assertEqual(int(focus_entry.get("status", 0)), 200)
        focus_response = cdp.command("Network.getResponseBody", {"requestId": focus_id}, timeout=10)
        focus_bytes = base64.b64decode(focus_response["body"]) if focus_response.get("base64Encoded") else focus_response.get("body", "").encode("utf-8")
        focus_data = json.loads(focus_bytes.decode("utf-8"))["data"]
        self.assertEqual(focus_data.get("concept", {}).get("id"), concept_id)
        self.assertTrue(any(concept_id in {link.get("from_concept"), link.get("to_concept")}
                            for link in focus_data.get("links", [])),
                        "review focus must return a real relation attached to the focused concept")

        overview_tokens = set()
        for request_id, entry in cdp.network.items():
            if request_id in network_before or entry.get("method") != "GET":
                continue
            if urllib.parse.urlparse(entry.get("url", "")).path != f"{API_PREFIX}/overview" or int(entry.get("status", 0)) != 200:
                continue
            overview_response = cdp.command("Network.getResponseBody", {"requestId": request_id}, timeout=10)
            overview_bytes = base64.b64decode(overview_response["body"]) if overview_response.get("base64Encoded") else overview_response.get("body", "").encode("utf-8")
            overview_data = json.loads(overview_bytes.decode("utf-8"))["data"]
            token = overview_data.get("snapshot", {}).get("token")
            if token:
                overview_tokens.add(token)
        self.assertIn(focus_data.get("snapshot", {}).get("token"), overview_tokens,
                      "Review's focus response must belong to the same snapshot token returned to the UI")

        svg_text = cdp.evaluate("[...document.querySelectorAll('.review-network__viz svg text')].map(e=>e.textContent).join(' | ')")
        self.assertIn(concept_label, svg_text)
        self.assertIn("related", svg_text)
        legacy_reads = [entry.get("url") for request_id, entry in cdp.network.items()
                        if request_id not in network_before and entry.get("method") == "GET"
                        and urllib.parse.urlparse(entry.get("url", "")).path == API_PREFIX]
        self.assertFalse(legacy_reads, "Review must not read the legacy full-dataset Galaxy endpoint")
        conn = sqlite3.connect(ctx.db_path)
        try:
            persisted_rating = conn.execute(
                "SELECT rating FROM review_history WHERE review_progress_id=? ORDER BY reviewed_at DESC LIMIT 1",
                (session_item["review_id"],),
            ).fetchone()
        finally:
            conn.close()
        self.assertEqual(persisted_rating, (2,), "the real review self-rating must persist before neighborhood refresh")
        ctx.consumer_functional["review"] = {
            "session_id": session.get("id"), "item_id": session_item.get("id"),
            "concept_id": concept_id, "concept_label": concept_label,
            "review_focus_url": focus_entry.get("url"),
            "focus_snapshot_token_matches_browser_overview": True,
            "focus_link_count": len(focus_data.get("links", [])),
            "rendered_neighborhood_svg_text": svg_text,
            "persisted_rating": persisted_rating[0], "legacy_full_dataset_reads": legacy_reads,
            "elapsed_seconds": round(time.monotonic() - review_started, 3),
        }

    def test_http_snapshot_pagination_alias_focus_path_and_exact_evidence(self) -> None:
        ctx = self.ctx
        http = ctx.http
        overview, _ = http.request("GET", f"{API_PREFIX}/overview", label="overview-functional")
        self.assertEqual(overview.status, 200)
        envelope = overview.payload
        self.assertIsInstance(envelope, dict)
        self.assertIs(envelope.get("ok"), True)
        data = envelope["data"]
        token = data["snapshot"]["token"]
        self.assertEqual(int(data["totals"]["stored_concepts"]), int(ctx.dataset["size"]))
        seen: set[str] = set()
        concept_order: list[str] = []
        cursor: str | None = None
        page_count = 0
        matching_total: int | None = None
        while True:
            query = urllib.parse.urlencode({"snapshot_token": token, "limit": 500, **({"cursor": cursor} if cursor else {})})
            page, _ = http.request("GET", f"{API_PREFIX}/concepts?{query}", label=f"concept-page-{page_count:03d}")
            self.assertEqual(page.status, 200)
            body = page.payload["data"]
            matching_total = int(body["totals"]["matching_concepts"])
            self.assertEqual(matching_total, int(ctx.dataset["size"]))
            items = body.get("items", [])
            self.assertLessEqual(len(items), 500)
            for item in items:
                concept_id = str(item["id"])
                self.assertNotIn(concept_id, seen, "keyset pagination returned a duplicate concept")
                seen.add(concept_id)
                concept_order.append(concept_id)
            page_count += 1
            cursor = body.get("next_cursor")
            if not cursor:
                self.assertEqual(len(seen), int(ctx.dataset["size"]))
                self.assertEqual(len(seen), matching_total)
                self.assertEqual(concept_order, sorted(concept_order))
                break
            self.assertLess(page_count, 100, "pagination failed to terminate")
        link_ids: set[str] = set()
        link_order: list[str] = []
        link_cursor: str | None = None
        link_page_count = 0
        matching_links: int | None = None
        while True:
            query = urllib.parse.urlencode({"snapshot_token": token, "limit": 1500, **({"cursor": link_cursor} if link_cursor else {})})
            page, _ = http.request("GET", f"{API_PREFIX}/links?{query}", label=f"link-page-{link_page_count:03d}")
            self.assertEqual(page.status, 200)
            body = page.payload["data"]
            matching_links = int(body["totals"]["matching_links"])
            self.assertGreaterEqual(matching_links, int(ctx.dataset["links_requested"]))
            items = body.get("items", [])
            self.assertLessEqual(len(items), 1500)
            for item in items:
                link_id = str(item["id"])
                self.assertNotIn(link_id, link_ids, "keyset pagination returned a duplicate link")
                link_ids.add(link_id)
                link_order.append(link_id)
            link_page_count += 1
            link_cursor = body.get("next_cursor")
            if not link_cursor:
                self.assertEqual(len(link_ids), matching_links)
                self.assertEqual(link_order, sorted(link_order))
                break
            self.assertLess(link_page_count, 200, "link pagination failed to terminate")
        remote_alias = ctx.dataset["remote_alias"]
        query = urllib.parse.urlencode({"snapshot_token": token, "query": remote_alias, "limit": 25})
        search, _ = http.request("GET", f"{API_PREFIX}/search?{query}", label="search-unloaded-alias")
        self.assertEqual(search.status, 200)
        self.assertTrue(any(item.get("id") == ctx.dataset["last_id"] for item in search.payload["data"].get("items", [])))
        start_id = ctx.dataset["first_id"]
        end_id = ctx.dataset["last_id"]
        path_query = urllib.parse.urlencode({"snapshot_token": token, "start_id": start_id,
                                             "end_id": end_id, "max_nodes": 3,
                                             "max_edges": 2})
        path_result, _ = http.request("GET", f"{API_PREFIX}/path?{path_query}", label="full-path-trace")
        self.assertEqual(path_result.status, 200)
        path_data = path_result.payload["data"]
        path_ids = [str(item["id"]) for item in path_data.get("path", [])]
        relation_items = path_data.get("relations", [])
        self.assertEqual(path_ids, [start_id, end_id], "unloaded endpoint must be reachable by seeded full-scope shortcut")
        self.assertEqual(path_data.get("coverage", {}).get("state"), "found")
        self.assertFalse(path_data.get("budget", {}).get("incomplete"))
        self.assertEqual(len(relation_items), 1)
        relation = relation_items[0]
        self.assertEqual(relation.get("id"), ctx.dataset["full_scope_edge_id"])
        self.assertEqual(relation.get("stored_from"), start_id)
        self.assertEqual(relation.get("stored_to"), end_id)
        self.assertEqual(relation.get("traversed_from"), start_id)
        self.assertEqual(relation.get("traversed_to"), end_id)
        self.assertEqual(relation.get("traversal_direction"), "forward")
        conn = sqlite3.connect(ctx.db_path)
        try:
            stored_edge = conn.execute(
                "SELECT id, from_concept, to_concept, relation_type FROM concept_links WHERE id=?",
                (ctx.dataset["full_scope_edge_id"],),
            ).fetchone()
        finally:
            conn.close()
        self.assertEqual(stored_edge, (ctx.dataset["full_scope_edge_id"], start_id, end_id, "related"),
                         "path traversal must match the actual stored seed edge and orientation")
        low_budget_query = urllib.parse.urlencode({"snapshot_token": token, "start_id": start_id,
                                                    "end_id": end_id, "max_nodes": 1,
                                                    "max_edges": 1, "max_depth": 1})
        low_budget, _ = http.request("GET", f"{API_PREFIX}/path?{low_budget_query}", label="path-budget-incomplete")
        self.assertEqual(low_budget.status, 200)
        self.assertEqual(low_budget.payload["data"].get("coverage", {}).get("state"), "incomplete")
        self.assertTrue(low_budget.payload["data"].get("budget", {}).get("incomplete"))
        self.assertEqual(low_budget.payload["data"].get("path"), [])
        focus_query = urllib.parse.urlencode({"snapshot_token": token, "concept_id": start_id, "depth": 2})
        focus, _ = http.request("GET", f"{API_PREFIX}/focus?{focus_query}", label="focus-neighborhood")
        self.assertEqual(focus.status, 200)
        evidence, _ = http.request("GET", f"{API_PREFIX}/links/{ctx.dataset['evidence_link_id']}/source-evidence?" +
                                   urllib.parse.urlencode({"snapshot_token": token}), label="exact-source-evidence")
        self.assertEqual(evidence.status, 200)
        self.assertTrue(evidence.payload["data"].get("items"), "synthetic source graph should yield exact relation evidence")
        self.assertEqual(evidence.payload["data"].get("status"), "exact")
        evidence_items = evidence.payload["data"]["items"]
        expected_quote = ctx.dataset["source_quote"]
        self.assertEqual(len(evidence_items), 1)
        evidence_item = evidence_items[0]
        self.assertEqual(evidence_item.get("locator_status"), "exact")
        self.assertEqual(evidence_item.get("quote"), expected_quote)
        self.assertEqual(evidence_item.get("start"), 0)
        self.assertEqual(evidence_item.get("end"), len(expected_quote))
        self.assertEqual(evidence_item.get("source_version_id"), ctx.dataset["source_version_id"])
        self.assertEqual(evidence_item.get("chunk_id"), ctx.dataset["source_chunk_id"])
        ctx.functional_api = {"concept_pages": page_count, "concepts_observed": len(seen),
                              "link_pages": link_page_count, "links_observed": len(link_ids),
                              "path_ids": path_ids, "path_edge_id": relation.get("id"),
                              "path_low_budget_state": low_budget.payload["data"].get("coverage", {}).get("state"),
                              "focus_nodes": len(focus.payload["data"].get("concepts", [])),
                              "exact_evidence": evidence_item}

    def test_hot_api_latency_response_bytes_and_bounds(self) -> None:
        ctx = self.ctx
        http = ctx.http
        if ctx.functional_only:
            overview, _ = http.request("GET", f"{API_PREFIX}/overview", label="functional-overview-smoke")
            self.assertEqual(overview.status, 200)
            token = str(overview.payload.get("data", {}).get("snapshot", {}).get("token") or "")
            self.assertTrue(token, "functional API smoke requires a real fixture snapshot token")
            cases = {
                "overview": (f"{API_PREFIX}/overview", None),
                "concepts500": (f"{API_PREFIX}/concepts?{urllib.parse.urlencode({'snapshot_token': token, 'limit': 500})}", "items"),
                "links1500": (f"{API_PREFIX}/links?{urllib.parse.urlencode({'snapshot_token': token, 'limit': 1500})}", "items"),
                "search": (f"{API_PREFIX}/search?{urllib.parse.urlencode({'snapshot_token': token, 'query': 'Stage 5 concept', 'limit': 50})}", "items"),
            }
            functional_cases: dict[str, Any] = {}
            ctx.api_perf = {
                "scope": "one-response-functional-smoke-only",
                "performance_gate": "deferred_to_stage6",
                "threshold_ms": None,
                "outcome": "collecting_functional_smokes",
                "cases": functional_cases,
            }
            for name, (path, collection_key) in cases.items():
                if name == "overview":
                    observation = overview
                else:
                    observation, _ = http.request("GET", path, label=f"functional-{name}-smoke")
                self.assertEqual(observation.status, 200, f"functional {name} endpoint must return HTTP 200")
                data = observation.payload.get("data", {}) if observation.payload else {}
                items = data.get(collection_key, []) if collection_key else None
                if collection_key:
                    self.assertTrue(items, f"functional {name} response must contain fixture items")
                functional_cases[name] = {
                    "route": path.split("?", 1)[0],
                    "request_count": 1,
                    "status": observation.status,
                    "response_bytes": observation.response_bytes,
                    "response_sha256": observation.response_sha256,
                    "fixture_item_count": len(items) if isinstance(items, list) else None,
                    "latency_gate_evaluated": False,
                }
            ctx.api_perf["outcome"] = "functional_smokes_completed_performance_not_measured"
            return
        setup_record: dict[str, Any] = {"label": "overview-for-hot", "http_observation_index": None,
                                        "status": None, "error": None, "snapshot_token_available": False}
        token = ""
        try:
            overview, _ = http.request("GET", f"{API_PREFIX}/overview", label="overview-for-hot")
            setup_record.update({"http_observation_index": len(http.observations) - 1,
                                 "status": overview.status, "response_bytes": overview.response_bytes,
                                 "response_sha256": overview.response_sha256})
            if overview.payload:
                token = str(overview.payload.get("data", {}).get("snapshot", {}).get("token") or "")
            setup_record["snapshot_token_available"] = bool(token)
        except Exception as exc:
            setup_record["error"] = f"{type(exc).__name__}: {exc}"
        cases = {
            "overview": f"{API_PREFIX}/overview",
            "concepts500": f"{API_PREFIX}/concepts?{urllib.parse.urlencode({'snapshot_token': token, 'limit': 500})}",
            "links1500": f"{API_PREFIX}/links?{urllib.parse.urlencode({'snapshot_token': token, 'limit': 1500})}",
            "search": f"{API_PREFIX}/search?{urllib.parse.urlencode({'snapshot_token': token, 'query': 'Stage 5 concept', 'limit': 50})}",
        }
        ctx.api_perf = {"setup": setup_record, "cases": {}, "threshold_ms": EXPECTED_PERF_GATES["api_hot_p95_ms"],
                        "outcome": "collecting", "failed_cases": []}
        failed_cases: list[dict[str, Any]] = []
        for name, path in cases.items():
            case_record: dict[str, Any] = {"path": path, "planned_samples": 30, "samples": [],
                                           "threshold_ms": EXPECTED_PERF_GATES["api_hot_p95_ms"]}
            ctx.api_perf["cases"][name] = case_record
            for index in range(30):
                label = f"hot-{name}-{index:02d}"
                observation_index = len(http.observations)
                try:
                    observation, _ = http.request("GET", path, label=label)
                    sample = {"index": index, "label": label, "http_observation_index": observation_index,
                              "http_identity": f"{ctx.dataset.get('size')}:{observation_index}:{observation.response_sha256}",
                              "status": observation.status, "elapsed_ms": observation.elapsed_ms,
                              "response_bytes": observation.response_bytes,
                              "response_sha256": observation.response_sha256,
                              "body_path": observation.body_path, "error": None}
                except Exception as exc:
                    sample = {"index": index, "label": label, "http_observation_index": observation_index,
                              "http_identity": None, "status": None, "elapsed_ms": None,
                              "response_bytes": None, "response_sha256": None, "body_path": None,
                              "error": f"{type(exc).__name__}: {exc}"}
                case_record["samples"].append(sample)
                values = [float(item["elapsed_ms"]) for item in case_record["samples"]
                          if item.get("elapsed_ms") is not None]
                p50 = percentile(values, .5)
                p95 = percentile(values, .95)
                statuses_ok = all(item.get("status") == 200 for item in case_record["samples"])
                case_record.update({"collected_samples": len(case_record["samples"]), "valid_timing_samples": len(values),
                                    "p50_ms": p50, "p95_ms": p95, "max_ms": max(values) if values else None,
                                    "statuses_ok": statuses_ok,
                                    "gate_passed": len(case_record["samples"]) == 30 and statuses_ok
                                    and p95 is not None and float(p95) <= case_record["threshold_ms"]})
            if not case_record["gate_passed"]:
                failed_cases.append({"case": name, "collected_samples": case_record["collected_samples"],
                                     "statuses_ok": case_record["statuses_ok"], "p95_ms": case_record["p95_ms"],
                                     "threshold_ms": case_record["threshold_ms"]})
            ctx.api_perf["failed_cases"] = list(failed_cases)
        ctx.api_perf["outcome"] = "passed" if not failed_cases else "failed"
        self.assertFalse(failed_cases, f"one or more hot API categories failed after all samples were collected: {failed_cases}")

    def test_snapshot_conflict_cases_are_http_409(self) -> None:
        ctx = self.ctx
        overview, _ = ctx.http.request("GET", f"{API_PREFIX}/overview", label="conflict-overview")
        self.assertEqual(overview.status, 200)
        token = overview.payload["data"]["snapshot"]["token"]
        expired, _ = ctx.http.request(
            "GET", f"{API_PREFIX}/concepts?" + urllib.parse.urlencode({"snapshot_token": ctx.dataset["expired_snapshot_token"]}),
            label="conflict-expired",
        )
        self.assertEqual(expired.status, 409)
        token_payload, token_signature = token.rsplit(".", 1)
        signature_index = len(token_signature) // 2
        replacement = "A" if token_signature[signature_index] != "A" else "B"
        tampered_signature = (token_signature[:signature_index] + replacement
                              + token_signature[signature_index + 1:])
        original_signature_bytes = base64.urlsafe_b64decode(
            token_signature + "=" * (-len(token_signature) % 4)
        )
        tampered_signature_bytes = base64.urlsafe_b64decode(
            tampered_signature + "=" * (-len(tampered_signature) % 4)
        )
        self.assertNotEqual(original_signature_bytes, tampered_signature_bytes,
                            "tamper fixture must change the decoded signature bytes")
        tampered = token_payload + "." + tampered_signature
        invalid, _ = ctx.http.request("GET", f"{API_PREFIX}/concepts?" + urllib.parse.urlencode({"snapshot_token": tampered}), label="conflict-tampered")
        self.assertEqual(invalid.status, 409)
        cross_result = _cross_database_conflict(ctx, token)
        self.assertEqual(cross_result["status"], 409)
        conn = sqlite3.connect(ctx.db_path)
        try:
            conn.execute("UPDATE concepts SET summary=coalesce(summary,'') || ' stale-fixture' WHERE id=?", (ctx.dataset["first_id"],))
            conn.commit()
        finally:
            conn.close()
        stale, _ = ctx.http.request("GET", f"{API_PREFIX}/concepts?" + urllib.parse.urlencode({"snapshot_token": token}), label="conflict-stale")
        self.assertEqual(stale.status, 409)
        ctx.conflict_cases = {"expired": expired.status, "tampered": invalid.status,
                              "cross_database": cross_result["status"], "stale_after_data_mutation": stale.status}

    def test_explicit_domain_refresh_uses_real_queue_and_preserves_protected_rows(self) -> None:
        ctx = self.ctx
        cdp = ctx.cdp
        self.addCleanup(self._restore_galaxy_scene)
        self._require_galaxy_scene()
        protected_ids = [ctx.dataset["first_id"], f"s5-{ctx.dataset['size']}-000001",
                         ctx.dataset["protected_rows"]["dangling_concept_id"]]
        conn = sqlite3.connect(ctx.db_path)
        try:
            before_meta = conn.execute(
                "SELECT db_uuid,data_revision,semantic_revision,domain_input_revision "
                "FROM knowledge_db_metadata WHERE singleton_id=1"
            ).fetchone()
            self.assertIsNotNone(before_meta)
            before_memberships = dict(conn.execute(
                "SELECT id,domain_id FROM concepts WHERE id IN (?,?,?)", protected_ids
            ).fetchall())
            self.assertEqual(len(before_memberships), 3)
            protected_domain_ids = [ctx.dataset["protected_rows"]["legacy_domain"],
                                    ctx.dataset["protected_rows"]["custom_domain"]]
            before_domains = conn.execute(
                "SELECT id,name,color,concept_count,owner_kind,generated_key FROM domains "
                "WHERE id IN (?,?) ORDER BY id", protected_domain_ids
            ).fetchall()
            self.assertEqual(len(before_domains), 2)
        finally:
            conn.close()

        cdp.wait_for("!!document.querySelector('[data-testid=galaxy-refresh-domains]')", timeout=45)
        cdp.wait_for("!document.querySelector('[data-testid=galaxy-refresh-domains]').disabled", timeout=30)
        cdp.wait_for("!document.querySelector('[role=dialog][aria-label=\"全局搜索\"]')", timeout=10)
        refresh_button_hit = cdp.evaluate("""(()=>{
          const button=document.querySelector('[data-testid="galaxy-refresh-domains"]');
          if(!button)return {button_present:false};
          const rect=button.getBoundingClientRect();
          const x=rect.left+rect.width/2, y=rect.top+rect.height/2;
          const hit=document.elementFromPoint(x,y);
          const describe=e=>e?{tag:e.tagName,class_name:String(e.className?.baseVal??e.className??''),
            outer_html:String(e.outerHTML??'').slice(0,1200)}:null;
          return {button_present:true, button_visible:rect.width>0&&rect.height>0,
            button_disabled:button.disabled===true,
            viewport:{inner_width:innerWidth,inner_height:innerHeight,scroll_x:scrollX,scroll_y:scrollY},
            rect:{left:rect.left,top:rect.top,right:rect.right,bottom:rect.bottom,width:rect.width,height:rect.height},
            target:describe(button),hit:describe(hit),hit_tag:hit?.tagName??null,hit_test_id:hit?.getAttribute('data-testid')??null,
            hit_is_button_or_child:!!hit&&(hit===button||button.contains(hit)), x, y};
        })()""")
        ctx.consumer_functional.setdefault("domain_refresh_setup", {})["refresh_button_hit_test"] = refresh_button_hit
        if not refresh_button_hit.get("hit_is_button_or_child"):
            refresh_button_hit["screenshot"] = cdp.screenshot("domain-refresh-button-hit-blocked")
        self.assertTrue(refresh_button_hit.get("hit_is_button_or_child"),
                        "elementFromPoint at the visible domain refresh button center must hit the actual button or one of its children")
        before_refresh_requests = set(cdp.network)
        ctx.record_browser_phase("domain_refresh_before_click", network_before=before_refresh_requests,
                                 details={"url": cdp.evaluate("location.href"), "button_enabled": True,
                                          "palette_dialog_absent": True,
                                          "refresh_button_hit_test": refresh_button_hit})
        self.assertTrue(cdp.click('[data-testid="galaxy-refresh-domains"]'),
                        "the real Galaxy refresh control must submit the persistent domain job")
        post_ids: list[str] = []
        submit_deadline = time.monotonic() + 45
        response_body_ready = False
        while time.monotonic() < submit_deadline and not response_body_ready:
            cdp.evaluate("location.hash || ''")
            post_ids = [request_id for request_id, entry in cdp.network.items()
                        if request_id not in before_refresh_requests and entry.get("method") == "POST"
                        and urllib.parse.urlparse(entry.get("url", "")).path == f"{API_PREFIX}/domains/refresh"]
            response_body_ready = any(
                cdp.network[request_id].get("status") is not None
                and cdp.network[request_id].get("loading_finished_timestamp") is not None
                for request_id in post_ids
            )
            if not response_body_ready:
                time.sleep(0.05)
        ctx.record_browser_phase("domain_refresh_post_check", network_before=before_refresh_requests,
                                 details={"matching_post_request_ids": post_ids,
                                          "response_body_ready": response_body_ready,
                                          "matching_post_responses": {request_id: {
                                              "status": cdp.network[request_id].get("status"),
                                              "loading_finished": cdp.network[request_id].get("loading_finished_timestamp") is not None,
                                          } for request_id in post_ids},
                                          "button_text": cdp.evaluate("document.querySelector('[data-testid=galaxy-refresh-domains]')?.textContent?.trim() || ''")})
        self.assertTrue(post_ids, "Galaxy refresh button did not issue the public domain-job POST")
        response_ready_ids = [request_id for request_id in post_ids
                              if cdp.network[request_id].get("status") is not None
                              and cdp.network[request_id].get("loading_finished_timestamp") is not None]
        self.assertTrue(response_ready_ids, "domain-job POST did not receive a complete HTTP response before the 45-second deadline")
        post_id = response_ready_ids[-1]
        submit_entry = cdp.network[post_id]
        self.assertEqual(int(submit_entry.get("status", 0)), 202, submit_entry)
        submit_body = cdp.command("Network.getResponseBody", {"requestId": post_id}, timeout=10)
        submit_raw = base64.b64decode(submit_body["body"]) if submit_body.get("base64Encoded") else submit_body.get("body", "").encode("utf-8")
        submit_body_path = ctx.paths.raw / f"domain-refresh-submit-{ctx.dataset['size']}.body.bin"
        write_stream_file(submit_body_path, submit_raw)
        submit_body_sha256 = hashlib.sha256(submit_raw).hexdigest().upper()
        submit_url = str(submit_entry.get("url", ""))
        browser_submit_request = {
            "source": "browser_cdp",
            "request_id": post_id,
            "method": submit_entry.get("method"),
            "path": urllib.parse.urlsplit(submit_url).path,
            "status": submit_entry.get("status"),
            "loading_finished": submit_entry.get("loading_finished_timestamp") is not None,
            "response_bytes": len(submit_raw),
            "response_sha256": submit_body_sha256,
            "response_body_path": str(submit_body_path),
        }
        ctx.domain_refresh["browser_submit"] = browser_submit_request
        accepted_payload = json.loads(submit_raw.decode("utf-8"))
        self.assertIs(accepted_payload.get("ok"), True, accepted_payload)
        run = accepted_payload["data"]
        self.assertTrue(run.get("run_id"))
        self.assertEqual(run.get("db_uuid"), before_meta[0])
        self.assertEqual(int(run.get("domain_input_revision", -1)), int(before_meta[3]))
        self.assertIn(run.get("status"), {"queued", "running", "done"}, run)
        encoded_run = json.dumps(run, ensure_ascii=False, sort_keys=True)
        for secret_or_unbounded in ("database_path", "owner_token", "runtime_id", "generic_job_id",
                                    "generated_domains", "member_ids", "plan_sha256", '"plan"'):
            self.assertNotIn(secret_or_unbounded, encoded_run)
        self.assertLess(len(submit_raw), 8_192)

        run_id = str(run["run_id"])
        deadline = time.monotonic() + 60
        while run.get("status") in {"queued", "running"} and time.monotonic() < deadline:
            time.sleep(0.05)
            fetched, _ = ctx.http.request(
                "GET", f"{API_PREFIX}/domains/refresh/{urllib.parse.quote(run_id, safe='')}",
                timeout=10, label="domain-refresh-get",
            )
            self.assertEqual(fetched.status, 200, fetched.payload)
            run = fetched.payload["data"]
        self.assertEqual(run.get("status"), "done", run)
        self.assertIsInstance(run.get("result"), dict)
        self.assertIn(run["result"].get("status"), {"updated", "unchanged"}, run["result"])
        self.assertFalse({"domains", "generated_domains", "plan", "member_ids"} & set(run["result"]))
        self.assertLess(len(json.dumps(run, ensure_ascii=False)), 8_192)
        cdp.wait_for("!!document.querySelector('[data-testid=galaxy-refresh-result]')", timeout=45)
        cdp_refresh_result = cdp.evaluate("document.querySelector('[data-testid=galaxy-refresh-result]')?.textContent?.trim() || ''")
        self.assertIn("领域刷新完成", cdp_refresh_result)

        conn = sqlite3.connect(ctx.db_path)
        try:
            after_meta = conn.execute(
                "SELECT db_uuid,data_revision,semantic_revision,domain_input_revision "
                "FROM knowledge_db_metadata WHERE singleton_id=1"
            ).fetchone()
            after_memberships = dict(conn.execute(
                "SELECT id,domain_id FROM concepts WHERE id IN (?,?,?)", protected_ids
            ).fetchall())
            after_domains = conn.execute(
                "SELECT id,name,color,concept_count,owner_kind,generated_key FROM domains "
                "WHERE id IN (?,?) ORDER BY id", protected_domain_ids
            ).fetchall()
        finally:
            conn.close()
        self.assertEqual(after_meta[0], before_meta[0])
        self.assertEqual(after_meta[2:], before_meta[2:])
        self.assertEqual(after_memberships, before_memberships)
        self.assertEqual(after_domains, before_domains)
        repeated, _ = ctx.http.request(
            "GET", f"{API_PREFIX}/domains/refresh/{urllib.parse.quote(run_id, safe='')}",
            timeout=10, label="domain-refresh-terminal-read",
        )
        self.assertEqual(repeated.status, 200)
        self.assertEqual(repeated.payload["data"], run,
                         "terminal read must not replay or mutate the completed refresh")
        python_http_requests = [
            {**item, "source": "python_http"}
            for item in ctx.http.observations if "/domains/refresh" in item["path"]
        ]
        refresh_requests = [browser_submit_request, *python_http_requests]
        ctx.domain_refresh.update({
            "run": run,
            "protected_memberships": after_memberships,
            "protected_domains": [list(row) for row in after_domains],
            "data_revision_before_after": [before_meta[1], after_meta[1]],
            "requests": refresh_requests,
            "browser_submit": {**browser_submit_request,
                               "terminal_ui": cdp_refresh_result,
                               "button_hit_test": refresh_button_hit},
        })
        self.assertTrue(any(item["source"] == "browser_cdp" and item["method"] == "POST"
                            and item["status"] == 202 for item in refresh_requests),
                        "the recorded browser CDP POST must receive HTTP 202")
        self.assertTrue(any(item["source"] == "python_http" and item["method"] == "GET"
                            for item in refresh_requests),
                        "the public Python HTTP helper must observe terminal GET reads")

    def _ensure_targeted_galaxy_bootstrap(self) -> dict[str, Any]:
        ctx = self.ctx
        cdp = ctx.cdp
        saved = ctx.browser_instrumentation.get("targeted_bootstrap")
        if isinstance(saved, dict) and saved.get("status") == "completed":
            cdp.wait_for("location.origin === " + json.dumps(f"http://127.0.0.1:{ctx.port}")
                         + " && location.hash.startsWith('#/galaxy') && !!document.querySelector('.galaxy-scene canvas')",
                         timeout=20)
            return saved

        app_url = f"http://127.0.0.1:{ctx.port}/#/galaxy"
        event_start = len(cdp.events)
        bootstrap: dict[str, Any] = {
            "status": "in_progress", "category": "fresh-document setup, not a repeated business assertion",
            "url": app_url, "cdp_event_start_index": event_start,
            "operations": [],
        }
        ctx.browser_instrumentation["targeted_bootstrap"] = bootstrap
        try:
            for method in ("Page.enable", "Debugger.enable", "Runtime.enable", "Network.enable"):
                params = ({"maxTotalBufferSize": 64 * 1024 * 1024,
                           "maxResourceBufferSize": 8 * 1024 * 1024}
                          if method == "Network.enable" else None)
                cdp.command(method, params)
                bootstrap["operations"].append({"operation": method, "completed": True})
            cdp.command("Fetch.enable", {"patterns": [{"urlPattern": "*", "requestStage": "Request"}]})
            bootstrap["operations"].append({"operation": "Fetch.enable", "external_requests_intercepted": True})
            cdp.command("Performance.enable")
            bootstrap["operations"].append({"operation": "Performance.enable", "completed": True})
            registration = cdp.command("Page.addScriptToEvaluateOnNewDocument", {"source": RAF_INSTRUMENTATION})
            bootstrap["new_document_script_registration"] = {
                "returned": True, "identifier": registration.get("identifier"),
                "script_sha256": hashlib.sha256(RAF_INSTRUMENTATION.encode("utf-8")).hexdigest().upper(),
            }
            bootstrap["operations"].append({"operation": "register_existing_RAF_instrumentation_before_navigation",
                                             "completed": True})
            bootstrap["viewport"] = self._set_desktop_viewport(context="before_targeted_first_navigation")
            navigation_started = time.perf_counter()
            navigation = cdp.command("Page.navigate", {"url": app_url}, timeout=30)
            bootstrap["navigation"] = {
                "frame_id": navigation.get("frameId"), "loader_id": navigation.get("loaderId"),
                "loader_id_present": bool(navigation.get("loaderId")),
                "elapsed_ms": round((time.perf_counter() - navigation_started) * 1000, 3),
                "started_after_instrumentation_registration": True,
            }
            cdp.wait_for("window.__stage5RafInstalled === true && !!window.__stage5Lifecycle",
                         timeout=20, interval=0.05)
            cdp.wait_for(
                "document.readyState === 'complete' && location.hash.startsWith('#/galaxy')"
                " && !!document.querySelector('.galaxy-scene canvas')"
                " && window.__stage5Lifecycle.snapshot().workerMessages > 0"
                " && window.__stage5Lifecycle.snapshot().successfulLayoutResponses > 0"
                " && window.__stage5Lifecycle.snapshot().canvasDrawCalls > 0",
                timeout=90, interval=0.05,
            )
            if cdp.evaluate("location.origin") != f"http://127.0.0.1:{ctx.port}":
                raise AcceptanceError("targeted browser navigated outside its owned loopback origin")
            worker_lifecycle = cdp.evaluate("window.__stage5Lifecycle.snapshot()")
            api_loaded = cdp.collect_galaxy_api_bodies()
            snapshots = api_loaded.get("overview_snapshots") or []
            self.assertTrue(snapshots and snapshots[0].get("snapshot_token_present"),
                            "targeted setup did not observe the synthetic fixture overview snapshot")
            matching_responses = [row for row in worker_lifecycle.get("workerResponses", [])
                                  if row.get("matched_success")
                                  and row.get("identity", {}).get("dbUuid") == snapshots[0].get("db_uuid")
                                  and row.get("identity", {}).get("semanticRevision") == snapshots[0].get("semantic_revision")]
            self.assertTrue(matching_responses,
                            "targeted setup Worker success did not match the real current overview snapshot")
            first_matching_response = min(matching_responses, key=lambda row: float(row.get("received_at_ms") or 0))
            matching_draws = [sample for sample in worker_lifecycle.get("clearRectDurationSamples", [])
                              if float(sample.get("timestamp_ms") or 0)
                              >= float(first_matching_response.get("received_at_ms") or 0)]
            self.assertTrue(matching_draws,
                            "targeted setup lacked an actual Canvas clearRect draw after the matching Worker response")
            bootstrap["worker_canvas_readiness"] = {
                "overview_snapshot": snapshots[0],
                "worker_response": first_matching_response,
                "first_actual_canvas_draw_after_worker_ms": matching_draws[0].get("timestamp_ms"),
                "canvas_draw_calls": worker_lifecycle.get("canvasDrawCalls"),
                "initial_api_bodies": api_loaded,
                "category": "required fresh-page instrumentation/readiness setup; not counted as repeated feature acceptance",
            }
            self._close_galaxy_list_if_open()
            bootstrap["status"] = "completed"
            return bootstrap
        except Exception as exc:
            bootstrap["status"] = "failed"
            bootstrap["failure"] = f"{type(exc).__name__}: {exc}"
            raise

    def test_targeted_accessible_list_pages_and_canvas_hits(self) -> None:
        ctx = self.ctx
        cdp = ctx.cdp
        self._ensure_targeted_galaxy_bootstrap()
        record: dict[str, Any] = {
            "status": "in_progress", "dataset_size": int(ctx.dataset["size"]),
            "scope": "only the previously incomplete accessible-list reopen/clear/page path and actual Canvas node/relation hit interactions",
            "steps": {},
        }
        ctx.browser_functional["targeted_accessible_list_and_canvas_hits"] = record
        list_search = 'input[aria-label="在可访问列表中搜索领域或概念"]'
        list_button = 'button[aria-label="可访问列表"]'
        anchor_label = f"Stage 5 concept 000000 size {ctx.dataset['size']}"

        open_record: dict[str, Any] = {"operation": "open_real_accessible_list", "already_open": bool(
            cdp.evaluate("!!document.querySelector('.galaxy-list')")), "opened_by_real_button": False}
        if not open_record["already_open"]:
            open_record["opened_by_real_button"] = cdp.click(list_button)
            self.assertTrue(open_record["opened_by_real_button"],
                            "accessible list must reopen through its real visible control")
        cdp.wait_for("!!document.querySelector('.galaxy-list')", timeout=10, interval=0.05)
        cdp.wait_for(f"!!document.querySelector({json.dumps(list_search)})", timeout=10, interval=0.05)
        open_record["input_present"] = True
        self.assertTrue(cdp.replace_input(list_search, anchor_label),
                        "accessible-list search must accept a real fixture query before clear")
        cdp.wait_for(
            f"[...document.querySelectorAll('.galaxy-list__body li button')].some(e=>e.innerText.includes({json.dumps(anchor_label)}))",
            timeout=20, interval=0.05,
        )
        open_record["value_before_clear"] = cdp.evaluate(f"document.querySelector({json.dumps(list_search)})?.value ?? null")
        self.assertTrue(cdp.replace_input(list_search, ""),
                        "accessible-list search must clear through real input events")
        cdp.wait_for(f"document.querySelector({json.dumps(list_search)})?.value === ''", timeout=10, interval=0.05)
        cdp.wait_for("document.querySelectorAll('.galaxy-list__body li button').length > 0", timeout=20, interval=0.05)
        open_record["value_after_clear"] = cdp.evaluate(f"document.querySelector({json.dumps(list_search)})?.value ?? null")
        open_record["cleared_by_real_input"] = open_record["value_after_clear"] == ""
        record["steps"]["accessible_list_open_and_clear"] = open_record

        close_before_pages: dict[str, Any] = {
            "operation": "close_full_screen_list_before_scene_load_more_controls",
            "open_before": bool(cdp.evaluate("!!document.querySelector('.galaxy-list')")),
        }
        if close_before_pages["open_before"]:
            close_before_pages["closed_by_real_control"] = cdp.click('button[aria-label="关闭列表"]')
            self.assertTrue(close_before_pages["closed_by_real_control"],
                            "full-screen accessible list must close via its real control before scene paging")
            cdp.wait_for("!document.querySelector('.galaxy-list')", timeout=10, interval=0.05)
        close_before_pages["open_after"] = bool(cdp.evaluate("!!document.querySelector('.galaxy-list')"))
        self.assertFalse(close_before_pages["open_after"],
                         "scene load-more controls must not be clicked beneath the full-screen list modal")

        required_concepts = min(int(ctx.dataset["size"]), 2_000)
        required_links = min(int(ctx.dataset["links_created"]), 5_000)
        active_count_expr = "Number((document.querySelector('[data-testid=galaxy-active-concept-count]')?.textContent||'').match(/[0-9]+/)?.[0]||-1)"
        loaded_links_expr = "Number((document.querySelector('[data-testid=galaxy-loaded-relations-count]')?.textContent||'').match(/[0-9]+/)?.[0]||-1)"
        paging: dict[str, Any] = {
            "operation": "load_scene_pages_through_real_controls_with_list_closed",
            "required_concepts": required_concepts, "required_links": required_links,
            "concept_clicks": [], "link_clicks": [], "full_screen_list_closed_during_load": True,
        }
        active_count = int(cdp.evaluate(active_count_expr))
        if active_count < 0:
            self.fail("real active-concept count control was not available after closing the list")
        while active_count < required_concepts:
            self.assertLess(active_count, 2_000, "active concept cache exceeded its bounded context")
            cdp.evaluate("document.querySelector('[data-testid=galaxy-load-more-concepts]')?.scrollIntoView({block:'center'})")
            clicked = cdp.click('[data-testid="galaxy-load-more-concepts"]')
            paging["concept_clicks"].append({"count_before": active_count, "real_click_dispatched": clicked})
            self.assertTrue(clicked, "concept page must load through its real scene control")
            cdp.wait_for(f"{active_count_expr} > {active_count}", timeout=45, interval=0.05)
            active_count = int(cdp.evaluate(active_count_expr))
        loaded_link_count = int(cdp.evaluate(loaded_links_expr))
        if loaded_link_count < 0:
            self.fail("real loaded-relation count control was not available after closing the list")
        while loaded_link_count < required_links:
            cdp.evaluate("document.querySelector('[data-testid=galaxy-load-more-links]')?.scrollIntoView({block:'center'})")
            clicked = cdp.click('[data-testid="galaxy-load-more-links"]')
            paging["link_clicks"].append({"count_before": loaded_link_count, "real_click_dispatched": clicked})
            self.assertTrue(clicked, "relation page must load through its real scene control")
            cdp.wait_for(f"{loaded_links_expr} > {loaded_link_count}", timeout=45, interval=0.05)
            loaded_link_count = int(cdp.evaluate(loaded_links_expr))
        paging.update({"active_concepts_after": active_count, "loaded_links_after": loaded_link_count,
                       "concept_page_controls_clicked": len(paging["concept_clicks"]),
                       "link_page_controls_clicked": len(paging["link_clicks"])})
        self.assertLessEqual(active_count, 2_000, "active concept cache exceeded 2,000")
        self.assertGreaterEqual(loaded_link_count, required_links,
                                "real scene relation pages did not reach the synthetic fixture total")
        page_api_loaded = cdp.collect_galaxy_api_bodies()
        bootstrap_api = (ctx.browser_instrumentation.get("targeted_bootstrap", {})
                         .get("worker_canvas_readiness", {}).get("initial_api_bodies", {}))
        api_loaded = dict(page_api_loaded)
        for key in ("unique_concept_ids", "unique_link_ids"):
            api_loaded[key] = sorted(set(bootstrap_api.get(key, [])) | set(page_api_loaded.get(key, [])))
        for key in ("concept_page_sizes", "link_page_sizes", "overview_snapshots", "overview_totals",
                    "response_errors"):
            api_loaded[key] = [*bootstrap_api.get(key, []), *page_api_loaded.get(key, [])]
        for key in ("concept_items", "link_items"):
            api_loaded[key] = int(bootstrap_api.get(key, 0)) + int(page_api_loaded.get(key, 0))
        self.assertFalse(api_loaded["response_errors"], api_loaded["response_errors"])
        self.assertGreaterEqual(len(api_loaded["unique_concept_ids"]), required_concepts,
                                "browser responses did not contain every required synthetic concept page")
        self.assertGreaterEqual(len(api_loaded["unique_link_ids"]), required_links,
                                "browser responses did not contain every required synthetic relation page")
        paging["browser_api_page_evidence"] = api_loaded
        record["steps"]["real_scene_paging"] = paging

        reopen_record: dict[str, Any] = {"operation": "reopen_and_verify_accessible_rows_after_paging"}
        reopen_record["opened_by_real_button"] = cdp.click(list_button)
        self.assertTrue(reopen_record["opened_by_real_button"],
                        "accessible list must reopen through its real visible control after scene paging")
        cdp.wait_for("!!document.querySelector('.galaxy-list')", timeout=10, interval=0.05)
        cdp.wait_for(f"!!document.querySelector({json.dumps(list_search)})", timeout=10, interval=0.05)
        cdp.wait_for("document.querySelectorAll('.galaxy-list__body li button').length > 0", timeout=20, interval=0.05)
        reopen_record["row_count"] = int(cdp.evaluate("document.querySelectorAll('.galaxy-list__body li button').length"))
        reopen_record["search_value"] = cdp.evaluate(f"document.querySelector({json.dumps(list_search)})?.value ?? null")
        self.assertGreater(reopen_record["row_count"], 0, "accessible list exposed no rows after pagination")
        if reopen_record["search_value"]:
            self.assertTrue(cdp.replace_input(list_search, ""),
                            "accessible list must remain clearable after paging")
            cdp.wait_for(f"document.querySelector({json.dumps(list_search)})?.value === ''", timeout=10, interval=0.05)
        reopen_record["anchor_row_present"] = bool(cdp.evaluate(
            f"[...document.querySelectorAll('.galaxy-list__body li button')].some(e=>e.innerText.includes({json.dumps(anchor_label)}))"))
        self.assertTrue(reopen_record["anchor_row_present"], "anchor concept is not accessible after paging")
        self.assertTrue(cdp.click('button[aria-label="关闭列表"]'),
                        "accessible list must close through its real control before Canvas geometry collection")
        cdp.wait_for("!document.querySelector('.galaxy-list')", timeout=10, interval=0.05)
        reopen_record["closed_before_canvas_hit_testing"] = not bool(
            cdp.evaluate("!!document.querySelector('.galaxy-list')"))
        self.assertTrue(reopen_record["closed_before_canvas_hit_testing"],
                        "full-screen list remained open before Canvas hit testing")
        record["steps"]["accessible_list_reopen_after_paging"] = reopen_record

        cdp.wait_for(
            FRAME_SESSION_READY_JS.replace("__EXPECTED_SELECTED__", "saved.selected"),
            timeout=10, interval=0.05,
        )
        baseline = cdp.evaluate(FRAME_SCENE_OBSERVATION_JS)
        self.assertTrue(baseline and baseline.get("graphKeyMatchesFixture") and baseline.get("session"),
                        "Canvas node selection must start from the current synthetic fixture session")
        baseline_heading = str(baseline.get("detailHeading") or "")
        baseline_selected = baseline["session"].get("selected")
        baseline_draws = int(baseline.get("canvasDrawCalls") or 0)
        cdp.wait_for("window.__stage5Lifecycle.snapshot().canvasNodeCandidates.length > 0",
                     timeout=10, interval=0.05)
        node_hit = cdp.evaluate(FRAME_CANVAS_CANDIDATE_OBSERVATION_JS)
        if not isinstance(node_hit, dict):
            node_hit = {"observation_available": False, "unobstructedCandidates": []}
        node_candidates = list(node_hit.get("unobstructedCandidates") or [])
        node_observation_compact = {key: value for key, value in node_hit.items()
                                    if key != "unobstructedCandidates"}
        node_attempts: list[dict[str, Any]] = []
        selected_node_state: dict[str, Any] | None = None
        for candidate in reversed(node_candidates[-16:]):
            pointer_start = len(cdp.pointer_interactions)
            attempt: dict[str, Any] = {"candidate": candidate, "prechecked_unobstructed": True}
            clicked = cdp.click_at(float(candidate["x"]), float(candidate["y"]),
                                   expected_selector=".galaxy-scene canvas")
            attempt["trusted_canvas_click_dispatched"] = clicked
            if len(cdp.pointer_interactions) > pointer_start:
                attempt["pointer_interaction"] = cdp.pointer_interactions[-1]
            node_attempts.append(attempt)
            if not clicked:
                attempt["outcome"] = "candidate no longer passed the immediate real Canvas hit check"
                continue
            try:
                cdp.wait_for(
                    f"(document.querySelector('.galaxy-detail h2')?.textContent || '') !== {json.dumps(baseline_heading)}",
                    timeout=1.5, interval=0.05,
                )
            except Exception:
                attempt["outcome"] = "Canvas click left the real detail heading unchanged"
                continue
            heading_after_click = str(cdp.evaluate(
                "document.querySelector('.galaxy-detail h2')?.textContent?.trim() || ''"))
            attempt["detail_heading_after_click"] = heading_after_click
            fixture_size = int(ctx.dataset["size"])
            heading_prefix = "Stage 5 concept "
            heading_suffix = f" size {fixture_size}"
            heading_index = (heading_after_click[len(heading_prefix):-len(heading_suffix)]
                             if heading_after_click.startswith(heading_prefix)
                             and heading_after_click.endswith(heading_suffix) else "")
            if len(heading_index) != 6 or not heading_index.isdigit():
                attempt["outcome"] = "changed detail heading did not identify a fixture-bound concept"
                continue
            expected_selected_id = f"s5-{fixture_size}-{heading_index}"
            attempt["heading_bound_expected_selected_id"] = expected_selected_id
            try:
                cdp.wait_for(FRAME_SESSION_READY_JS.replace(
                                 "__EXPECTED_SELECTED__", json.dumps(expected_selected_id)),
                             timeout=10, interval=0.05)
                cdp.wait_for(f"window.__stage5Lifecycle.frameProbe().canvasDrawCalls > {baseline_draws}",
                             timeout=10, interval=0.05)
            except Exception as exc:
                attempt["outcome"] = f"heading-bound selection did not persist with a subsequent Canvas draw: {type(exc).__name__}: {exc}"
                continue
            observed_node_state = cdp.evaluate(FRAME_SCENE_OBSERVATION_JS)
            selected_id = (observed_node_state or {}).get("session", {}).get("selected")
            if (selected_id != expected_selected_id
                    or (observed_node_state or {}).get("detailHeading") != heading_after_click
                    or selected_id == baseline_selected):
                attempt["outcome"] = "persisted session did not match the real changed fixture heading"
                continue
            selected_node_state = observed_node_state
            attempt["outcome"] = "different fixture concept selected by a real unobstructed Canvas click"
            attempt["selected_id"] = (selected_node_state or {}).get("session", {}).get("selected")
            attempt["selected_heading"] = (selected_node_state or {}).get("detailHeading")
            break
        node_record = {
            "candidate_hit_observation": node_observation_compact,
            "attempts": node_attempts, "selected_state": selected_node_state,
            "selected_id_changed": bool(selected_node_state
                                         and selected_node_state.get("session", {}).get("selected") != baseline_selected),
            "draw_calls_before": baseline_draws,
            "draw_calls_after": (selected_node_state or {}).get("canvasDrawCalls"),
        }
        record["steps"]["real_canvas_node_selection"] = node_record
        if (not node_candidates or selected_node_state is None
                or selected_node_state.get("session", {}).get("selected") == baseline_selected):
            node_record["screenshot"] = cdp.screenshot("targeted-canvas-node-selection-miss")
            self.fail("targeted real Canvas node selection did not produce a different persisted fixture selection and draw")
        self.assertTrue(selected_node_state.get("graphKeyMatchesFixture"),
                        "Canvas node selection escaped the fixture-bound session")
        self.assertEqual(selected_node_state.get("dbUuid"), baseline.get("dbUuid"))
        self.assertGreater(int(selected_node_state.get("canvasDrawCalls") or 0), baseline_draws)

        relation_setup: dict[str, Any] = {"category": "fixture-anchor navigation for relation-curve geometry only; not a zoom-control assertion"}
        relation_setup["list_opened_by_real_button"] = cdp.click(list_button)
        self.assertTrue(relation_setup["list_opened_by_real_button"],
                        "accessible list must open for the relation-curve anchor setup")
        cdp.wait_for("!!document.querySelector('.galaxy-list')", timeout=10, interval=0.05)
        self.assertTrue(cdp.replace_input(list_search, anchor_label),
                        "relation-curve fixture anchor must be selected through the accessible list")
        cdp.wait_for(
            f"[...document.querySelectorAll('.galaxy-list__body li button')].some(e=>e.innerText.includes({json.dumps(anchor_label)}))",
            timeout=20, interval=0.05,
        )
        relation_draws_before_anchor = int(cdp.evaluate("window.__stage5Lifecycle.frameProbe().canvasDrawCalls") or 0)
        self.assertTrue(cdp.click_text(".galaxy-list__body li button", anchor_label),
                        "relation-curve setup anchor must be selected through its real accessible row")
        cdp.wait_for(f"document.querySelector('.galaxy-detail h2')?.textContent?.includes({json.dumps(anchor_label)})",
                     timeout=15, interval=0.05)
        self.assertTrue(cdp.click('button[aria-label="关闭列表"]'),
                        "accessible list must close before relation-curve Canvas hit testing")
        cdp.wait_for("!document.querySelector('.galaxy-list')", timeout=10, interval=0.05)
        cdp.wait_for(f"window.__stage5Lifecycle.frameProbe().canvasDrawCalls > {relation_draws_before_anchor}",
                     timeout=10, interval=0.05)
        cdp.wait_for(FRAME_SESSION_READY_JS.replace("__EXPECTED_SELECTED__", json.dumps(str(ctx.dataset["first_id"]))),
                     timeout=10, interval=0.05)
        cdp.wait_for("window.__stage5Lifecycle.snapshot().canvasLinkCandidates.length > 0",
                     timeout=10, interval=0.05)
        anchor_state = cdp.evaluate(FRAME_SCENE_OBSERVATION_JS)
        relation_setup.update({"anchor_id": str(ctx.dataset["first_id"]),
                               "anchor_heading": (anchor_state or {}).get("detailHeading"),
                               "anchor_session": (anchor_state or {}).get("session"),
                               "draw_calls_before_after": [relation_draws_before_anchor,
                                                            (anchor_state or {}).get("canvasDrawCalls")],
                               "list_closed_before_relation_geometry": not bool(
                                   cdp.evaluate("!!document.querySelector('.galaxy-list')"))})
        self.assertTrue(anchor_state and anchor_state.get("graphKeyMatchesFixture")
                        and anchor_state.get("session", {}).get("selected") == str(ctx.dataset["first_id"])
                        and anchor_state.get("detailHeading") == anchor_label,
                        "relation-curve anchor setup did not remain bound to the current fixture")
        record["steps"]["relation_curve_setup"] = relation_setup

        link_hit_js = FRAME_CANVAS_CANDIDATE_OBSERVATION_JS.replace(
            "canvasNodeCandidates", "canvasLinkCandidates")
        link_hit = cdp.evaluate(link_hit_js)
        if not isinstance(link_hit, dict):
            link_hit = {"observation_available": False, "unobstructedCandidates": []}
        link_candidates = list(link_hit.get("unobstructedCandidates") or [])
        link_observation_compact = {key: value for key, value in link_hit.items()
                                    if key != "unobstructedCandidates"}
        relation_before = str(cdp.evaluate(
            "document.querySelector('.galaxy-detail__selected-relation b')?.textContent?.trim() || ''"))
        relation_draws_before = int(cdp.evaluate("window.__stage5Lifecycle.frameProbe().canvasDrawCalls") or 0)
        relation_attempts: list[dict[str, Any]] = []
        selected_relation: dict[str, Any] | None = None
        for candidate in reversed(link_candidates[-16:]):
            pointer_start = len(cdp.pointer_interactions)
            attempt = {"candidate": candidate, "prechecked_unobstructed": True}
            clicked = cdp.click_at(float(candidate["x"]), float(candidate["y"]),
                                   expected_selector=".galaxy-scene canvas")
            attempt["trusted_canvas_click_dispatched"] = clicked
            if len(cdp.pointer_interactions) > pointer_start:
                attempt["pointer_interaction"] = cdp.pointer_interactions[-1]
            relation_attempts.append(attempt)
            if not clicked:
                attempt["outcome"] = "curve candidate failed the immediate real Canvas hit check"
                continue
            try:
                cdp.wait_for(
                    f"(document.querySelector('.galaxy-detail__selected-relation b')?.textContent?.trim() || '') !== {json.dumps(relation_before)}"
                    " && !!document.querySelector('.galaxy-detail__selected-relation b')?.textContent?.trim()",
                    timeout=1.5, interval=0.05,
                )
            except Exception:
                attempt["outcome"] = "Canvas curve click did not select a visible relationship"
                continue
            try:
                cdp.wait_for(f"window.__stage5Lifecycle.frameProbe().canvasDrawCalls > {relation_draws_before}",
                             timeout=10, interval=0.05)
            except Exception:
                attempt["outcome"] = "relationship selection lacked a subsequent actual Canvas draw"
                continue
            after = cdp.evaluate(FRAME_SCENE_OBSERVATION_JS)
            text = cdp.evaluate("document.querySelector('.galaxy-detail__selected-relation b')?.textContent?.trim() || ''")
            selected_relation = {"candidate": candidate, "selected_relation": text,
                                 "scene_state": after,
                                 "draw_calls_before": relation_draws_before,
                                 "draw_calls_after": (after or {}).get("canvasDrawCalls")}
            attempt["outcome"] = "real Canvas relation curve selected a relationship"
            attempt["selected_relation"] = text
            break
        relation_record = {
            "candidate_hit_observation": link_observation_compact,
            "attempts": relation_attempts, "selected_relation": selected_relation,
            "baseline_relation_text": relation_before,
        }
        record["steps"]["real_canvas_relation_curve_selection"] = relation_record
        if not link_candidates or selected_relation is None:
            relation_record["screenshot"] = cdp.screenshot("targeted-canvas-relation-selection-miss")
            self.fail("targeted real Canvas relation-curve selection did not produce a visible selected relationship")
        self.assertTrue((selected_relation.get("scene_state") or {}).get("graphKeyMatchesFixture"),
                        "relation selection did not remain bound to the synthetic fixture")
        record["status"] = "passed_targeted_gaps_only"

    def test_targeted_canvas_camera_drag_and_overview_reset(self) -> None:
        self._ensure_targeted_galaxy_bootstrap()
        self._run_frame_time_smoke_for_current_dataset()

    def test_production_bundle_galaxy_behavior_and_accessibility_matrix(self) -> None:
        ctx = self.ctx
        cdp = ctx.cdp
        self.addCleanup(self._restore_galaxy_scene)
        cdp.command("Page.enable")
        cdp.command("Debugger.enable")
        cdp.command("Runtime.enable")
        cdp.command("Network.enable", {"maxTotalBufferSize": 64 * 1024 * 1024, "maxResourceBufferSize": 8 * 1024 * 1024})
        cdp.command("Fetch.enable", {"patterns": [{"urlPattern": "*", "requestStage": "Request"}]})
        cdp.command("Performance.enable")
        # getDOMCounters is a read-only sampling method; Memory.enable is not
        # required and is not present on every bundled Edge CDP protocol.
        app_url = f"http://127.0.0.1:{ctx.port}/#/galaxy"
        event_start = len(cdp.events)
        ctx.browser_instrumentation.update({"app_url": app_url,
                                            "cdp_event_start_index": event_start,
                                            "new_document_script_registration": {"attempted": True}})
        ctx.record_browser_phase("before_new_document_script_registration")
        try:
            registration = cdp.command("Page.addScriptToEvaluateOnNewDocument", {"source": RAF_INSTRUMENTATION})
            ctx.browser_instrumentation["new_document_script_registration"] = {
                "attempted": True, "returned": True, "identifier": registration.get("identifier"),
            }
        except Exception as exc:
            ctx.browser_instrumentation["new_document_script_registration"] = {
                "attempted": True, "returned": False,
                "error": f"{type(exc).__name__}: {exc}",
            }
            raise
        ctx.record_browser_phase("after_new_document_script_registration",
                                 details={"identifier": registration.get("identifier")})
        initial_desktop_viewport = self._set_desktop_viewport(
            context="before_first_app_navigation",
        )
        ctx.browser_instrumentation["initial_emulated_viewport"] = initial_desktop_viewport
        navigation_started_utc = utc_now()
        navigation_started_monotonic = time.perf_counter()
        ctx.browser_instrumentation["first_app_navigation"] = {
            "url": app_url, "started_at_utc": navigation_started_utc,
            "started_after_script_registration": True,
        }
        try:
            navigation = cdp.command("Page.navigate", {"url": app_url})
            ctx.browser_instrumentation["first_app_navigation"].update({
                "command_returned": True,
                "elapsed_ms": round((time.perf_counter() - navigation_started_monotonic) * 1000, 3),
                "frame_id": navigation.get("frameId"),
                "loader_id": navigation.get("loaderId"),
                "loader_id_present": bool(navigation.get("loaderId")),
                "error_text": navigation.get("errorText"),
                "is_download": navigation.get("isDownload", False),
            })
        except Exception as exc:
            ctx.browser_instrumentation["first_app_navigation"].update({
                "command_returned": False,
                "elapsed_ms": round((time.perf_counter() - navigation_started_monotonic) * 1000, 3),
                "error": f"{type(exc).__name__}: {exc}",
            })
            raise
        ctx.record_browser_phase("after_first_app_navigation_command",
                                 details=ctx.browser_instrumentation["first_app_navigation"])
        observer_started = time.perf_counter()
        try:
            cdp.wait_for("window.__stage5RafInstalled === true && !!window.__stage5Lifecycle", timeout=15)
            ctx.browser_instrumentation["observer_installation"] = {
                "installed": True,
                "elapsed_ms": round((time.perf_counter() - observer_started) * 1000, 3),
                "probe": cdp.evaluate("({installed:window.__stage5RafInstalled === true, lifecycle:!!window.__stage5Lifecycle, navigation:performance.getEntriesByType('navigation')[0] ? {startTime:performance.getEntriesByType('navigation')[0].startTime,responseStart:performance.getEntriesByType('navigation')[0].responseStart} : null})"),
            }
        except Exception as exc:
            ctx.browser_instrumentation["observer_installation"] = {
                "installed": False,
                "elapsed_ms": round((time.perf_counter() - observer_started) * 1000, 3),
                "error": f"{type(exc).__name__}: {exc}",
            }
            raise
        ctx.record_browser_phase("observer_installed",
                                 details=ctx.browser_instrumentation["observer_installation"])
        loaded = cdp.wait_for("document.readyState === 'complete' && !!document.querySelector('.galaxy-scene')", timeout=90)
        self.assertTrue(loaded)
        cdp.wait_for("!!document.querySelector('.galaxy-scene canvas')", timeout=90)
        cdp.wait_for("window.__stage5Lifecycle && window.__stage5Lifecycle.snapshot().workerMessages > 0 && window.__stage5Lifecycle.snapshot().workerPayloadMaxConcepts > 0 && window.__stage5Lifecycle.snapshot().successfulLayoutResponses > 0", timeout=90)
        cdp.wait_for("window.__stage5Lifecycle.snapshot().canvasDrawCalls > 0", timeout=90)
        self.assertEqual(cdp.evaluate("location.origin"), f"http://127.0.0.1:{ctx.port}")
        applied = cdp.evaluate("window.__stage5Lifecycle.snapshot()")
        self.assertGreaterEqual(int(applied["workerMessages"]), 1)
        self.assertGreaterEqual(int(applied["successfulLayoutResponses"]), 1,
                                "a real Worker success with matching request identity and position ids must be observed")
        self.assertGreaterEqual(int(applied["canvasDrawCalls"]), 1,
                                "first screen requires an actual scene Canvas 2D drawing operation")
        self.assertTrue(cdp.click('button[aria-label="可访问列表"]'), "equivalent concept list must be user-operable")
        cdp.wait_for("document.querySelectorAll('.galaxy-list__body li button').length > 0", timeout=45)
        list_search = 'input[aria-label="在可访问列表中搜索领域或概念"]'
        start_label = f"Stage 5 concept 000000 size {ctx.dataset['size']}"
        self.assertTrue(cdp.replace_input(list_search, start_label))
        cdp.wait_for(f"[...document.querySelectorAll('.galaxy-list__body li button')].some(e=>e.innerText.includes({json.dumps(start_label)}))", timeout=30)
        self.assertTrue(cdp.click_text(".galaxy-list__body li button", start_label),
                        "must select the actual start concept from the accessible list")
        cdp.wait_for(f"document.querySelector('.galaxy-detail h2')?.textContent?.includes({json.dumps(start_label)})", timeout=20)
        self._close_galaxy_list_if_open()
        self.assertTrue(cdp.click_text(".galaxy-detail button", "设为起点"),
                        "selected concept must drive the production path-start control")
        input_selector = 'input[aria-label="搜索概念"]'
        selected_label = f"Stage 5 concept {int(ctx.dataset['size']) - 1:06d} size {ctx.dataset['size']}"
        query_a = f"Stage 5 concept 000001 size {ctx.dataset['size']}"
        query_b = str(ctx.dataset["remote_alias"])

        def search_network_records(query: str, before_ids: set[str]) -> list[dict[str, Any]]:
            records = []
            for request_id, entry in cdp.network.items():
                if request_id in before_ids:
                    continue
                parsed = urllib.parse.urlsplit(str(entry.get("url", "")))
                query_values = urllib.parse.parse_qs(parsed.query, keep_blank_values=True).get("query", [])
                if parsed.path != f"{API_PREFIX}/search" or query_values != [query]:
                    continue
                record = {"request_id": request_id, "path": parsed.path, "query": query,
                          "method": entry.get("method"), "status": entry.get("status"),
                          "loading_failed": entry.get("loadingFailed")}
                for source_key, target_key in (
                        ("observed_monotonic", "request_observed_monotonic"),
                        ("response_received_monotonic", "response_received_monotonic"),
                        ("loading_finished_monotonic", "loading_finished_monotonic")):
                    value = entry.get(source_key)
                    record[target_key] = value
                    record[f"{target_key}_elapsed_ms"] = round(
                        (float(value) - ctx.started_monotonic) * 1000, 3
                    ) if isinstance(value, (int, float)) else None
                record["loading_finished"] = entry.get("loading_finished_timestamp") is not None
                records.append(record)
            return sorted(records, key=lambda item: item.get("request_observed_monotonic") or 0)

        def performance_resource_records(query: str) -> list[dict[str, Any]]:
            expression = (
                "performance.getEntriesByType('resource').map(entry=>{"
                "const url=new URL(entry.name,location.href);"
                "return {path:url.pathname,query:url.searchParams.get('query'),start_time_ms:entry.startTime,"
                "response_start_time_ms:entry.responseStart,response_end_time_ms:entry.responseEnd,"
                "duration_ms:entry.duration,initiator_type:entry.initiatorType,"
                "performance_time_origin_ms:performance.timeOrigin};"
                "}).filter(row=>row.path===" + json.dumps(f"{API_PREFIX}/search")
                + "&&row.query===" + json.dumps(query) + ")"
            )
            return cdp.evaluate(expression) or []

        race: dict[str, Any] = {
            "status": "in_progress",
            "query_a": query_a,
            "query_b": query_b,
            "query_b_target_label": selected_label,
            "initial_selected_label": start_label,
            "expected_input_to_enter_window_ms": 220,
            "input_method": "CDP Input.dispatchKeyEvent Ctrl+A/Backspace + Input.insertText + Enter, sent in order without response round-trips",
            "product_state_mutation": False,
        }
        ctx.browser_functional["production_search_keyboard_race"] = race
        query_a_before_ids = set(cdp.network)
        self.assertTrue(cdp.replace_input(input_selector, query_a))
        cdp.wait_for(
            f"[...document.querySelectorAll('.galaxy-search__results button')].some(e=>e.innerText.includes({json.dumps(query_a)}))",
            timeout=40,
        )
        query_a_result = cdp.evaluate(
            "(()=>({performance_time_ms:performance.now(),wall_clock_utc:new Date().toISOString(),"
            "input_value:document.querySelector('input[aria-label=\\\"搜索概念\\\"]')?.value||'',"
            "result_labels:[...document.querySelectorAll('.galaxy-search__results button')].map(e=>e.innerText.trim()),"
            "selected_label:document.querySelector('.galaxy-detail h2')?.textContent?.trim()||null}))()"
        )
        query_a_requests = search_network_records(query_a, query_a_before_ids)
        race["query_a_result"] = query_a_result
        race["query_a_network"] = query_a_requests
        self.assertIn(query_a, " ".join(query_a_result.get("result_labels", [])))
        self.assertTrue(any(row.get("status") == 200 and row.get("loading_finished")
                            for row in query_a_requests),
                        f"query A must have a completed real Galaxy search response: {query_a_requests}")

        observer_script = f"""(()=>{{
          const selector={json.dumps(input_selector)};
          if(window.__stage5SearchRaceObserver)return {{attached:false,reason:'already attached'}};
          const events=[];
          const record=(kind,event)=>{{
            if(event.target?.matches?.(selector))events.push({{
              kind,key:event.key||null,value:event.target.value,
              input_type:event.inputType||null,data:event.data||null,is_trusted:event.isTrusted===true,
              performance_time_ms:performance.now(),wall_clock_utc:new Date().toISOString(),
              visible_result_labels:[...document.querySelectorAll('.galaxy-search__results button')].map(e=>e.innerText.trim()),
              selected_label:document.querySelector('.galaxy-detail h2')?.textContent?.trim()||null
            }});
          }};
          const onInput=event=>record('input',event);
          const onKeydown=event=>{{if(event.key==='Enter')record('keydown_enter',event)}};
          document.addEventListener('input',onInput,true);
          document.addEventListener('keydown',onKeydown,true);
          window.__stage5SearchRaceObserver={{events,onInput,onKeydown}};
          return {{attached:true,input_focused:document.activeElement?.matches(selector)===true}};
        }})()"""
        observer_setup = cdp.evaluate(observer_script)
        observer_attached = bool(observer_setup and observer_setup.get("attached"))
        race["observer_setup"] = observer_setup
        race_error: Exception | None = None
        race_traceback = None
        observer_cleanup_error: Exception | None = None
        try:
            self.assertTrue(observer_attached, observer_setup)
            input_state = cdp.evaluate(
                "(()=>({focused:document.activeElement===document.querySelector('input[aria-label=\\\"搜索概念\\\"]'),"
                "value:document.querySelector('input[aria-label=\\\"搜索概念\\\"]')?.value||''}))()"
            )
            race["input_state_before_b"] = input_state
            self.assertTrue(input_state and input_state.get("focused"),
                            "search input must remain actually focused before the immediate B sequence")
            query_b_before_ids = set(cdp.network)
            query_b_resource_timing_before = performance_resource_records(query_b)
            query_b_resource_timing_before_keys = {
                (str(row.get("path")), str(row.get("query")), float(row.get("start_time_ms")))
                for row in query_b_resource_timing_before
                if isinstance(row.get("start_time_ms"), (int, float))
            }
            race["query_b_resource_timing_before"] = query_b_resource_timing_before
            b_commands = [
                ("Input.dispatchKeyEvent", {"type": "keyDown", "key": "Control", "code": "ControlLeft",
                                             "windowsVirtualKeyCode": 17, "nativeVirtualKeyCode": 17, "modifiers": 2}),
                ("Input.dispatchKeyEvent", {"type": "keyDown", "key": "a", "code": "KeyA",
                                             "windowsVirtualKeyCode": 65, "nativeVirtualKeyCode": 65, "modifiers": 2}),
                ("Input.dispatchKeyEvent", {"type": "keyUp", "key": "a", "code": "KeyA",
                                             "windowsVirtualKeyCode": 65, "nativeVirtualKeyCode": 65, "modifiers": 2}),
                ("Input.dispatchKeyEvent", {"type": "keyUp", "key": "Control", "code": "ControlLeft",
                                             "windowsVirtualKeyCode": 17, "nativeVirtualKeyCode": 17}),
                ("Input.dispatchKeyEvent", {"type": "keyDown", "key": "Backspace", "code": "Backspace",
                                             "windowsVirtualKeyCode": 8, "nativeVirtualKeyCode": 8}),
                ("Input.dispatchKeyEvent", {"type": "keyUp", "key": "Backspace", "code": "Backspace",
                                             "windowsVirtualKeyCode": 8, "nativeVirtualKeyCode": 8}),
                ("Input.insertText", {"text": query_b}),
                ("Input.dispatchKeyEvent", {"type": "keyDown", "key": "Enter", "code": "Enter",
                                             "windowsVirtualKeyCode": 13, "nativeVirtualKeyCode": 13}),
                ("Input.dispatchKeyEvent", {"type": "keyUp", "key": "Enter", "code": "Enter",
                                             "windowsVirtualKeyCode": 13, "nativeVirtualKeyCode": 13}),
            ]
            b_commands_sent = cdp.dispatch_input_sequence(b_commands)
            race["b_input_and_immediate_enter_commands"] = b_commands_sent
            insert_command = next(row for row in b_commands_sent
                                  if row["method"] == "Input.insertText")
            enter_command = next(row for row in b_commands_sent
                                 if row["method"] == "Input.dispatchKeyEvent"
                                 and row["params"].get("type") == "keyDown"
                                 and row["params"].get("key") == "Enter")
            command_interval_ms = round(
                (float(enter_command["sent_monotonic"]) - float(insert_command["sent_monotonic"])) * 1000, 3
            )
            observer_events = cdp.evaluate(
                "window.__stage5SearchRaceObserver?.events||[]"
            ) or []
            b_input_event = next((row for row in reversed(observer_events)
                                  if row.get("kind") == "input" and row.get("value") == query_b), None)
            immediate_enter_event = next((row for row in reversed(observer_events)
                                          if row.get("kind") == "keydown_enter" and row.get("value") == query_b), None)
            after_immediate_enter = cdp.evaluate(
                "(()=>({performance_time_ms:performance.now(),wall_clock_utc:new Date().toISOString(),"
                "input_value:document.querySelector('input[aria-label=\\\"搜索概念\\\"]')?.value||'',"
                "selected_label:document.querySelector('.galaxy-detail h2')?.textContent?.trim()||null}))()"
            )
            race.update({
                "observer_events_after_immediate_enter": observer_events,
                "b_input_event": b_input_event,
                "immediate_enter_event": immediate_enter_event,
                "command_interval_inserttext_to_enter_ms": command_interval_ms,
                "browser_event_interval_input_to_enter_ms": round(
                    float(immediate_enter_event["performance_time_ms"])
                    - float(b_input_event["performance_time_ms"]), 3
                ) if b_input_event and immediate_enter_event else None,
                "after_immediate_enter": after_immediate_enter,
                "b_search_requests_observed_before_wait": search_network_records(query_b, query_b_before_ids),
            })
            self.assertTrue(b_input_event and b_input_event.get("is_trusted"),
                            f"query B must reach the real input through a trusted browser event: {observer_events}")
            self.assertTrue(immediate_enter_event and immediate_enter_event.get("is_trusted"),
                            f"immediate Enter must be a trusted browser keyboard event: {observer_events}")
            self.assertEqual(b_input_event.get("value"), query_b)
            self.assertEqual(immediate_enter_event.get("value"), query_b)
            self.assertGreaterEqual(float(race["browser_event_interval_input_to_enter_ms"]), 0.0)
            self.assertLess(float(race["browser_event_interval_input_to_enter_ms"]), 220.0,
                            "Enter must occur inside the product's 220 ms search debounce window")
            self.assertNotEqual(after_immediate_enter.get("selected_label"), query_a,
                                "immediate Enter on query B must not select query A's stale result")
            self.assertEqual(after_immediate_enter.get("selected_label"), start_label,
                             "immediate B Enter must leave the existing selection intact until B results arrive")

            cdp.wait_for(
                f"[...document.querySelectorAll('.galaxy-search__results button')].some(e=>e.innerText.includes({json.dumps(selected_label)}))",
                timeout=40,
            )
            query_b_result = cdp.evaluate(
                "(()=>({performance_time_ms:performance.now(),wall_clock_utc:new Date().toISOString(),"
                "input_value:document.querySelector('input[aria-label=\\\"搜索概念\\\"]')?.value||'',"
                "result_labels:[...document.querySelectorAll('.galaxy-search__results button')].map(e=>e.innerText.trim()),"
                "selected_label:document.querySelector('.galaxy-detail h2')?.textContent?.trim()||null}))()"
            )
            query_b_requests = search_network_records(query_b, query_b_before_ids)
            query_b_resource_timing_all = performance_resource_records(query_b)
            query_b_resource_timing_new = [
                row for row in query_b_resource_timing_all
                if isinstance(row.get("start_time_ms"), (int, float))
                and (str(row.get("path")), str(row.get("query")), float(row["start_time_ms"]))
                not in query_b_resource_timing_before_keys
            ]
            race["query_b_result"] = query_b_result
            race["query_b_network"] = query_b_requests
            race["query_b_resource_timing_all"] = query_b_resource_timing_all
            race["query_b_resource_timing_new"] = query_b_resource_timing_new
            b_resource_starts = [float(row["start_time_ms"]) for row in query_b_resource_timing_new]
            enter_event_time_ms = float(immediate_enter_event["performance_time_ms"])
            race["query_b_resource_timing_starts_after_immediate_enter"] = bool(
                b_resource_starts and min(b_resource_starts) > enter_event_time_ms
            )
            self.assertTrue(any(row.get("status") == 200 and row.get("loading_finished")
                                for row in query_b_requests),
                            f"query B must reach a completed real Galaxy search response: {query_b_requests}")
            self.assertTrue(race["query_b_resource_timing_starts_after_immediate_enter"],
                "browser PerformanceResourceTiming must show the new query B request started after immediate Enter")
            enter_after_result = cdp.dispatch_input_sequence([
                ("Input.dispatchKeyEvent", {"type": "keyDown", "key": "Enter", "code": "Enter",
                                             "windowsVirtualKeyCode": 13, "nativeVirtualKeyCode": 13}),
                ("Input.dispatchKeyEvent", {"type": "keyUp", "key": "Enter", "code": "Enter",
                                             "windowsVirtualKeyCode": 13, "nativeVirtualKeyCode": 13}),
            ])
            cdp.wait_for(
                f"document.querySelector('.galaxy-detail h2')?.textContent?.includes({json.dumps(selected_label)})",
                timeout=20,
            )
            race["enter_after_b_result_commands"] = enter_after_result
            race["selected_after_confirmed_b_enter"] = cdp.evaluate(
                "document.querySelector('.galaxy-detail h2')?.textContent?.trim()||null"
            )
            self.assertEqual(race["selected_after_confirmed_b_enter"], selected_label)
            race["status"] = "passed"
        except Exception as exc:
            race["status"] = "failed"
            race["error"] = f"{type(exc).__name__}: {exc}"
            race_error = exc
            race_traceback = exc.__traceback__
        finally:
            try:
                cleanup = cdp.evaluate(
                    "(()=>{const observer=window.__stage5SearchRaceObserver;if(!observer)return {removed:false,reason:'observer missing'};"
                    "document.removeEventListener('input',observer.onInput,true);"
                    "document.removeEventListener('keydown',observer.onKeydown,true);"
                    "const events=observer.events;delete window.__stage5SearchRaceObserver;return {removed:true,event_count:events.length}})()"
                )
                race["observer_cleanup"] = cleanup
                if not cleanup or not cleanup.get("removed"):
                    raise AcceptanceError(f"search race event observer cleanup did not confirm removal: {cleanup}")
            except Exception as exc:
                observer_cleanup_error = exc
                race["observer_cleanup_error"] = f"{type(exc).__name__}: {exc}"
        if race_error is not None:
            if observer_cleanup_error is not None:
                race_error.add_note(f"search race observer cleanup also failed: {type(observer_cleanup_error).__name__}: {observer_cleanup_error}")
            raise race_error.with_traceback(race_traceback)
        if observer_cleanup_error is not None:
            raise observer_cleanup_error

        self.assertTrue(cdp.replace_input(input_selector, ""), "search input must clear before the separate mouse path")
        self.assertTrue(cdp.replace_input(input_selector, query_b))
        cdp.wait_for(f"[...document.querySelectorAll('.galaxy-search__results button')].some(e=>e.innerText.includes({json.dumps(selected_label)}))", timeout=40)
        self.assertTrue(cdp.click_text(".galaxy-search__results button", selected_label),
                        "unloaded remote alias result must be selectable in the actual Galaxy UI")
        cdp.wait_for(f"document.querySelector('.galaxy-detail h2')?.textContent?.includes({json.dumps(selected_label)})", timeout=20)
        self.assertTrue(cdp.click_text(".galaxy-detail button", "设为终点"),
                        "selected remote concept must drive the production path-end control")
        cdp.wait_for("document.querySelector('.galaxy-path__chain')?.innerText.includes('Stage 5 concept 000000')", timeout=45)
        visible_path = cdp.evaluate("document.querySelector('.galaxy-path__chain')?.innerText || ''")
        self.assertIn(start_label, visible_path)
        self.assertIn(selected_label, visible_path)
        self.assertTrue(cdp.click('button[aria-label="放大"]'))
        self.assertTrue(cdp.click('button[aria-label="缩小"]'))
        list_clear_record: dict[str, Any] = {
            "operation": "clear_accessible_list_search_before_page_loading",
            "list_open_before": bool(cdp.evaluate("!!document.querySelector('.galaxy-list')")),
            "opened_by_real_button": False,
            "input_selector": list_search,
            "input_present": False,
        }
        ctx.browser_functional["accessible_list_search_clear"] = list_clear_record
        if not list_clear_record["list_open_before"]:
            list_clear_record["opened_by_real_button"] = cdp.click('button[aria-label="可访问列表"]')
            self.assertTrue(list_clear_record["opened_by_real_button"],
                            "accessible list must reopen through its real button before clearing its search")
        cdp.wait_for("!!document.querySelector('.galaxy-list')", timeout=10, interval=0.05)
        cdp.wait_for(f"!!document.querySelector({json.dumps(list_search)})", timeout=10, interval=0.05)
        list_clear_record["input_present"] = True
        list_clear_record["value_before"] = cdp.evaluate(
            f"document.querySelector({json.dumps(list_search)})?.value ?? null")
        self.assertTrue(cdp.replace_input(list_search, ""), "accessible-list search must be cleared before page loading")
        list_clear_record["value_after"] = cdp.evaluate(
            f"document.querySelector({json.dumps(list_search)})?.value ?? null")
        list_clear_record["cleared_by_trusted_input"] = list_clear_record["value_after"] == ""
        cdp.wait_for("document.querySelectorAll('.galaxy-list__body li button').length > 0", timeout=30)
        list_clear_record["rows_after_clear"] = int(
            cdp.evaluate("document.querySelectorAll('.galaxy-list__body li button').length"))
        list_clear_record["closed_before_scene_page_controls"] = cdp.click('button[aria-label="关闭列表"]')
        self.assertTrue(list_clear_record["closed_before_scene_page_controls"],
                        "full-screen accessible list must close through its real control before scene paging")
        cdp.wait_for("!document.querySelector('.galaxy-list')", timeout=10, interval=0.05)
        required_concepts = min(int(ctx.dataset["size"]), 2_000)
        required_links = min(int(ctx.dataset["links_created"]), 5_000)
        active_count_expr = "Number((document.querySelector('[data-testid=galaxy-active-concept-count]')?.textContent||'').match(/[0-9]+/)?.[0]||-1)"
        loaded_links_expr = "Number((document.querySelector('[data-testid=galaxy-loaded-relations-count]')?.textContent||'').match(/[0-9]+/)?.[0]||-1)"
        active_count = int(cdp.evaluate(active_count_expr))
        while active_count < required_concepts:
            self.assertLess(active_count, 2_000, "active concept cache exceeded its bounded context")
            cdp.evaluate("document.querySelector('[data-testid=galaxy-load-more-concepts]')?.scrollIntoView({block:'center'})")
            self.assertTrue(cdp.click('[data-testid="galaxy-load-more-concepts"]'),
                            "all required concept context must be loaded by the real scene control")
            cdp.wait_for(f"{active_count_expr} > {active_count}", timeout=45)
            active_count = int(cdp.evaluate(active_count_expr))
        self.assertLessEqual(active_count, 2_000, "actual active concept cache exceeded 2,000")
        loaded_link_count = int(cdp.evaluate(loaded_links_expr))
        while loaded_link_count < required_links:
            cdp.evaluate("document.querySelector('[data-testid=galaxy-load-more-links]')?.scrollIntoView({block:'center'})")
            self.assertTrue(cdp.click('[data-testid="galaxy-load-more-links"]'),
                            "5000-link context must be loaded through the real scene control")
            cdp.wait_for(f"{loaded_links_expr} > {loaded_link_count}", timeout=45)
            loaded_link_count = int(cdp.evaluate(loaded_links_expr))
        api_loaded = cdp.collect_galaxy_api_bodies()
        self.assertFalse(api_loaded["response_errors"], api_loaded["response_errors"])
        self.assertGreaterEqual(len(api_loaded["unique_concept_ids"]), required_concepts,
                                "real UI did not fetch the required concept pages")
        self.assertGreaterEqual(len(api_loaded["unique_link_ids"]), required_links,
                                "real UI did not fetch the required relation pages")
        snapshot_ids = api_loaded["overview_snapshots"]
        reopen_list_record: dict[str, Any] = {"operation": "reopen_accessible_list_after_scene_paging"}
        reopen_list_record["opened_by_real_button"] = cdp.click('button[aria-label="可访问列表"]')
        self.assertTrue(reopen_list_record["opened_by_real_button"],
                        "accessible list must reopen through its real control after page loading")
        cdp.wait_for("!!document.querySelector('.galaxy-list')", timeout=10, interval=0.05)
        cdp.wait_for("document.querySelectorAll('.galaxy-list__body li button').length > 0", timeout=20, interval=0.05)
        list_rows = int(cdp.evaluate("document.querySelectorAll('.galaxy-list__body li button').length"))
        self.assertGreater(list_rows, 0, "accessible list remains available after snapshot page loading")
        reopen_list_record["row_count"] = list_rows
        reopen_list_record["search_value"] = cdp.evaluate(
            f"document.querySelector({json.dumps(list_search)})?.value ?? null")
        self.assertTrue(cdp.click('button[aria-label="关闭列表"]'),
                        "accessible list must close through its real control before Canvas hit testing")
        cdp.wait_for("!document.querySelector('.galaxy-list')", timeout=15, interval=0.05)
        reopen_list_record["closed_before_canvas_hit_testing"] = not bool(
            cdp.evaluate("!!document.querySelector('.galaxy-list')"))
        self.assertTrue(reopen_list_record["closed_before_canvas_hit_testing"],
                        "accessible list overlay must be absent before Canvas candidate geometry is read")
        ctx.browser_functional["accessible_list_reopen_after_paging"] = reopen_list_record
        accessible_list_close_record: dict[str, Any] = {
            "operation": "close_accessible_list_before_canvas_hit_testing",
            "open_before": bool(cdp.evaluate("!!document.querySelector('.galaxy-list')")),
            "closed_by_real_control": False,
        }
        if accessible_list_close_record["open_before"]:
            accessible_list_close_record["closed_by_real_control"] = cdp.click('button[aria-label="关闭列表"]')
            self.assertTrue(accessible_list_close_record["closed_by_real_control"],
                            "accessible list must close through its real control before Canvas hit testing")
            cdp.wait_for("!document.querySelector('.galaxy-list')", timeout=15, interval=0.05)
        accessible_list_close_record["open_after"] = bool(
            cdp.evaluate("!!document.querySelector('.galaxy-list')"))
        self.assertFalse(accessible_list_close_record["open_after"],
                         "accessible list overlay must be absent before Canvas candidate geometry is read")
        ctx.browser_functional["accessible_list_canvas_unoccluded"] = accessible_list_close_record
        worker_lifecycle = cdp.evaluate("window.__stage5Lifecycle.snapshot()")
        self.assertTrue(snapshot_ids and snapshot_ids[0]["snapshot_token_present"],
                        "the browser must load the production snapshot overview")
        matching_responses = [row for row in worker_lifecycle["workerResponses"]
                              if row["matched_success"]
                              and row["identity"].get("dbUuid") == snapshot_ids[0]["db_uuid"]
                              and row["identity"].get("semanticRevision") == snapshot_ids[0]["semantic_revision"]]
        self.assertTrue(matching_responses,
                        "Worker success identity must match the actual current overview snapshot")
        first_matching_response = min(matching_responses, key=lambda row: float(row["received_at_ms"]))
        matching_draws = [sample for sample in worker_lifecycle["clearRectDurationSamples"]
                          if float(sample["timestamp_ms"]) >= float(first_matching_response["received_at_ms"])]
        self.assertTrue(matching_draws, "a real scene Canvas draw must follow a Worker response for the current snapshot")
        first_screen_ms = float(matching_draws[0]["timestamp_ms"])
        if int(ctx.dataset["size"]) == 10_000:
            self.assertLessEqual(first_screen_ms, 2_000.0,
                                 "10k-concept/30k-relation matched Worker-to-Canvas first-screen gate exceeded 2 seconds")
        self.assertEqual(active_count, int(cdp.evaluate(active_count_expr)))
        worker_payload = worker_lifecycle["workerPayloadConceptCounts"] or []
        self.assertTrue(worker_payload, "no real Worker payload concept count was observed")
        self.assertLessEqual(max(worker_payload), 2_000,
                             "active scene Worker payload exceeded the 2,000 concept context budget")
        self.assertGreaterEqual(max(worker_payload), required_concepts,
                                "layout Worker must receive the active concept context exercised by this dataset")
        before_canvas_label = cdp.evaluate("document.querySelector('.galaxy-detail h2')?.textContent || ''")
        canvas_node_hit_observation = cdp.evaluate(FRAME_CANVAS_CANDIDATE_OBSERVATION_JS)
        if not isinstance(canvas_node_hit_observation, dict):
            canvas_node_hit_observation = {"observation_available": False}
            node_candidates = []
        else:
            node_candidates = list(canvas_node_hit_observation.get("unobstructedCandidates") or [])
            canvas_node_hit_observation = {
                key: value for key, value in canvas_node_hit_observation.items()
                if key != "unobstructedCandidates"
            }
            canvas_node_hit_observation["observation_available"] = True
        ctx.browser_functional["canvas_node_candidate_hit_observation"] = canvas_node_hit_observation
        self.assertTrue(node_candidates,
                        "Canvas observer found no current, unobstructed node geometry candidates")
        clicked_node = None
        node_candidate_attempts: list[dict[str, Any]] = []
        for candidate in reversed(node_candidates[-16:]):
            pointer_start = len(cdp.pointer_interactions)
            target_hit = cdp.click_at(float(candidate["x"]), float(candidate["y"]),
                                      expected_selector=".galaxy-scene canvas")
            attempt: dict[str, Any] = {
                "candidate": candidate,
                "prechecked_unobstructed": True,
                "trusted_canvas_click_dispatched": target_hit,
            }
            if len(cdp.pointer_interactions) > pointer_start:
                attempt["pointer_interaction"] = cdp.pointer_interactions[-1]
            node_candidate_attempts.append(attempt)
            if not target_hit:
                attempt["outcome"] = "candidate failed the immediate real Canvas hit check"
                continue
            time.sleep(0.05)
            label = cdp.evaluate("document.querySelector('.galaxy-detail h2')?.textContent || ''")
            if label and label != before_canvas_label:
                clicked_node = {"candidate": candidate, "selected_label": label}
                attempt["outcome"] = "different concept selected by real Canvas click"
                attempt["selected_label"] = label
                break
            attempt["outcome"] = "Canvas click did not change the selected detail heading"
        ctx.browser_functional["canvas_node_click_attempts"] = node_candidate_attempts
        if clicked_node is None:
            ctx.browser_functional["canvas_node_click_miss_screenshot"] = cdp.screenshot("canvas-node-click-not-hit")
        self.assertIsNotNone(clicked_node, "actual browser input on a measured Canvas node must select a concept")
        for _ in range(10):
            self.assertTrue(cdp.click('button[aria-label="放大"]'), "canvas relation hit test requires real scene zoom controls")
            time.sleep(0.04)
        link_hit_observation = cdp.evaluate(
            FRAME_CANVAS_CANDIDATE_OBSERVATION_JS.replace("canvasNodeCandidates", "canvasLinkCandidates"))
        if not isinstance(link_hit_observation, dict):
            link_hit_observation = {"observation_available": False, "unobstructedCandidates": []}
        link_candidates = list(link_hit_observation.get("unobstructedCandidates") or [])
        ctx.browser_functional["canvas_relation_candidate_hit_observation"] = {
            key: value for key, value in link_hit_observation.items() if key != "unobstructedCandidates"
        }
        self.assertTrue(link_candidates, "Canvas observer found no current unobstructed stroked relation-curve candidates")
        clicked_relation = None
        relation_attempts: list[dict[str, Any]] = []
        relation_before = str(cdp.evaluate(
            "document.querySelector('.galaxy-detail__selected-relation b')?.textContent?.trim() || ''"))
        for candidate in reversed(link_candidates[-16:]):
            pointer_start = len(cdp.pointer_interactions)
            attempt = {"candidate": candidate, "prechecked_unobstructed": True}
            attempt["trusted_canvas_click_dispatched"] = cdp.click_at(
                float(candidate["x"]), float(candidate["y"]), expected_selector=".galaxy-scene canvas")
            if len(cdp.pointer_interactions) > pointer_start:
                attempt["pointer_interaction"] = cdp.pointer_interactions[-1]
            time.sleep(0.04)
            relation_text = cdp.evaluate("document.querySelector('.galaxy-detail__selected-relation b')?.textContent?.trim() || ''")
            if attempt["trusted_canvas_click_dispatched"] and relation_text and relation_text != relation_before:
                clicked_relation = {"candidate": candidate, "selected_relation": relation_text}
                attempt["outcome"] = "actual Canvas curve selected a relationship"
                attempt["selected_relation"] = relation_text
                relation_attempts.append(attempt)
                break
            attempt["outcome"] = "Canvas hit did not expose a selected relationship"
            relation_attempts.append(attempt)
        ctx.browser_functional["canvas_relation_click_attempts"] = relation_attempts
        if clicked_relation is None:
            ctx.browser_functional["canvas_relation_click_miss_screenshot"] = cdp.screenshot("canvas-relation-click-not-hit")
        self.assertIsNotNone(clicked_relation, "clicking a measured real Canvas relation curve must select its relationship")
        self.assertTrue(cdp.drag_canvas(), "short camera movement must be driven on the real canvas")
        legacy_full_reads = [entry.get("url") for entry in cdp.network.values()
                             if entry.get("method") == "GET"
                             and urllib.parse.urlparse(entry.get("url", "")).path == API_PREFIX]
        self.assertFalse(legacy_full_reads, "consumer must not issue the legacy full-dataset Galaxy read")
        heap = cdp.command("Runtime.getHeapUsage")
        dom_counts = cdp.command("Memory.getDOMCounters")
        ctx.browser_functional.update({"url": app_url, "canvas_count": cdp.evaluate("document.querySelectorAll('canvas').length"),
                                        "worker_lifecycle": worker_lifecycle,
                                        "accessible_list_rows": list_rows, "screenshots": [cdp.screenshot("galaxy-initial")],
                                        "browser_requests": cdp.network, "browser_data_page_counts": api_loaded,
                                        "visible_path": visible_path,
                                        "first_screen_ms_from_navigation_start_to_matching_canvas_clear": round(first_screen_ms, 3),
                                        "navigation_timing": worker_lifecycle["navigationTiming"], "heap_usage": heap,
                                        "active_concept_count": active_count, "loaded_link_count": loaded_link_count,
                                        "canvas_node_click": clicked_node,
                                        "canvas_relation_hit_test": clicked_relation,
                                        "legacy_full_dataset_reads": legacy_full_reads,
                                        "dom_counters": dom_counts})

    def test_galaxy_viewport_theme_reduced_motion(self) -> None:
        cdp = self.ctx.cdp
        self.addCleanup(self._restore_desktop_viewport)
        self.addCleanup(cdp.command, "Emulation.clearDeviceMetricsOverride")
        self.addCleanup(cdp.command, "Emulation.setEmulatedMedia", {"features": []})
        self.addCleanup(self._restore_galaxy_scene)
        self._require_galaxy_scene()
        theme_control = 'button[aria-label="切换主题"]'
        theme_state_before = cdp.evaluate("({data:document.documentElement.getAttribute('data-theme'),background:getComputedStyle(document.body).backgroundColor})")

        def restore_theme_state() -> None:
            if not theme_state_before:
                return
            current = cdp.evaluate("document.documentElement.getAttribute('data-theme')")
            if current != theme_state_before["data"]:
                if cdp.click(theme_control):
                    cdp.wait_for("document.documentElement.getAttribute('data-theme') === " + json.dumps(theme_state_before["data"]), timeout=10)

        self.addCleanup(restore_theme_state)
        dimensions = ((320, 740), (390, 844), (768, 1024), (1440, 900), (1920, 1080))
        views = []
        for width, height in dimensions:
            cdp.command("Emulation.setDeviceMetricsOverride", {"width": width, "height": height,
                                                               "deviceScaleFactor": 1, "mobile": width <= 390})
            cdp.wait_for("!!document.querySelector('.galaxy-scene canvas')", timeout=20)
            state = cdp.evaluate("({innerWidth,innerHeight,scrollWidth:document.documentElement.scrollWidth,canvas:!!document.querySelector('.galaxy-scene canvas'),scene:!!document.querySelector('.galaxy-scene')})")
            self.assertTrue(state["canvas"] and state["scene"])
            self.assertLessEqual(state["scrollWidth"], state["innerWidth"] + 2,
                                 f"Galaxy page overflows at {width}x{height}")
            state["requested_width"] = width
            state["requested_height"] = height
            views.append(state)
        cdp.command("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": "dark"},
                                                                  {"name": "prefers-reduced-motion", "value": "reduce"}]})
        media = cdp.evaluate("({dark:matchMedia('(prefers-color-scheme: dark)').matches,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches})")
        self.assertTrue(media["dark"] and media["reduced"])
        desktop_baseline = self._set_desktop_viewport(context="theme_matrix_desktop_baseline")
        desktop_baseline_view = cdp.evaluate("({width:innerWidth,height:innerHeight,dpr:devicePixelRatio,visibility:document.visibilityState})")
        def hit_test_theme_control() -> dict[str, Any]:
            return cdp.evaluate("""(()=>{
              const button=document.querySelector('button[aria-label="切换主题"]');
              if(!button)return {button_present:false};
              const rect=button.getBoundingClientRect();
              const x=rect.left+rect.width/2, y=rect.top+rect.height/2;
              const hit=document.elementFromPoint(x,y);
              const describe=e=>e?{tag:e.tagName,class_name:String(e.className?.baseVal??e.className??''),
                outer_html:String(e.outerHTML??'').slice(0,1200)}:null;
              return {button_present:true, button_visible:rect.width>0&&rect.height>0,
                viewport:{inner_width:innerWidth,inner_height:innerHeight,scroll_x:scrollX,scroll_y:scrollY},
                rect:{left:rect.left,top:rect.top,right:rect.right,bottom:rect.bottom,width:rect.width,height:rect.height},
                target:describe(button),hit:describe(hit),hit_tag:hit?.tagName??null, hit_aria_label:hit?.getAttribute('aria-label')??null,
                hit_is_button_or_child:!!hit&&(hit===button||button.contains(hit)), x, y};
            })()""")
        theme_hit_tests = [hit_test_theme_control()]
        self.assertTrue(theme_hit_tests[-1].get("hit_is_button_or_child"),
                        "theme button center must be hit by the actual button or a child before the real CDP click")
        self.assertTrue(cdp.click(theme_control), "the actual production theme control must be clickable")
        cdp.wait_for("document.documentElement.getAttribute('data-theme') !== " + json.dumps(theme_state_before["data"]), timeout=10)
        theme_state_after = cdp.evaluate("({data:document.documentElement.getAttribute('data-theme'),background:getComputedStyle(document.body).backgroundColor})")
        self.assertNotEqual(theme_state_before, theme_state_after, "theme controller click did not change the rendered theme state")
        theme_hit_tests.append(hit_test_theme_control())
        self.assertTrue(theme_hit_tests[-1].get("hit_is_button_or_child"),
                        "theme restore click must still target the actual button or a child")
        self.assertTrue(cdp.click(theme_control), "theme control must restore its previous state")
        cdp.wait_for("document.documentElement.getAttribute('data-theme') === " + json.dumps(theme_state_before["data"]), timeout=10)
        reduced_screenshot = cdp.screenshot("galaxy-dark-reduced-motion")
        reduced_style = cdp.evaluate("({reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,transition:getComputedStyle(document.querySelector('button[aria-label=\\\"切换主题\\\"]')).transitionDuration,rootMotion:document.documentElement.dataset.motion})")
        duration_ms = cdp.evaluate("(()=>{const value=getComputedStyle(document.querySelector('button[aria-label=\\\"切换主题\\\"]')).transitionDuration.split(',')[0].trim();const n=parseFloat(value)||0;return value.endsWith('ms')?n:n*1000})()")
        self.assertTrue(reduced_style["reduced"])
        self.assertLessEqual(float(duration_ms), 0.01,
                             "reduced-motion media preference must affect the actual rendered UI transition")
        cdp.command("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": "light"},
                                                                  {"name": "prefers-reduced-motion", "value": "no-preference"}]})
        desktop_baseline = self._set_desktop_viewport(context="theme_matrix_finally")
        self.ctx.visual_matrix = {"desktop_baseline": desktop_baseline_view,
                                  "desktop_emulation": desktop_baseline["requested"],
                                  "emulated_viewports": [{"width": state["requested_width"], "height": state["requested_height"]}
                                                         for state in views],
                                  "viewports": views, "dark_reduced_media": media,
                                  "reduced_style": reduced_style, "reduced_screenshot": reduced_screenshot,
                                  "theme_button_hit_tests": theme_hit_tests}

    def test_10_mount_unmount_hidden_and_resume_resource_baseline(self) -> None:
        ctx = self.ctx
        cdp = ctx.cdp
        self.addCleanup(self._restore_galaxy_scene)
        self._require_galaxy_scene()
        baseline = cdp.evaluate("window.__stage5Lifecycle?.snapshot?.() || ({canvases:document.querySelectorAll('canvas').length})")
        history = []
        cycle_snapshots = ctx.lifecycle.setdefault("cycle_snapshots", [])
        timeout_attribution_cycles = ctx.lifecycle.setdefault("timeout_attribution_cycles", [])
        ctx.lifecycle.update({"baseline": baseline, "cycles": history, "status": "in_progress"})
        for index in range(10):
            cdp.evaluate("location.hash='#/review'")
            cdp.wait_for("!!document.querySelector('.review-scene') && !document.querySelector('.galaxy-scene canvas')", timeout=45)
            cdp.wait_for("window.__stage5Lifecycle.snapshot().sceneRafPending === 0 && window.__stage5Lifecycle.snapshot().workersLive === 0", timeout=20)
            unmounted = cdp.evaluate("window.__stage5Lifecycle.snapshot()")
            cycle_record: dict[str, Any] = {
                "cycle": index + 1,
                "captured_at_utc": utc_now(),
                "unmounted": unmounted,
                "timeout_attribution_status": "pending",
            }
            cycle_snapshots.append(cycle_record)
            attribution_record: dict[str, Any] = {
                "cycle": index + 1,
                "captured_at_utc": utc_now(),
                "status": "pending",
            }
            timeout_attribution_cycles.append(attribution_record)
            cycle_raw_path = ctx.paths.raw / f"lifecycle-cycle-{index + 1:02d}.json"

            def persist_cycle_evidence(status: str, error: str | None = None) -> None:
                measurement = {
                    "schema": "galaxy-stage5-lifecycle-cycle/v1",
                    "cycle": index + 1,
                    "recorded_at_utc": utc_now(),
                    "status": status,
                    "error": error,
                    "unmounted_measurements": {
                        "canvases": unmounted.get("canvases"),
                        "scene_raf_pending": unmounted.get("sceneRafPending"),
                        "workers_live": unmounted.get("workersLive"),
                        "scene_intervals_pending": unmounted.get("sceneIntervalsPending"),
                        "scene_timeouts_pending_count": unmounted.get("sceneTimeoutsPending"),
                        "pending_scene_timeouts": unmounted.get("pendingSceneTimeouts"),
                        "persistent_scene_canvas_listeners": unmounted.get("listenerCounts", {}).get(
                            "persistent", {}).get("scene_canvas"),
                        "persistent_scene_root_listeners": unmounted.get("listenerCounts", {}).get(
                            "persistent", {}).get("scene_root"),
                    },
                    "timer_attribution": attribution_record,
                }
                atomic_json(cycle_raw_path, measurement)
                cycle_record["raw_evidence_path"] = str(cycle_raw_path)

            try:
                timeout_attribution = ctx.classify_pending_scene_timeouts(unmounted)
            except Exception as exc:
                cycle_record["timeout_attribution_status"] = "error"
                attribution_record.update({
                    "status": "error",
                    "error": f"{type(exc).__name__}: {exc}",
                })
                try:
                    persist_cycle_evidence("classification_error", attribution_record["error"])
                except Exception as persist_exc:
                    exc.add_note(f"lifecycle cycle raw evidence write also failed: {type(persist_exc).__name__}: {persist_exc}")
                raise
            cycle_record["timeout_attribution_status"] = "classified"
            attribution_record.update({"status": "classified", **timeout_attribution})
            persist_cycle_evidence("classified")
            self.assertEqual(unmounted["listenerCounts"]["persistent"]["scene_canvas"], 0,
                             "Galaxy canvas persistent listeners must be released on unmount")
            self.assertEqual(unmounted["listenerCounts"]["persistent"]["scene_root"], 0,
                             "Galaxy scene persistent listeners must be released on unmount")
            self.assertEqual(unmounted["sceneIntervalsPending"], 0)
            self.assertEqual(timeout_attribution["unknown_pending_count"], 0,
                             f"non-App DOM-coincident timers must remain fail-closed: {timeout_attribution}")
            cdp.evaluate("location.hash='#/galaxy'")
            cdp.wait_for("!!document.querySelector('.galaxy-scene canvas')", timeout=45)
            cdp.wait_for("window.__stage5Lifecycle.snapshot().canvasDrawCalls > " +
                         str(unmounted["canvasDrawCalls"]), timeout=45)
            remounted = cdp.evaluate("window.__stage5Lifecycle.snapshot()")
            self.assertEqual(remounted["canvases"], 1)
            history.append({"cycle": index + 1, "unmounted": unmounted, "remounted": remounted})
        current = cdp.evaluate("window.__stage5Lifecycle?.snapshot?.() || ({canvases:document.querySelectorAll('canvas').length})")
        self.assertEqual(current.get("canvases", 0), 1)
        metrics = cdp.command("Performance.getMetrics").get("metrics", [])
        before_target_transition = cdp.evaluate(
            "(()=>({performance_time_ms:performance.now(),wall_clock_utc:new Date().toISOString(),"
            "visibility_state:document.visibilityState,snapshot:window.__stage5Lifecycle.snapshot()}))()"
        )
        target_infos = ctx.browser_cdp.command("Target.getTargets").get("targetInfos", [])
        app_targets = [item for item in target_infos
                       if item.get("type") == "page"
                       and urllib.parse.urlsplit(str(item.get("url", ""))).netloc == f"127.0.0.1:{ctx.port}"]
        hidden_record: dict[str, Any] = {
            "status": "in_progress",
            "before_target_transition": before_target_transition,
            "before_target_transition_visible": before_target_transition.get("visibility_state") == "visible",
            "original_app_target_candidates": [
                {"target_id": item.get("targetId"), "url": item.get("url"), "type": item.get("type")}
                for item in app_targets
            ],
            "minimum_hidden_interval_ms": 10_000,
        }
        ctx.lifecycle.update({"current": current, "cdp_metrics": metrics, "hidden_visibility": hidden_record})
        self.assertEqual(before_target_transition.get("visibility_state"), "visible",
                         "the owned app page must be visible before creating the hidden target")
        self.assertEqual(len(app_targets), 1,
                         f"hidden test requires exactly one owned app page target: {hidden_record['original_app_target_candidates']}")
        original_target_id = str(app_targets[0]["targetId"])
        hidden_target_id: str | None = None
        primary_error: Exception | None = None
        primary_traceback = None
        cleanup_errors: list[dict[str, str]] = []
        try:
            try:
                create_started_utc = utc_now()
                hidden_record["target_create_started_at_utc"] = create_started_utc
                hidden_target = ctx.browser_cdp.command(
                    "Target.createTarget", {"url": "about:blank", "newWindow": False}
                )
                hidden_target_id = hidden_target.get("targetId")
                hidden_record["created_target"] = {
                    "target_id": hidden_target_id,
                    "created_at_utc": utc_now(),
                    "command_result": hidden_target,
                }
                if not hidden_target_id:
                    raise AcceptanceError(f"Target.createTarget returned no target id: {hidden_target}")
                ctx.browser_cdp.command("Target.activateTarget", {"targetId": hidden_target_id})
                hidden_record["activated_target_id"] = hidden_target_id
                cdp.wait_for("document.visibilityState === 'hidden'", timeout=30)
                hidden_baseline = cdp.evaluate(
                    "(()=>({performance_time_ms:performance.now(),wall_clock_utc:new Date().toISOString(),"
                    "visibility_state:document.visibilityState,snapshot:window.__stage5Lifecycle.snapshot()}))()"
                )
                hidden_record["hidden_interval_start"] = hidden_baseline
                hidden_start_ms = float(hidden_baseline["performance_time_ms"])
                if hidden_baseline.get("visibility_state") != "hidden":
                    raise AcceptanceError(f"hidden visibility was not stable at baseline capture: {hidden_baseline}")
                time.sleep(10)
                hidden_end = cdp.evaluate(
                    "(()=>({performance_time_ms:performance.now(),wall_clock_utc:new Date().toISOString(),"
                    "visibility_state:document.visibilityState,snapshot:window.__stage5Lifecycle.snapshot()}))()"
                )
                while float(hidden_end["performance_time_ms"]) - hidden_start_ms < 10_000:
                    remaining_seconds = max(
                        0.01,
                        (10_000 - (float(hidden_end["performance_time_ms"]) - hidden_start_ms)) / 1000,
                    )
                    time.sleep(min(0.25, remaining_seconds))
                    hidden_end = cdp.evaluate(
                        "(()=>({performance_time_ms:performance.now(),wall_clock_utc:new Date().toISOString(),"
                        "visibility_state:document.visibilityState,snapshot:window.__stage5Lifecycle.snapshot()}))()"
                    )
                hidden_elapsed_ms = round(float(hidden_end["performance_time_ms"]) - hidden_start_ms, 3)
                hidden_record["hidden_interval_end"] = hidden_end
                hidden_record["hidden_interval_elapsed_ms"] = hidden_elapsed_ms
                visibility_snapshot = hidden_end.get("snapshot", {})
                visibility_history = visibility_snapshot.get("visibilityChangeHistory", [])
                visibility_integrity_error = None
                try:
                    visibility_timeline = [
                        (float(item["performance_time_ms"]), int(item["sequence"]),
                         str(item["visibility_state"]), str(item.get("event_type", "")))
                        for item in visibility_history
                    ]
                    visibility_history_complete = (
                        visibility_snapshot.get("visibilityChangeHistoryComplete") is True
                        and visibility_snapshot.get("visibilityChangeHistoryDropped") == 0
                        and visibility_snapshot.get("visibilityChangeHistorySequence") == len(visibility_history)
                        and len(visibility_history) > 0
                        and visibility_history[0].get("event_type") == "instrumentation_initial"
                        and [row[1] for row in visibility_timeline] == list(range(1, len(visibility_timeline) + 1))
                        and all(left[0] <= right[0] for left, right in zip(visibility_timeline, visibility_timeline[1:]))
                        and all(row[0] <= float(hidden_end["performance_time_ms"]) for row in visibility_timeline)
                    )
                except (KeyError, TypeError, ValueError, OverflowError) as exc:
                    visibility_timeline = []
                    visibility_history_complete = False
                    visibility_integrity_error = f"{type(exc).__name__}: {exc}"
                start_state_events = [row for row in visibility_timeline if row[0] <= hidden_start_ms]
                interval_events = [row for row in visibility_timeline
                                   if hidden_start_ms <= row[0] <= float(hidden_end["performance_time_ms"])]
                start_state_event = start_state_events[-1] if start_state_events else None
                non_hidden_interval_events = [row for row in interval_events if row[2] != "hidden"]
                visibility_continuity = {
                    "same_performance_timeline": True,
                    "interval_start_performance_time_ms": hidden_start_ms,
                    "interval_end_performance_time_ms": float(hidden_end["performance_time_ms"]),
                    "history_complete": visibility_history_complete,
                    "history_integrity_error": visibility_integrity_error,
                    "history_event_count": len(visibility_history),
                    "history_sequence_at_end": visibility_snapshot.get("visibilityChangeHistorySequence"),
                    "history_dropped_count": visibility_snapshot.get("visibilityChangeHistoryDropped"),
                    "history_first_event_type": visibility_history[0].get("event_type") if visibility_history else None,
                    "start_state_event": ({"performance_time_ms": start_state_event[0],
                                           "sequence": start_state_event[1],
                                           "visibility_state": start_state_event[2],
                                           "event_type": start_state_event[3]}
                                          if start_state_event else None),
                    "interval_event_count": len(interval_events),
                    "non_hidden_events_in_interval": [
                        {"performance_time_ms": row[0], "sequence": row[1],
                         "visibility_state": row[2], "event_type": row[3]}
                        for row in non_hidden_interval_events
                    ],
                    "continuous_hidden": bool(
                        visibility_history_complete
                        and start_state_event is not None
                        and start_state_event[2] == "hidden"
                        and hidden_baseline.get("visibility_state") == "hidden"
                        and hidden_end.get("visibility_state") == "hidden"
                        and not non_hidden_interval_events
                    ),
                }
                hidden_record["visibilitychange_history_through_interval_end"] = visibility_history
                hidden_record["visibilitychange_history_in_interval"] = [
                    {"sequence": row[1], "event_type": row[3],
                     "performance_time_ms": row[0], "visibility_state": row[2]}
                    for row in interval_events
                ]
                hidden_record["visibility_continuity_proof"] = visibility_continuity
                hidden_record["status"] = "sampled_before_assertions"
                ctx.lifecycle["hidden_visibility"] = hidden_record
                self.assertTrue(visibility_continuity["continuous_hidden"],
                                f"hidden visibility must remain continuously hidden for the measured interval: {visibility_continuity}")
                self.assertGreaterEqual(hidden_elapsed_ms, 10_000.0,
                                        "hidden visibility interval must contain at least ten measured seconds")
                self.assertEqual(hidden_end.get("visibility_state"), "hidden",
                                 "the original app page must remain hidden through the measured interval")
                self.assertEqual(hidden_end["snapshot"]["canvasDrawCalls"],
                                 hidden_baseline["snapshot"]["canvasDrawCalls"],
                                 "the hidden active tab must stop Galaxy canvas draws after hidden baseline capture")
                self.assertEqual(hidden_end["snapshot"]["sceneRafPending"], 0)
            except Exception as exc:
                primary_error = exc
                primary_traceback = exc.__traceback__
                hidden_record["status"] = "failed"
                hidden_record["primary_error"] = f"{type(exc).__name__}: {exc}"
                ctx.lifecycle["hidden_visibility"] = hidden_record
        finally:
            if hidden_target_id:
                try:
                    close_result = ctx.browser_cdp.command("Target.closeTarget", {"targetId": hidden_target_id})
                    hidden_record["target_close_result"] = close_result
                    if close_result.get("success") is not True:
                        cleanup_errors.append({
                            "stage": "close_hidden_target",
                            "error": f"Target.closeTarget did not confirm success: {close_result}",
                        })
                except Exception as exc:
                    cleanup_errors.append({
                        "stage": "close_hidden_target",
                        "error": f"{type(exc).__name__}: {exc}",
                    })
            try:
                activate_result = ctx.browser_cdp.command(
                    "Target.activateTarget", {"targetId": original_target_id}
                )
                hidden_record["original_target_activation_result"] = activate_result
            except Exception as exc:
                cleanup_errors.append({
                    "stage": "activate_original_target",
                    "error": f"{type(exc).__name__}: {exc}",
                })
            try:
                cdp.wait_for("document.visibilityState === 'visible'", timeout=30)
                hidden_record["restored_visible_state"] = cdp.evaluate(
                    "(()=>({performance_time_ms:performance.now(),wall_clock_utc:new Date().toISOString(),"
                    "visibility_state:document.visibilityState,snapshot:window.__stage5Lifecycle.snapshot()}))()"
                )
                hidden_record["visibilitychange_history_after_restore"] = (
                    hidden_record["restored_visible_state"].get("snapshot", {}).get("visibilityChangeHistory", [])
                )
            except Exception as exc:
                cleanup_errors.append({
                    "stage": "restore_original_page_visible",
                    "error": f"{type(exc).__name__}: {exc}",
                })
            hidden_record["cleanup_errors"] = cleanup_errors
            hidden_record["cleanup_complete"] = not cleanup_errors
            ctx.lifecycle["hidden_visibility"] = hidden_record
        if primary_error is not None:
            if cleanup_errors:
                primary_error.add_note(f"Hidden target cleanup also reported: {cleanup_errors}")
            raise primary_error.with_traceback(primary_traceback)
        if cleanup_errors:
            raise AcceptanceError(f"hidden target cleanup failed: {cleanup_errors}")

        before_resume_draw = int(cdp.evaluate("window.__stage5Lifecycle.snapshot().canvasDrawCalls"))
        self.assertTrue(cdp.click('button[aria-label="放大"]'))
        cdp.wait_for(f"window.__stage5Lifecycle.snapshot().canvasDrawCalls > {before_resume_draw}", timeout=20)
        resumed = cdp.evaluate("window.__stage5Lifecycle.snapshot()")
        ctx.lifecycle.update({"baseline": baseline, "cycles": history, "current": current,
                              "cycle_snapshots": cycle_snapshots,
                              "timeout_attribution_cycles": timeout_attribution_cycles,
                              "cdp_metrics": metrics, "resumed": resumed, "status": "completed",
                              "limitation": "CDP background-tab visibility is measured in owned headless Edge; physical window minimization is not measured"})

    def test_frame_time_smoke_for_current_dataset(self) -> None:
        self._run_frame_time_smoke_for_current_dataset()

    def _run_frame_time_smoke_for_current_dataset(self) -> None:
        ctx = self.ctx
        cdp = ctx.cdp
        self.addCleanup(self._restore_galaxy_scene)
        self._require_galaxy_scene()
        frame_viewport = cdp.evaluate("({innerWidth,innerHeight,devicePixelRatio})")
        size = int(ctx.dataset["size"])
        if size not in {500, 800, 2_000}:
            self.fail("frame-sampling test selector must only be registered for 500/800/2000 datasets")
        functional_only = bool(ctx.functional_only)
        threshold = 20.0 if size <= 800 else 33.3
        rounds: list[dict[str, Any]] = []
        if not functional_only:
            ctx.frame_perf[str(size)] = rounds
        active: dict[str, Any] = {"round": None, "round_started": None, "action": None,
                                  "segment": None, "action_state": None}

        def capture_segment(action: str, segment: dict[str, Any], state: dict[str, Any], sample_state: dict[str, Any] | None) -> None:
            state_started = state.get("sampling_started", False)
            if sample_state is None or not state_started:
                intervals: list[float] = []
                callback_durations: list[float] = []
                clear_rect_durations: list[float] = []
            else:
                intervals = [float(sample["interval_ms"]) for sample in sample_state.get("continuousFrameIntervals", [])
                             if sample.get("action") == action]
                callback_durations = [float(sample["callback_duration_ms"]) for sample in sample_state.get("canvasFrameSamples", [])
                                      if sample.get("action") == action]
                clear_rect_durations = [float(sample["duration_ms"]) for sample in sample_state.get("clearRectDurationSamples", [])
                                        if sample.get("action") == action]
            elapsed = (max(0.0, time.monotonic() - float(state.get("action_started", time.monotonic())))
                       if state_started else 0.0)
            selection_latencies = list(state.get("selection_draw_latencies", [])) if action == "selection" else None
            interval_p95 = percentile(intervals, .95)
            if action == "selection":
                gate_passed = bool(state.get("actions_executed", 0) > 0 and selection_latencies)
            else:
                gate_passed = (state.get("actions_executed", 0) > 0 and len(intervals) >= 60
                               and interval_p95 is not None and float(interval_p95) <= threshold)
            segment.update({
                "planned_duration_seconds": state.get("planned_duration_seconds"),
                "actual_duration_seconds": round(elapsed, 3),
                "elapsed_seconds": round(elapsed, 3),
                "warmup_elapsed_seconds": round(float(state.get("warmup_elapsed_seconds", 0.0)), 3),
                "duration_complete": bool(state_started and state.get("actions_executed", 0) > 0
                                           and elapsed >= float(state.get("planned_duration_seconds", 0))),
                "threshold_ms": threshold if action != "selection" else None,
                "required_continuous_draw_interval_samples": 60 if action != "selection" else None,
                "gate_passed": bool(gate_passed),
                "sampling_started": state_started,
                "actions_executed": state.get("actions_executed", 0), "attempts": state.get("attempts", 0),
                "selection_attempt_records": list(state.get("selection_attempt_records", [])) if action == "selection" else None,
                "warmup_candidate_attempts": list(state.get("warmup_candidate_attempts", [])) if action == "selection" else None,
                "warmup_candidate": state.get("warmup_candidate") if action == "selection" else None,
                "continuous_canvas_draw_intervals": len(intervals),
                "continuous_draw_interval_p50_ms": percentile(intervals, .5),
                "continuous_draw_interval_p95_ms": interval_p95,
                "continuous_draw_interval_max_ms": max(intervals) if intervals else None,
                "drawn_raf_callback_cpu_sample_count": len(callback_durations),
                "drawn_raf_callback_cpu_p95_ms": percentile(callback_durations, .95),
                "clear_rect_call_cpu_sample_count": len(clear_rect_durations),
                "clear_rect_call_cpu_p95_ms": percentile(clear_rect_durations, .95),
                "selection_input_to_observed_draw_sample_count": len(selection_latencies) if selection_latencies is not None else None,
                "selection_input_to_observed_draw_p95_ms": percentile(selection_latencies, .95) if selection_latencies is not None else None,
                "continuous_draw_interval_samples_ms": intervals,
                "drawn_raf_callback_cpu_samples_ms": callback_durations,
                "clear_rect_call_cpu_samples_ms": clear_rect_durations,
                "selection_input_to_observed_draw_samples_ms": selection_latencies,
                "measurement_scope": "actual Canvas-drawing scene RAF callbacks and intervals across continuous scene RAF chains; clearRect duration is only the clearRect call CPU time, none of these measure compositor/GPU presentation"})

        def persist_partial_frame_record() -> None:
            current_round = active.get("round")
            if current_round is not None and active.get("round_started") is not None:
                current_round["actual_elapsed_seconds"] = round(time.monotonic() - float(active["round_started"]), 3)
                current_round["elapsed_seconds"] = current_round["actual_elapsed_seconds"]
                current_round["complete"] = len(current_round.get("actions", {})) == 3 and all(
                    bool(segment.get("complete")) for segment in current_round.get("actions", {}).values())
            action = active.get("action")
            segment = active.get("segment")
            action_state = active.get("action_state")
            if action and segment is not None and action_state is not None:
                try:
                    sample_state = cdp.evaluate("window.__stage5Lifecycle.snapshot()")
                except Exception as exc:
                    sample_state = None
                    segment["snapshot_error"] = f"{type(exc).__name__}: {exc}"
                capture_segment(action, segment, action_state, sample_state)
                segment["complete"] = bool(segment.get("duration_complete") and segment.get("gate_passed"))
                segment["recorded_during_test_cleanup"] = True

        def capture_frame_diagnostic(record: dict[str, Any], phase: str, reason: str) -> dict[str, Any]:
            diagnostic: dict[str, Any] = {
                "phase": phase,
                "reason": reason,
                "captured_monotonic": time.monotonic(),
            }
            try:
                diagnostic["observation"] = cdp.evaluate(FRAME_SCENE_OBSERVATION_JS)
            except Exception as exc:
                diagnostic["observation_error"] = f"{type(exc).__name__}: {exc}"
            if record.get("latest_canvas_candidate_hit_observation"):
                diagnostic["canvas_candidate_hit_observation"] = record["latest_canvas_candidate_hit_observation"]
            if "canvas_overview_reset_regression" in ctx.browser_functional:
                try:
                    diagnostic["immediate_reset_probe"] = cdp.evaluate(IMMEDIATE_RESET_PROBE_READ_JS)
                except Exception as exc:
                    diagnostic["immediate_reset_probe_error"] = f"{type(exc).__name__}: {exc}"
            try:
                diagnostic["screenshot"] = cdp.screenshot(f"frame-failure-{len(record.get('failure_diagnostics', [])) + 1:03d}")
            except Exception as exc:
                diagnostic["screenshot_error"] = f"{type(exc).__name__}: {exc}"
            record.setdefault("failure_diagnostics", []).append(diagnostic)
            return diagnostic

        def session_ready_expression(selected: str | None) -> str:
            return FRAME_SESSION_READY_JS.replace("__EXPECTED_SELECTED__", json.dumps(selected))

        def inspect_canvas_candidates(record: dict[str, Any]) -> tuple[list[dict[str, Any]], dict[str, Any]]:
            observed = cdp.evaluate(FRAME_CANVAS_CANDIDATE_OBSERVATION_JS)
            if not isinstance(observed, dict):
                compact = {"observation_available": False}
                candidates: list[dict[str, Any]] = []
            else:
                candidates = list(observed.get("unobstructedCandidates") or [])
                compact = {key: value for key, value in observed.items() if key != "unobstructedCandidates"}
                compact["observation_available"] = True
            record["latest_canvas_candidate_hit_observation"] = compact
            record.setdefault("canvas_candidate_hit_observations", []).append(compact)
            return candidates, compact

        def prepare_frame_round(record: dict[str, Any], label: str) -> tuple[dict[str, Any], dict[str, Any]]:
            setup: dict[str, Any] = {
                "status": "in_progress",
                "label": label,
                "excluded_from_frame_sampling": True,
                "anchor_id": str(ctx.dataset["first_id"]),
                "anchor_label": f"Stage 5 concept 000000 size {size}",
                "operations": [],
            }
            record["setup"] = setup
            setup_started = time.monotonic()
            try:
                before_overview = cdp.evaluate(FRAME_SCENE_OBSERVATION_JS)
                if not before_overview or before_overview.get("route", "").split("?", 1)[0] != "#/galaxy":
                    raise AcceptanceError("frame setup did not begin on the real Galaxy route")
                before_draws = int(before_overview.get("canvasDrawCalls") or 0)
                reset_selector = 'button[aria-label="回到总览"]'
                if not cdp.click(reset_selector):
                    raise AcceptanceError("real overview reset button was not an unobscured user-operable target")
                reset_click_returned_perf = float(cdp.evaluate("performance.now()"))
                setup["operations"].append({
                    "operation": "click_real_overview_reset",
                    "selector": reset_selector,
                    "draw_calls_before": before_draws,
                    "browser_performance_after_click_return_ms": reset_click_returned_perf,
                    "method": "CDP trusted mouse click through existing stable selector hit test",
                })
                cdp.wait_for(
                    f"performance.now() - ({reset_click_returned_perf:.3f}) >= 180"
                    f" && window.__stage5Lifecycle.frameProbe().canvasDrawCalls > {before_draws}",
                    timeout=15, interval=0.05,
                )
                cdp.wait_for(session_ready_expression(None), timeout=10, interval=0.05)
                overview = cdp.evaluate(FRAME_SCENE_OBSERVATION_JS)
                overview_confirmed_perf = float(cdp.evaluate("performance.now()"))
                camera = (overview or {}).get("session", {}).get("camera")
                if (not overview.get("graphKeyMatchesFixture") or not camera
                        or overview["session"].get("selected") is not None
                        or not overview.get("zoomLabel")):
                    raise AcceptanceError("overview camera/session did not bind to the current synthetic fixture")
                elapsed_after_click_return_ms = overview_confirmed_perf - reset_click_returned_perf
                if elapsed_after_click_return_ms < 180.0:
                    raise AcceptanceError("overview baseline was observed before the browser's 180ms session-save debounce window")
                if int(overview.get("canvasDrawCalls") or 0) <= before_draws:
                    raise AcceptanceError("overview baseline lacked an actual Canvas draw after reset")
                try:
                    zoom_value = float(str(overview["zoomLabel"]).rstrip("%"))
                except (TypeError, ValueError):
                    zoom_value = float("nan")
                if not (abs(zoom_value - float(camera["scale"]) * 100.0) <= 0.5):
                    raise AcceptanceError("overview zoom label did not represent the saved camera scale")
                setup["operations"][-1].update({
                    "browser_elapsed_after_click_return_ms": round(elapsed_after_click_return_ms, 3),
                    "session_save_debounce_ms": 180,
                    "session_and_zoom_checked_after_debounce": True,
                    "draw_calls_after": overview.get("canvasDrawCalls"),
                    "session_version": overview["session"].get("version"),
                    "graph_uuid": overview.get("dbUuid"),
                    "graph_key": overview["session"].get("graphKey"),
                    "selected": overview["session"].get("selected"),
                    "camera": camera,
                    "zoom_label": overview.get("zoomLabel"),
                    "actual_draw_observed": int(overview.get("canvasDrawCalls") or 0) > before_draws,
                })

                list_button = 'button[aria-label="可访问列表"]'
                if not cdp.click(list_button):
                    raise AcceptanceError("real accessible-list button was not user-operable")
                cdp.wait_for("!!document.querySelector('.galaxy-list')", timeout=10, interval=0.05)
                search_selector = 'input[aria-label="在可访问列表中搜索领域或概念"]'
                anchor_label = setup["anchor_label"]
                if not cdp.replace_input(search_selector, anchor_label):
                    raise AcceptanceError("accessible-list anchor search input did not accept the exact fixture label")
                cdp.wait_for(
                    f"[...document.querySelectorAll('.galaxy-list__body li button')].some(e=>e.innerText.includes({json.dumps(anchor_label)}))",
                    timeout=20, interval=0.05,
                )
                anchor_draws_before = int(cdp.evaluate("window.__stage5Lifecycle.frameProbe().canvasDrawCalls") or 0)
                if not cdp.click_text(".galaxy-list__body li button", anchor_label):
                    raise AcceptanceError("real accessible-list anchor result was not an unobscured user-operable target")
                cdp.wait_for(
                    f"document.querySelector('.galaxy-detail h2')?.textContent?.includes({json.dumps(anchor_label)})",
                    timeout=20, interval=0.05,
                )
                if not cdp.evaluate("!!document.querySelector('.galaxy-list')"):
                    raise AcceptanceError("accessible list closed before its real close control was exercised")
                if not cdp.click('button[aria-label="关闭列表"]'):
                    raise AcceptanceError("real accessible-list close button was not user-operable")
                cdp.wait_for("!document.querySelector('.galaxy-list')", timeout=10, interval=0.05)
                cdp.wait_for(
                    f"window.__stage5Lifecycle.frameProbe().canvasDrawCalls > {anchor_draws_before}",
                    timeout=10, interval=0.05,
                )
                cdp.wait_for(session_ready_expression(str(ctx.dataset["first_id"])), timeout=10, interval=0.05)
                global_search_selector = 'input[aria-label="搜索概念"]'
                global_search_before = cdp.evaluate(FRAME_GLOBAL_SEARCH_STATE_JS)
                if not global_search_before or not global_search_before.get("inputPresent"):
                    raise AcceptanceError("real Galaxy global-search input was absent during frame setup")
                global_search_record: dict[str, Any] = {
                    "operation": "clear_global_search_after_anchor_selection",
                    "selector": global_search_selector,
                    "state_before": global_search_before,
                    "cleared_by_real_input": False,
                }
                if str(global_search_before.get("inputValue") or ""):
                    if not cdp.replace_input(global_search_selector, ""):
                        raise AcceptanceError("global-search input did not accept a real clear operation")
                    global_search_record["cleared_by_real_input"] = True
                search_hidden_expression = FRAME_GLOBAL_SEARCH_HIDDEN_JS.replace(
                    "FRAME_GLOBAL_SEARCH_STATE_JS_PLACEHOLDER", f"({FRAME_GLOBAL_SEARCH_STATE_JS})")
                cdp.wait_for(search_hidden_expression, timeout=10, interval=0.05)
                cdp.wait_for(session_ready_expression(str(ctx.dataset["first_id"])), timeout=10, interval=0.05)
                global_search_record["state_after"] = cdp.evaluate(FRAME_GLOBAL_SEARCH_STATE_JS)
                anchor_after_search_clear = cdp.evaluate(FRAME_SCENE_OBSERVATION_JS)
                if (not anchor_after_search_clear.get("graphKeyMatchesFixture")
                        or anchor_after_search_clear.get("session", {}).get("selected") != str(ctx.dataset["first_id"])):
                    raise AcceptanceError("clearing global search displaced or unbound the real frame anchor")
                global_search_record["anchor_still_bound"] = True
                cdp.wait_for("window.__stage5Lifecycle.frameProbe().canvasNodeCandidateCount > 0",
                             timeout=10, interval=0.05)
                anchor = cdp.evaluate(FRAME_SCENE_OBSERVATION_JS)
                anchor_camera = (anchor or {}).get("session", {}).get("camera")
                if (not anchor.get("graphKeyMatchesFixture")
                        or anchor.get("dbUuid") != overview.get("dbUuid")
                        or anchor.get("session", {}).get("graphKey") != overview.get("session", {}).get("graphKey")
                        or anchor.get("session", {}).get("selected") != str(ctx.dataset["first_id"])
                        or anchor.get("detailHeading") != anchor_label
                        or not anchor_camera
                        or float(anchor_camera["scale"]) < 0.55
                        or int(anchor.get("canvasDrawCalls") or 0) <= anchor_draws_before
                        or int(anchor.get("candidateCount") or 0) <= 0):
                    raise AcceptanceError("list-selected anchor did not produce bound camera/heading/draw/candidate evidence")
                try:
                    zoom_value = float(str(anchor["zoomLabel"]).rstrip("%"))
                except (TypeError, ValueError):
                    zoom_value = float("nan")
                if not (abs(zoom_value - float(anchor_camera["scale"]) * 100.0) <= 0.5):
                    raise AcceptanceError("anchor zoom label did not represent the saved camera scale")
                setup["operations"].extend([
                    {"operation": "open_real_accessible_list", "selector": list_button},
                    {"operation": "search_exact_fixture_anchor", "selector": search_selector,
                     "query": anchor_label, "anchor_id": str(ctx.dataset["first_id"])},
                    {"operation": "select_real_anchor_result", "selector": ".galaxy-list__body li button",
                     "draw_calls_before": anchor_draws_before,
                     "draw_calls_after": anchor.get("canvasDrawCalls"),
                     "heading": anchor.get("detailHeading"),
                     "session_selected": anchor["session"].get("selected"),
                     "graph_uuid": anchor.get("dbUuid"),
                     "graph_key": anchor["session"].get("graphKey"),
                     "camera": anchor_camera,
                     "zoom_label": anchor.get("zoomLabel"),
                     "candidate_count_after_actual_draw": anchor.get("candidateCount")},
                    {"operation": "close_real_accessible_list", "selector": 'button[aria-label="关闭列表"]',
                     "closed": True},
                    global_search_record,
                ])
                setup["status"] = "completed"
                setup["elapsed_seconds"] = round(time.monotonic() - setup_started, 3)
                setup["overview_baseline"] = overview
                setup["anchor_state"] = anchor
                return overview, anchor
            except Exception as exc:
                setup["status"] = "failed"
                setup["elapsed_seconds"] = round(time.monotonic() - setup_started, 3)
                setup["failure"] = f"{type(exc).__name__}: {exc}"
                capture_frame_diagnostic(record, f"{label}_setup", setup["failure"])
                raise AcceptanceError(f"{label} setup failed closed: {setup['failure']}") from exc

        if functional_only:
            functional_record: dict[str, Any] = {
                "status": "in_progress",
                "scope": "targeted camera-drag persistence only; no repeated zoom/button or frame-rate/P95 assertion; a separate fixed 80-browser-RAF regression exercises immediate drag-to-overview reset",
                "actions": [],
            }
            ctx.browser_functional["targeted_canvas_camera_actions"] = functional_record
            _, anchor = prepare_frame_round(functional_record, "targeted_camera_drag_setup")
            drag_before = cdp.evaluate(FRAME_SCENE_OBSERVATION_JS)
            drag_camera_before = (drag_before or {}).get("session", {}).get("camera") or {}
            drag_selected_before = (drag_before or {}).get("session", {}).get("selected")
            drag_graph_key_before = (drag_before or {}).get("session", {}).get("graphKey")
            drag_db_uuid_before = (drag_before or {}).get("dbUuid")
            drag_draws_before = int((drag_before or {}).get("canvasDrawCalls") or 0)
            if (not drag_before or not drag_before.get("graphKeyMatchesFixture")
                    or drag_db_uuid_before != anchor.get("dbUuid")
                    or drag_graph_key_before != anchor.get("session", {}).get("graphKey")
                    or drag_selected_before != str(ctx.dataset["first_id"])
                    or not drag_camera_before):
                capture_frame_diagnostic(functional_record, "targeted_camera_drag",
                                         "drag pre-state was not the persisted fixture anchor from the verified frame setup")
                raise AcceptanceError("targeted camera drag requires the same fixture-bound saved anchor state")
            pointer_start = len(cdp.pointer_interactions)
            drag_ok = cdp.drag_canvas(dx=26, dy=12)
            drag_pointer = (cdp.pointer_interactions[-1]
                            if len(cdp.pointer_interactions) > pointer_start else None)
            drag_action_record: dict[str, Any] = {
                "action": "real_camera_drag",
                "input_source": "CDP mouse dispatch through the real hit-tested Galaxy Canvas",
                "trusted_input_dispatch": bool(drag_ok and drag_pointer and drag_pointer.get("dispatched")),
                "pointer_interaction": drag_pointer,
                "camera_before": drag_camera_before,
                "selected_before": drag_selected_before,
                "graph_key_before": drag_graph_key_before,
                "db_uuid_before": drag_db_uuid_before,
                "draw_calls_before": drag_draws_before,
                "session_save_debounce_ms": 180,
                "separate_zoom_control_assertion": False,
            }
            functional_record["camera_drag_attempt"] = drag_action_record
            if not drag_ok:
                capture_frame_diagnostic(functional_record, "targeted_camera_drag",
                                         "real Canvas drag could not dispatch trusted mouse input")
                raise AcceptanceError("targeted Canvas camera drag could not dispatch trusted mouse input")
            drag_return_perf = float(cdp.evaluate("performance.now()"))
            drag_action_record["browser_performance_after_drag_ms"] = drag_return_perf
            camera_delta_wait_expression = FRAME_ANCHOR_CAMERA_DIFFERS_JS.replace(
                "__ANCHOR_ID__", json.dumps(str(drag_selected_before))).replace(
                "__BASELINE_CAMERA__", json.dumps(drag_camera_before)
            ).replace("||Math.abs(saved.camera.scale-baseline.scale)>0.002", "").replace(
                ">0.75", ">0.5")
            camera_delta_wait_started = time.monotonic()
            drag_action_record["persisted_camera_delta_wait"] = {
                "timeout_seconds": 10,
                "minimum_post_drag_debounce_ms": 180,
                "required_world_coordinate_delta": 0.5,
                "predicate": "same fixture-bound v2 selected session with finite camera x/y changed by >0.5 world units and an actual subsequent Canvas draw",
            }
            try:
                cdp.wait_for(
                    f"performance.now() - ({drag_return_perf:.3f}) >= 180"
                    f" && ({camera_delta_wait_expression})"
                    f" && window.__stage5Lifecycle.frameProbe().canvasDrawCalls > {drag_draws_before}",
                    timeout=10, interval=0.05,
                )
                cdp.wait_for(session_ready_expression(str(drag_selected_before)), timeout=10, interval=0.05)
            except Exception as exc:
                drag_action_record["persisted_camera_wait_elapsed_seconds"] = round(
                    time.monotonic() - camera_delta_wait_started, 3)
                drag_action_record["wait_error"] = f"{type(exc).__name__}: {exc}"
                capture_frame_diagnostic(functional_record, "targeted_camera_drag",
                                         "drag did not persist a >0.5-world camera delta, fixture-bound selected session, and actual draw within the bounded wait")
                raise AcceptanceError("targeted camera drag did not persist its camera delta, session, and draw") from exc
            drag_action_record["persisted_camera_wait_elapsed_seconds"] = round(
                time.monotonic() - camera_delta_wait_started, 3)
            drag_after = cdp.evaluate(FRAME_SCENE_OBSERVATION_JS)
            drag_camera_after = (drag_after or {}).get("session", {}).get("camera") or {}
            drag_draws_after = int((drag_after or {}).get("canvasDrawCalls") or 0)
            try:
                drag_dx_world = float(drag_camera_after["x"]) - float(drag_camera_before["x"])
                drag_dy_world = float(drag_camera_after["y"]) - float(drag_camera_before["y"])
                drag_zoom_matches = abs(
                    float(str((drag_after or {}).get("zoomLabel") or "").rstrip("%"))
                    - float(drag_camera_after["scale"]) * 100.0
                ) <= 0.5
            except (TypeError, ValueError, KeyError):
                drag_dx_world = drag_dy_world = None
                drag_zoom_matches = False
            drag_camera_moved = bool(
                isinstance(drag_dx_world, (int, float)) and isinstance(drag_dy_world, (int, float))
                and (abs(drag_dx_world) > 0.5 or abs(drag_dy_world) > 0.5)
            )
            drag_state_valid = bool(
                drag_after and drag_after.get("graphKeyMatchesFixture")
                and drag_after.get("dbUuid") == drag_db_uuid_before
                and drag_after.get("session", {}).get("graphKey") == drag_graph_key_before
                and drag_after.get("session", {}).get("selected") == drag_selected_before
                and drag_camera_moved and drag_zoom_matches
                and drag_draws_after > drag_draws_before
            )
            drag_action_record.update({
                "camera_after": drag_camera_after,
                "camera_delta_world": {"x": drag_dx_world, "y": drag_dy_world},
                "selected_after": (drag_after or {}).get("session", {}).get("selected"),
                "graph_key_after": (drag_after or {}).get("session", {}).get("graphKey"),
                "db_uuid_after": (drag_after or {}).get("dbUuid"),
                "zoom_label_after": (drag_after or {}).get("zoomLabel"),
                "zoom_label_matches_saved_camera": drag_zoom_matches,
                "draw_calls_after": drag_draws_after,
                "actual_draw_observed": drag_draws_after > drag_draws_before,
                "camera_changed_beyond_tolerance": drag_camera_moved,
                "same_fixture_selection_persisted": bool(
                    drag_after and drag_after.get("dbUuid") == drag_db_uuid_before
                    and drag_after.get("session", {}).get("graphKey") == drag_graph_key_before
                    and drag_after.get("session", {}).get("selected") == drag_selected_before
                ),
                "status": "passed" if drag_state_valid else "failed",
            })
            if not drag_state_valid:
                capture_frame_diagnostic(functional_record, "targeted_camera_drag",
                                         "real Canvas drag lacked a persisted camera change, bound selection, matching zoom label, or subsequent draw")
                raise AcceptanceError("targeted Canvas drag did not change the bound camera and produce an actual draw")
            functional_record["actions"].append(drag_action_record)
            functional_record["status"] = "passed_targeted_camera_function_only"

        self.addCleanup(persist_partial_frame_record)
        for round_index in range(0 if functional_only else 3):
            actions: dict[str, Any] = {}
            round_record: dict[str, Any] = {"round": round_index + 1, "planned_action_seconds": 30,
                                            "actions": actions, "complete": False,
                                            "viewport_emulation": {"requested": {"width": 1440, "height": 900,
                                                                                     "deviceScaleFactor": 1, "mobile": False},
                                                                   "observed": frame_viewport},
                                            "setup_excluded_from_action_sampling": True}
            rounds.append(round_record)
            active.update({"round": round_record, "round_started": None, "action": None,
                           "segment": None, "action_state": None})
            prepare_frame_round(round_record, f"frame_round_{round_index + 1}")
            round_start = time.monotonic()
            round_record["sampling_started_monotonic"] = round_start
            active["round_started"] = round_start
            for action, seconds in (("selection", 10), ("zoom", 10), ("camera", 10)):
                segment: dict[str, Any] = {"action": action, "planned_duration_seconds": seconds,
                                           "actual_duration_seconds": 0.0, "duration_complete": False,
                                           "complete": False}
                actions[action] = segment
                action_state: dict[str, Any] = {"planned_duration_seconds": seconds,
                                                "action_started": time.monotonic(), "sampling_started": False,
                                                "warmup_elapsed_seconds": 0.0,
                                                "actions_executed": 0, "attempts": 0,
                                                "selection_draw_latencies": [], "selection_attempt_records": [],
                                                "warmup_candidate_attempts": []}
                active.update({"action": action, "segment": segment, "action_state": action_state})
                # Warm up this real action, then start a clean action-specific draw chain.
                if action == "selection":
                    candidates, hit_observation = inspect_canvas_candidates(round_record)
                    action_state["candidate_hit_observations"] = [hit_observation]
                    if not candidates:
                        capture_frame_diagnostic(round_record, f"frame_round_{round_index + 1}_selection_warmup",
                                                 "selection frame warmup had no measured unobscured Canvas node candidates")
                        raise AcceptanceError("selection frame warmup requires an unobscured real Canvas node")
                    warm_draws = int(cdp.evaluate("window.__stage5Lifecycle.snapshot().canvasDrawCalls"))
                    warmup_started = time.monotonic()
                    before_label = cdp.evaluate("document.querySelector('.galaxy-detail h2')?.textContent || ''")
                    if not before_label:
                        capture_frame_diagnostic(round_record, f"frame_round_{round_index + 1}_selection_warmup",
                                                 "selection warmup had no active real Galaxy detail heading")
                        raise AcceptanceError("selection warmup requires an active Galaxy detail heading")
                    warmed_candidate = None
                    warmup_candidate_attempts: list[dict[str, Any]] = []
                    for candidate in reversed(candidates[-16:]):
                        pointer_start = len(cdp.pointer_interactions)
                        clicked_candidate = cdp.click_at(float(candidate["x"]), float(candidate["y"]),
                                                         expected_selector=".galaxy-scene canvas")
                        attempt_record = {"candidate": candidate, "prechecked_unobstructed": True,
                                          "target_hit": clicked_candidate, "draw_observed": False,
                                          "selection_changed": False}
                        if len(cdp.pointer_interactions) > pointer_start:
                            attempt_record["pointer_interaction"] = cdp.pointer_interactions[-1]
                        warmup_candidate_attempts.append(attempt_record)
                        if not clicked_candidate:
                            attempt_record["outcome"] = "candidate no longer passed the immediate real Canvas hit check"
                            continue
                        try:
                            cdp.wait_for("(document.querySelector('.galaxy-detail h2')?.textContent || '') !== "
                                         + json.dumps(before_label), timeout=1.5, interval=0.05)
                        except Exception:
                            attempt_record["outcome"] = "trusted Canvas click left the selected detail unchanged"
                            continue
                        warmed_candidate = candidate
                        attempt_record["selection_changed"] = True
                        attempt_record["outcome"] = "different concept selected by real Canvas hit"
                        break
                    action_state["warmup_elapsed_seconds"] = time.monotonic() - warmup_started
                    action_state["warmup_candidate"] = warmed_candidate
                    action_state["warmup_candidate_attempts"] = warmup_candidate_attempts
                    if warmed_candidate is None:
                        capture_frame_diagnostic(round_record, f"frame_round_{round_index + 1}_selection_warmup",
                                                 "no unobscured real Canvas hit selected a different concept during warmup")
                        raise AcceptanceError("selection warmup requires a real Canvas hit that selects a different concept")
                elif action == "zoom":
                    warmup_started = time.monotonic()
                    warm_draws = int(cdp.evaluate("window.__stage5Lifecycle.snapshot().canvasDrawCalls"))
                    if not cdp.click('button[aria-label="放大"]'):
                        capture_frame_diagnostic(round_record, f"frame_round_{round_index + 1}_zoom_warmup",
                                                 "zoom warmup control was not an unobscured user-operable target")
                        raise AcceptanceError("zoom warmup click failed; segment was not retried")
                else:
                    warmup_started = time.monotonic()
                    warm_draws = int(cdp.evaluate("window.__stage5Lifecycle.snapshot().canvasDrawCalls"))
                    if not cdp.drag_canvas(dx=26, dy=12):
                        capture_frame_diagnostic(round_record, f"frame_round_{round_index + 1}_camera_warmup",
                                                 "camera warmup could not perform a trusted Canvas drag")
                        raise AcceptanceError("camera warmup drag failed; segment was not retried")
                try:
                    cdp.wait_for(f"window.__stage5Lifecycle.snapshot().canvasDrawCalls > {warm_draws}", timeout=10)
                except Exception as exc:
                    capture_frame_diagnostic(round_record, f"frame_round_{round_index + 1}_{action}_warmup",
                                             f"warmup did not produce a subsequent actual Canvas draw: {type(exc).__name__}: {exc}")
                    raise
                finally:
                    action_state["warmup_elapsed_seconds"] = max(float(action_state.get("warmup_elapsed_seconds", 0.0)),
                                                                  time.monotonic() - warmup_started)
                if action == "selection":
                    for attempt_record in reversed(action_state["warmup_candidate_attempts"]):
                        if attempt_record.get("selection_changed"):
                            attempt_record["draw_observed"] = True
                            break
                cdp.evaluate(f"window.__stage5Lifecycle.resetFrameSamples({json.dumps(action)})")
                action_start = time.monotonic()
                action_state["action_started"] = action_start
                action_state["sampling_started"] = True
                action_until = action_start + seconds
                action_count = 0
                attempts = 0
                selection_draw_latencies: list[float] = []
                while time.monotonic() < action_until:
                    if action == "selection":
                        candidates, hit_observation = inspect_canvas_candidates(round_record)
                        action_state.setdefault("candidate_hit_observations", []).append(hit_observation)
                        if not candidates:
                            capture_frame_diagnostic(round_record, f"frame_round_{round_index + 1}_selection_sample",
                                                     "selection sample had no currently unobstructed real Canvas candidates")
                            raise AcceptanceError("selection sample lost all unobstructed real Canvas candidates")
                        candidate = candidates[attempts % len(candidates)]
                        before_label = cdp.evaluate("document.querySelector('.galaxy-detail h2')?.textContent || ''")
                        if not before_label:
                            capture_frame_diagnostic(round_record, f"frame_round_{round_index + 1}_selection_sample",
                                                     "selection sampling lost the active real Galaxy detail heading")
                            raise AcceptanceError("selection sampling requires an active Galaxy detail heading")
                        before_draws = int(cdp.evaluate("window.__stage5Lifecycle.snapshot().canvasDrawCalls"))
                        input_started = time.perf_counter()
                        attempt_index = attempts
                        attempts += 1
                        action_state["attempts"] = attempts
                        pointer_start = len(cdp.pointer_interactions)
                        clicked = cdp.click_at(float(candidate["x"]), float(candidate["y"]),
                                               expected_selector=".galaxy-scene canvas")
                        pointer_record = (cdp.pointer_interactions[-1]
                                          if len(cdp.pointer_interactions) > pointer_start else None)
                        if not clicked:
                            miss_record = {
                                "index": attempt_index, "draw_observed": False, "target_hit": False,
                                "candidate": candidate, "prechecked_unobstructed": True,
                                "elapsed_ms": round((time.perf_counter() - input_started) * 1000.0, 3),
                                "pointer_interaction": pointer_record,
                                "error": "candidate no longer passed the immediate real Canvas hit check"}
                            action_state["selection_attempt_records"].append(miss_record)
                            continue
                        try:
                            cdp.wait_for("(document.querySelector('.galaxy-detail h2')?.textContent || '') !== "
                                         + json.dumps(before_label), timeout=1.5, interval=0.05)
                        except Exception:
                            action_state["selection_attempt_records"].append({
                                "index": attempt_index, "draw_observed": False, "target_hit": True,
                                "selection_changed": False, "candidate": candidate,
                                "prechecked_unobstructed": True, "pointer_interaction": pointer_record,
                                "elapsed_ms": round((time.perf_counter() - input_started) * 1000.0, 3),
                                "error": "Canvas received the real click but selected no different concept"})
                            continue
                        try:
                            cdp.wait_for(f"window.__stage5Lifecycle.snapshot().canvasDrawCalls > {before_draws}", timeout=5)
                        except Exception as exc:
                            action_state["selection_attempt_records"].append({
                                "index": attempt_index, "draw_observed": False,
                                "candidate": candidate,"prechecked_unobstructed": True,
                                "pointer_interaction": pointer_record,
                                "elapsed_ms": round((time.perf_counter() - input_started) * 1000.0, 3),
                                "error": f"{type(exc).__name__}: {exc}"})
                            capture_frame_diagnostic(round_record, f"frame_round_{round_index + 1}_selection_sample",
                                                     f"selected concept did not produce a subsequent Canvas draw: {type(exc).__name__}: {exc}")
                            raise
                        latency_ms = (time.perf_counter() - input_started) * 1000.0
                        selection_draw_latencies.append(latency_ms)
                        action_state["selection_attempt_records"].append({
                            "index": attempt_index, "draw_observed": True, "target_hit": True,
                            "selection_changed": True, "candidate": candidate,
                            "prechecked_unobstructed": True,"pointer_interaction": pointer_record,
                            "elapsed_ms": round(latency_ms, 3), "error": None})
                        after_label = cdp.evaluate("document.querySelector('.galaxy-detail h2')?.textContent || ''")
                        if after_label and after_label != before_label:
                            action_count += 1
                            action_state["actions_executed"] = action_count
                        action_state["selection_draw_latencies"] = selection_draw_latencies
                    elif action == "zoom":
                        selector = 'button[aria-label="放大"]' if action_count % 2 == 0 else 'button[aria-label="缩小"]'
                        before_draws = int(cdp.evaluate("window.__stage5Lifecycle.snapshot().canvasDrawCalls"))
                        if not cdp.click(selector):
                            capture_frame_diagnostic(round_record, f"frame_round_{round_index + 1}_zoom_sample",
                                                     f"zoom control click failed for {selector}")
                            raise AcceptanceError("zoom control click failed; frame segment was not retried")
                        action_count += 1
                        action_state["actions_executed"] = action_count
                        cdp.wait_for(f"window.__stage5Lifecycle.snapshot().canvasDrawCalls > {before_draws}", timeout=5)
                    else:
                        if not cdp.drag_canvas(dx=26 if action_count % 2 == 0 else -26,
                                               dy=12 if action_count % 2 == 0 else -12):
                            capture_frame_diagnostic(round_record, f"frame_round_{round_index + 1}_camera_sample",
                                                     "camera sample could not perform a trusted Canvas drag")
                            raise AcceptanceError("camera sample drag failed; frame segment was not retried")
                        action_count += 1
                        action_state["actions_executed"] = action_count
                        time.sleep(0.15)
                sample_state = cdp.evaluate("window.__stage5Lifecycle.snapshot()")
                action_intervals = [float(sample["interval_ms"]) for sample in sample_state["continuousFrameIntervals"]
                                    if sample.get("action") == action]
                callback_durations = [float(sample["callback_duration_ms"]) for sample in sample_state["canvasFrameSamples"]
                                      if sample.get("action") == action]
                clear_rect_durations = [float(sample["duration_ms"]) for sample in sample_state["clearRectDurationSamples"]
                                        if sample.get("action") == action]
                action_state.update({"action_started": action_start, "sampling_started": True,
                                     "actions_executed": action_count, "attempts": attempts,
                                     "selection_draw_latencies": selection_draw_latencies})
                capture_segment(action, segment, action_state, sample_state)
                segment["complete"] = bool(segment["duration_complete"] and segment.get("gate_passed"))
                self.assertGreater(action_count, 0, f"no real {action} UI actions were executed")
                if action == "selection":
                    self.assertTrue(selection_draw_latencies, "real node selections must produce observed Canvas draw callbacks")
                else:
                    self.assertGreaterEqual(len(action_intervals), 60, f"{action} continuous Canvas-draw interval sample too small")
                    self.assertIsNotNone(segment["continuous_draw_interval_p95_ms"])
                    self.assertLessEqual(float(segment["continuous_draw_interval_p95_ms"]), threshold,
                                         f"{size} {action} continuous Canvas-draw interval P95 exceeded {threshold} ms")
                active.update({"action": None, "segment": None, "action_state": None})
            round_record["elapsed_seconds"] = round(time.monotonic() - round_start, 3)
            round_record["actual_elapsed_seconds"] = round_record["elapsed_seconds"]
            round_record["complete"] = len(actions) == 3 and all(bool(item.get("complete"))
                                                                 for item in actions.values())
            active.update({"round": None, "round_started": None})

        regression: dict[str, Any] = {
            "status": "in_progress",
            "scope": "one full-motion real Canvas drag followed by the actual overview-reset button",
            "sampling_excluded_from_frame_rounds": True,
            "input_timing_semantics": "trusted Canvas pointerup to trusted overview click <=50ms validates that the requested immediate input sequence was exercised; it is not a product latency threshold",
            "monitor_scope": "exactly 80 window.requestAnimationFrame callbacks; this is not a scene RAF count, continuous Canvas draw guarantee, compositor presentation, or GPU measurement",
            "ambient_motion_note": "full-motion engine may begin bounded ambient camera drift after more than 90 idle scene RAFs; this check does not require indefinite absolute stillness",
            "session_storage_key": "kq-galaxy-session-v1",
            "session_camera_path": "top-level v2 camera, alongside graphKey and selected",
            "camera_tolerance": {"overview_x_world_units": 0.75, "overview_y_world_units": 0.75,
                                 "overview_scale": 0.002, "last_10_x_y_world_units": 0.5,
                                 "last_10_scale": 0.002,
                                 "zoom_label": "integer percent within 0.5 of stored scale*100"},
        }
        ctx.browser_functional["canvas_overview_reset_regression"] = regression
        probe_installed = False
        regression_error: Exception | None = None
        cleanup_error: str | None = None
        try:
            overview, anchor = prepare_frame_round(regression, "immediate_drag_overview_reset")
            baseline_camera = overview["session"]["camera"]
            anchor_id = str(ctx.dataset["first_id"])
            anchor_label = f"Stage 5 concept 000000 size {size}"
            expected_db_uuid = anchor.get("dbUuid")
            if not expected_db_uuid or anchor.get("session", {}).get("selected") != anchor_id:
                raise AcceptanceError("regression anchor did not bind to the fixture before drag")
            if (overview.get("dbUuid") != expected_db_uuid
                    or overview.get("session", {}).get("graphKey") != anchor.get("session", {}).get("graphKey")):
                raise AcceptanceError("overview baseline and persisted anchor came from different fixture snapshots")

            def persisted_anchor_differs_from_overview() -> bool:
                expression = FRAME_ANCHOR_CAMERA_DIFFERS_JS.replace(
                    "__ANCHOR_ID__", json.dumps(anchor_id)
                ).replace("__BASELINE_CAMERA__", json.dumps(baseline_camera, separators=(",", ":")))
                return bool(cdp.evaluate(expression))

            anchor_camera_differs_expression = FRAME_ANCHOR_CAMERA_DIFFERS_JS.replace(
                "__ANCHOR_ID__", json.dumps(anchor_id)
            ).replace("__BASELINE_CAMERA__", json.dumps(baseline_camera, separators=(",", ":")))
            cdp.wait_for(anchor_camera_differs_expression, timeout=10, interval=0.05)
            cdp.wait_for(
                session_ready_expression(anchor_id),
                timeout=10, interval=0.05,
            )
            if not persisted_anchor_differs_from_overview():
                raise AcceptanceError("pre-drag persisted anchor camera did not differ from the real overview baseline")
            anchor_before_drag = cdp.evaluate(FRAME_SCENE_OBSERVATION_JS)
            if (not anchor_before_drag.get("graphKeyMatchesFixture")
                    or anchor_before_drag.get("session", {}).get("selected") != anchor_id
                    or not persisted_anchor_differs_from_overview()):
                raise AcceptanceError("pre-drag persisted anchor state became stale or unbound")
            regression["overview_baseline"] = {
                "db_uuid": overview.get("dbUuid"),
                "graph_key": overview["session"].get("graphKey"),
                "camera": baseline_camera,
                "zoom_label": overview.get("zoomLabel"),
                "selected": overview["session"].get("selected"),
                "draw_calls": overview.get("canvasDrawCalls"),
            }
            regression["persisted_anchor_before_drag"] = {
                "db_uuid": anchor_before_drag.get("dbUuid"),
                "graph_key": anchor_before_drag.get("session", {}).get("graphKey"),
                "selected": anchor_before_drag.get("session", {}).get("selected"),
                "camera": anchor_before_drag.get("session", {}).get("camera"),
                "zoom_label": anchor_before_drag.get("zoomLabel"),
                "camera_differs_from_overview": True,
            }

            overview_button_selector = 'button[aria-label="回到总览"]'
            prefetched_button = cdp.evaluate(OVERVIEW_BUTTON_PREFETCH_JS)
            regression["overview_button_prefetch_before_drag"] = prefetched_button
            if (not prefetched_button or not prefetched_button.get("present")
                    or not prefetched_button.get("enabled") or not prefetched_button.get("inViewport")
                    or not prefetched_button.get("hitMatchesTarget")):
                raise AcceptanceError("overview reset button center was not a visible unobscured hit before drag")

            install_js = IMMEDIATE_RESET_PROBE_INSTALL_JS.replace(
                "__EXPECTED_DB_UUID__", json.dumps(expected_db_uuid)
            ).replace("__EXPECTED_OVERVIEW_CAMERA__", json.dumps(baseline_camera, separators=(",", ":")))
            install_result = cdp.evaluate(install_js)
            probe_installed = bool(install_result and install_result.get("installed"))
            regression["probe_install"] = install_result
            if not probe_installed:
                raise AcceptanceError("same-page trusted-input/80-RAF observer did not install")

            drag_dx, drag_dy = 42.0, 19.0
            drag_ok = cdp.drag_canvas(dx=drag_dx, dy=drag_dy)
            drag_record = cdp.pointer_interactions[-1] if cdp.pointer_interactions else None
            regression["drag"] = {
                "method": "real CDP mouse drag over hit-tested Galaxy Canvas coordinates",
                "requested_delta_css_px": {"x": drag_dx, "y": drag_dy},
                "cdp_record": drag_record,
                "dispatched": drag_ok,
            }
            if not drag_ok:
                raise AcceptanceError("real Canvas drag could not be dispatched")
            reset_click_ok = cdp.click_at_immediate(
                float(prefetched_button["x"]), float(prefetched_button["y"]),
                expected_selector=overview_button_selector,
            )
            reset_click_record = cdp.pointer_interactions[-1] if cdp.pointer_interactions else None
            regression["reset_click"] = {
                "method": "fresh one-sample elementFromPoint hit check then immediate trusted CDP mouse dispatch",
                "prefetched_center": {"x": prefetched_button["x"], "y": prefetched_button["y"]},
                "cdp_record": reset_click_record,
                "dispatched": reset_click_ok,
            }
            if not reset_click_ok:
                raise AcceptanceError("immediate real overview-button hit check failed after drag")

            cdp.wait_for("window.__stage5ImmediateResetProbe?.finished===true", timeout=15, interval=0.01)
            probe = cdp.evaluate(IMMEDIATE_RESET_PROBE_READ_JS)
            regression["probe"] = probe
            if not probe or not probe.get("finished"):
                regression["status"] = "invalid_measurement_window"
                raise AcceptanceError("fixed 80-browser-RAF observer did not finish")
            if float(probe.get("performanceDeltaMs") or 0.0) < 180.0:
                regression["status"] = "invalid_measurement_window"
                regression["invalid_window_reason"] = "80 browser RAF callbacks ended before the 180ms session-storage debounce could be observed"
                raise AcceptanceError(regression["invalid_window_reason"])

            drag_probe = probe.get("drag") or {}
            pointer_delta = drag_probe.get("observedDelta") or {}
            reset_event = probe.get("resetClick") or {}
            click_session = reset_event.get("sessionAtClick") or {}
            click_camera = click_session.get("camera") or {}
            fixed_window_sample = probe.get("fixedWindowFinalSample") or {}
            current_session = fixed_window_sample.get("session") or {}
            final_camera = current_session.get("camera") or {}
            final_zoom_label = fixed_window_sample.get("zoomLabel")
            last_samples = list(probe.get("frameSamples") or [])
            last_sample_sessions = [sample.get("session") or {} for sample in last_samples]
            last_sample_cameras = [session.get("camera") for session in last_sample_sessions]

            def zoom_matches(camera: dict[str, Any] | None, label: Any) -> bool:
                if not camera or not isinstance(label, str):
                    return False
                try:
                    zoom = float(label.rstrip("%"))
                    scale_percent = float(camera["scale"]) * 100.0
                except (TypeError, ValueError, KeyError):
                    return False
                return abs(zoom - scale_percent) <= 0.5

            coordinate_ranges_ok = bool(last_sample_cameras) and all(
                camera is not None for camera in last_sample_cameras
            )
            if coordinate_ranges_ok:
                x_values = [float(camera["x"]) for camera in last_sample_cameras if camera is not None]
                y_values = [float(camera["y"]) for camera in last_sample_cameras if camera is not None]
                scale_values = [float(camera["scale"]) for camera in last_sample_cameras if camera is not None]
                coordinate_ranges_ok = (
                    max(x_values) - min(x_values) <= 0.5
                    and max(y_values) - min(y_values) <= 0.5
                    and max(scale_values) - min(scale_values) <= 0.002
                )
            overview_camera_matches = bool(final_camera) and (
                abs(float(final_camera.get("x", float("inf"))) - float(baseline_camera["x"])) <= 0.75
                and abs(float(final_camera.get("y", float("inf"))) - float(baseline_camera["y"])) <= 0.75
                and abs(float(final_camera.get("scale", float("inf"))) - float(baseline_camera["scale"])) <= 0.002
            )
            session_frames_bound = len(last_samples) == 10 and all(
                session.get("version") == 2
                and session.get("graphKey") == probe.get("expectedGraphKey")
                and session.get("selected") is None
                and session.get("camera") is not None
                for session in last_sample_sessions
            )
            anchor_session_fresh_at_click = (
                click_session.get("version") == 2
                and click_session.get("graphKey") == probe.get("expectedGraphKey")
                and click_session.get("selected") == anchor_id
                and bool(click_camera)
                and (abs(float(click_camera.get("x", float("inf"))) - float(baseline_camera["x"])) > 0.75
                     or abs(float(click_camera.get("y", float("inf"))) - float(baseline_camera["y"])) > 0.75
                     or abs(float(click_camera.get("scale", float("inf"))) - float(baseline_camera["scale"])) > 0.002)
            )
            input_sequence_valid = (
                bool(drag_probe.get("trusted"))
                and abs(float(pointer_delta.get("x", 0.0))) >= 30.0
                and abs(float(pointer_delta.get("y", 0.0))) >= 10.0
                and bool(reset_event.get("trusted"))
                and reset_event.get("targetAriaLabel") == "回到总览"
                and anchor_session_fresh_at_click
                and isinstance(reset_event.get("pointerupToClickMs"), (int, float))
                and 0.0 <= float(reset_event["pointerupToClickMs"]) <= 50.0
            )
            if not input_sequence_valid:
                regression["status"] = "invalid_input_sequence"
                regression["invalid_input_sequence_reason"] = (
                    "trusted drag, persisted anchor state, or immediate real overview click evidence did not meet the input-exercise conditions"
                )
                raise AcceptanceError(regression["invalid_input_sequence_reason"])
            checks = {
                "exactly_80_browser_raf_samples": int(probe.get("framesSeen") or 0) == 80,
                "at_least_one_actual_canvas_draw_after_reset_click": int(probe.get("canvasDrawCountDelta") or 0) >= 1,
                "session_storage_reached_reset_state_within_fixed_window": bool(probe.get("sessionMatchedAtFrame"))
                    and 1 <= int(probe["sessionMatchedAtFrame"].get("frame", 0)) <= 80,
                "fixed_window_final_session_is_version2_fixture_bound_and_unselected": current_session.get("version") == 2
                    and current_session.get("graphKey") == probe.get("expectedGraphKey")
                    and current_session.get("selected") is None and bool(final_camera),
                "fixed_window_final_camera_matches_persisted_overview_baseline": overview_camera_matches,
                "last_10_camera_samples_stable_within_tolerance": coordinate_ranges_ok,
                "last_10_sessions_fixture_bound_and_unselected": session_frames_bound,
                "fixed_window_final_zoom_label_matches_saved_camera": zoom_matches(final_camera, final_zoom_label),
                "last_10_zoom_labels_match_each_saved_camera": len(last_samples) == 10 and all(
                    zoom_matches(camera, sample.get("zoomLabel"))
                    for camera, sample in zip(last_sample_cameras, last_samples)
                ),
            }
            regression["checks"] = checks
            regression["observed_metrics"] = {
                "frames_seen": probe.get("framesSeen"),
                "performance_delta_ms": probe.get("performanceDeltaMs"),
                "pointerup_to_click_ms": reset_event.get("pointerupToClickMs"),
                "canvas_draw_count_delta": probe.get("canvasDrawCountDelta"),
                "db_uuid": probe.get("expectedDbUuid"),
                "graph_key": current_session.get("graphKey"),
                "stored_camera": final_camera,
                "selected": current_session.get("selected"),
                "zoom_label": final_zoom_label,
                "post_window_diagnostic": probe.get("postWindowDiagnostic"),
                "session_matched_at_frame": probe.get("sessionMatchedAtFrame"),
                "last_10_session_cameras": last_sample_cameras,
            }
            failed_checks = [name for name, passed in checks.items() if not passed]
            if failed_checks:
                regression["status"] = "observed_gate_failure_or_incomplete_evidence"
                regression["failed_checks"] = failed_checks
                raise AcceptanceError("immediate overview-reset regression did not satisfy: " + ", ".join(failed_checks))
            regression["status"] = "passed_within_limited_observation_window"
            regression["passed_scope"] = "real drag/reset input sequence, saved camera equal to pre-drag overview baseline, last 10 of 80 browser RAF samples stable, and at least one post-reset Canvas draw"
        except Exception as exc:
            regression_error = exc
            if regression.get("status") == "in_progress":
                regression["status"] = "observed_gate_failure_or_incomplete_evidence"
            regression["failure"] = f"{type(exc).__name__}: {exc}"
            capture_frame_diagnostic(regression, "immediate_drag_overview_reset", regression["failure"])
        finally:
            if probe_installed:
                try:
                    cleanup_result = cdp.evaluate(IMMEDIATE_RESET_PROBE_CLEANUP_JS)
                    regression["probe_cleanup"] = cleanup_result
                    if (not cleanup_result or not cleanup_result.get("probePresent")
                            or not cleanup_result.get("listenersRemoved")
                            or cleanup_result.get("pendingRafAfter") is not False
                            or not cleanup_result.get("probeDeleted")):
                        cleanup_error = "observer cleanup did not confirm probe removal, listener removal, and no pending RAF"
                        regression["probe_cleanup_error"] = cleanup_error
                except Exception as exc:
                    cleanup_error = f"{type(exc).__name__}: {exc}"
                    regression["probe_cleanup_error"] = cleanup_error
            else:
                regression["probe_cleanup"] = {"probe_installed": False, "listeners_removed": True,
                                               "pending_probe_raf": False}
        if cleanup_error:
            regression["status"] = "cleanup_incomplete"
            capture_frame_diagnostic(regression, "immediate_drag_overview_reset_cleanup", cleanup_error)
            raise AcceptanceError("immediate-reset observer cleanup was incomplete") from regression_error
        if regression_error is not None:
            raise AcceptanceError(f"immediate drag→overview regression is not accepted: {regression['failure']}") from regression_error


IMMEDIATE_COORDINATE_HIT_TEST_JS = r"""
(()=>{const x=__X__,y=__Y__,expected=document.querySelector(__EXPECTED_SELECTOR__),target=document.elementFromPoint(x,y);
const r=expected?.getBoundingClientRect();
const describe=e=>e?{tag:e.tagName,class_name:String(e.className?.baseVal??e.className??''),
aria_label:e.getAttribute?.('aria-label')||null}:null;
return {x,y,expected_selector:__EXPECTED_SELECTOR__,in_viewport:x>=0&&y>=0&&x<innerWidth&&y<innerHeight,
expected_rect:r?{left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height}:null,
expected_enabled:!!expected&&!expected.disabled,hit:describe(target),expected:describe(expected),
hit_matches_target:!!expected&&!!target&&(target===expected||expected.contains(target))}})()
"""

FRAME_SESSION_READY_JS = r"""
(()=>{const frame=window.__stage5Lifecycle?.frameProbe?.();const db=frame?.workerIdentity?.dbUuid;let saved=null;
try{saved=JSON.parse(sessionStorage.getItem('kq-galaxy-session-v1')||'null')}catch{return false}
return !!db&&saved?.version===2&&saved.graphKey===('galaxy-camera:'+JSON.stringify([db,'galaxy','']))
&&saved.selected===__EXPECTED_SELECTED__
&&saved.camera&&[saved.camera.x,saved.camera.y,saved.camera.scale].every(Number.isFinite)})()
"""

FRAME_GLOBAL_SEARCH_STATE_JS = r"""
(()=>{const input=document.querySelector('input[aria-label="搜索概念"]');
const panel=document.querySelector('.galaxy-search__results');const style=panel?getComputedStyle(panel):null;
const rect=panel?.getBoundingClientRect();const resultButtons=panel?.querySelectorAll('button').length||0;
const overlayVisible=!!panel&&!!style&&!!rect&&style.display!=='none'&&style.visibility!=='hidden'
&&Number(style.opacity)!==0&&rect.width>0&&rect.height>0&&resultButtons>0;
return {inputPresent:!!input,inputValue:input?.value??null,resultsOverlayPresent:!!panel,
resultsOverlayVisible:overlayVisible,resultButtonCount:resultButtons}})()
"""

FRAME_GLOBAL_SEARCH_HIDDEN_JS = r"""
(()=>{const state=(FRAME_GLOBAL_SEARCH_STATE_JS_PLACEHOLDER);return state.inputPresent
&&!state.resultsOverlayVisible&&state.resultButtonCount===0})()
"""

FRAME_CANVAS_CANDIDATE_OBSERVATION_JS = r"""
(()=>{const lifecycle=window.__stage5Lifecycle;const canvas=document.querySelector('.galaxy-scene canvas');
const frame=lifecycle?.frameProbe?.()||null;const candidates=lifecycle?.snapshot?.().canvasNodeCandidates||[];
const usableCandidates=[];const occludedCandidates=[];
const describe=e=>e?{tag:e.tagName,class_name:String(e.className?.baseVal??e.className??''),
aria_label:e.getAttribute?.('aria-label')||null}:null;
for(const candidate of candidates){const x=Number(candidate?.x),y=Number(candidate?.y);
const hit=Number.isFinite(x)&&Number.isFinite(y)?document.elementFromPoint(x,y):null;
if(canvas&&hit&&(hit===canvas||canvas.contains(hit)))usableCandidates.push(candidate);
else occludedCandidates.push({candidate:candidate?{key:candidate.key,x:candidate.x,y:candidate.y,radius:candidate.radius}:null,hit:describe(hit)});
}
const rect=canvas?.getBoundingClientRect();
return {canvasPresent:!!canvas,route:location.hash||'',visibility:document.visibilityState,
canvasRect:rect?{left:rect.left,top:rect.top,right:rect.right,bottom:rect.bottom,width:rect.width,height:rect.height}:null,
zoomLabel:document.querySelector('.galaxy-zoom')?.textContent?.trim()||null,
canvasDrawCalls:frame?.canvasDrawCalls??null,lastDrawTimestampMs:frame?.lastDrawTimestampMs??null,
candidateCount:candidates.length,unobstructedCount:usableCandidates.length,
occludedCount:occludedCandidates.length,occludedCandidates,
unobstructedCandidates:usableCandidates}})()
"""

FRAME_ANCHOR_CAMERA_DIFFERS_JS = r"""
(()=>{const frame=window.__stage5Lifecycle?.frameProbe?.();const db=frame?.workerIdentity?.dbUuid;let saved=null;
try{saved=JSON.parse(sessionStorage.getItem('kq-galaxy-session-v1')||'null')}catch{return false}
if(!db||saved?.version!==2||saved.graphKey!==('galaxy-camera:'+JSON.stringify([db,'galaxy','']))
||saved.selected!==__ANCHOR_ID__||!saved.camera)return false;
const baseline=__BASELINE_CAMERA__;
return [saved.camera.x,saved.camera.y,saved.camera.scale].every(Number.isFinite)
&&(Math.abs(saved.camera.x-baseline.x)>0.75||Math.abs(saved.camera.y-baseline.y)>0.75
||Math.abs(saved.camera.scale-baseline.scale)>0.002)})()
"""

OVERVIEW_BUTTON_PREFETCH_JS = r"""
(()=>{const button=document.querySelector('button[aria-label="回到总览"]');
if(!button)return {present:false};const rect=button.getBoundingClientRect();
const x=rect.left+rect.width/2,y=rect.top+rect.height/2,target=document.elementFromPoint(x,y);
return {present:true,enabled:!button.disabled,
rect:{left:rect.left,top:rect.top,right:rect.right,bottom:rect.bottom,width:rect.width,height:rect.height},
x,y,inViewport:x>=0&&y>=0&&x<innerWidth&&y<innerHeight,
hitMatchesTarget:!!target&&(target===button||button.contains(target)),
hit:target?{tag:target.tagName,className:String(target.className?.baseVal??target.className??'')}:null}})()
"""

FRAME_SCENE_OBSERVATION_JS = r"""
(()=>{
  const lifecycle=window.__stage5Lifecycle;
  const frame=lifecycle?.frameProbe?.()||null;
  const canvas=document.querySelector('.galaxy-scene canvas');
  const rect=canvas?.getBoundingClientRect();
  let session=null;
  try {
    const raw=sessionStorage.getItem('kq-galaxy-session-v1');
    const value=raw?JSON.parse(raw):null;
    if(value&&value.version===2&&typeof value.graphKey==='string'){
      const camera=value.camera&&[value.camera.x,value.camera.y,value.camera.scale].every(Number.isFinite)
        ?{x:value.camera.x,y:value.camera.y,scale:value.camera.scale}:null;
      session={version:value.version,graphKey:value.graphKey,camera,
        selected:typeof value.selected==='string'?value.selected:null,
        selectedRelation:typeof value.selectedRelation==='string'?value.selectedRelation:null,
        selectedAggregate:typeof value.selectedAggregate==='string'?value.selectedAggregate:null};
    }
  } catch {}
  const identity=frame?.workerIdentity||null;
  const dbUuid=typeof identity?.dbUuid==='string'?identity.dbUuid:null;
  const expectedGraphKey=dbUuid?`galaxy-camera:${JSON.stringify([dbUuid,'galaxy',''])}`:null;
  return {
    route:location.hash||'',visibility:document.visibilityState,
    canvasRect:rect?{left:rect.left,top:rect.top,right:rect.right,bottom:rect.bottom,width:rect.width,height:rect.height}:null,
    zoomLabel:document.querySelector('.galaxy-zoom')?.textContent?.trim()||null,
    detailHeading:document.querySelector('.galaxy-detail h2')?.textContent?.trim()||null,
    session,dbUuid,expectedGraphKey,
    graphKeyMatchesFixture:!!session&&!!expectedGraphKey&&session.graphKey===expectedGraphKey,
    canvasDrawCalls:frame?.canvasDrawCalls??null,
    lastDrawTimestampMs:frame?.lastDrawTimestampMs??null,
    candidateCount:frame?.canvasNodeCandidateCount??null,
    lastCandidate:frame?.lastCandidate??null
  };
})()
"""

IMMEDIATE_RESET_PROBE_INSTALL_JS = r"""
(()=>{
  const expectedDbUuid=__EXPECTED_DB_UUID__;
  const expectedOverviewCamera=__EXPECTED_OVERVIEW_CAMERA__;
  const expectedGraphKey=`galaxy-camera:${JSON.stringify([expectedDbUuid,'galaxy',''])}`;
  const key='kq-galaxy-session-v1';
  const canvas=document.querySelector('.galaxy-scene canvas');
  const button=document.querySelector('button[aria-label="回到总览"]');
  if(!canvas||!button)return {installed:false,reason:'canvas or overview button missing'};
  const probe={installed:true,expectedDbUuid,expectedGraphKey,expectedOverviewCamera,
    framesSeen:0,frameSamples:[],sessionMatchedAtFrame:null,
    lastCanvasPointerDown:null,lastCanvasPointerUp:null,drag:null,resetClick:null,
    initialDrawCalls:null,finished:false,rafId:null,cleanup:null};
  const readSession=()=>{
    try {
      const raw=sessionStorage.getItem(key);
      const value=raw?JSON.parse(raw):null;
      if(!value||value.version!==2||typeof value.graphKey!=='string')return null;
      const camera=value.camera&&[value.camera.x,value.camera.y,value.camera.scale].every(Number.isFinite)
        ?{x:value.camera.x,y:value.camera.y,scale:value.camera.scale}:null;
      return {version:value.version,graphKey:value.graphKey,camera,
        selected:typeof value.selected==='string'?value.selected:null,
        selectedRelation:typeof value.selectedRelation==='string'?value.selectedRelation:null,
        selectedAggregate:typeof value.selectedAggregate==='string'?value.selectedAggregate:null};
    } catch { return null; }
  };
  const isCanvasEvent=event=>event.target instanceof Element
    && event.target.closest('.galaxy-scene canvas')===canvas;
  const onPointerDown=event=>{
    if(!event.isTrusted||!isCanvasEvent(event))return;
    probe.lastCanvasPointerDown={trusted:event.isTrusted,performanceMs:performance.now(),
      x:event.clientX,y:event.clientY,pointerId:event.pointerId,button:event.button};
  };
  const onPointerUp=event=>{
    if(!event.isTrusted||!isCanvasEvent(event))return;
    const point={trusted:event.isTrusted,performanceMs:performance.now(),
      x:event.clientX,y:event.clientY,pointerId:event.pointerId,button:event.button};
    probe.lastCanvasPointerUp=point;
    if(probe.lastCanvasPointerDown){
      probe.drag={pointerDown:probe.lastCanvasPointerDown,pointerUp:point,
        observedDelta:{x:point.x-probe.lastCanvasPointerDown.x,y:point.y-probe.lastCanvasPointerDown.y},
        trusted:probe.lastCanvasPointerDown.trusted&&point.trusted};
    }
  };
  const frameSample=()=>{
    probe.rafId=null;
    probe.framesSeen++;
    const frame=window.__stage5Lifecycle?.frameProbe?.()||null;
    const zoomLabel=document.querySelector('.galaxy-zoom')?.textContent?.trim()||null;
    const sample={index:probe.framesSeen,performanceMs:performance.now(),
      canvasDrawCalls:frame?.canvasDrawCalls??null,
      candidateCount:frame?.canvasNodeCandidateCount??null,
      session:readSession(),zoomLabel};
    const camera=sample.session?.camera;
    const expected=probe.expectedOverviewCamera;
    if(probe.sessionMatchedAtFrame===null&&sample.session?.version===2
      &&sample.session.graphKey===probe.expectedGraphKey&&sample.session.selected===null&&camera&&expected
      &&Math.abs(camera.x-expected.x)<=0.75&&Math.abs(camera.y-expected.y)<=0.75
      &&Math.abs(camera.scale-expected.scale)<=0.002){
      probe.sessionMatchedAtFrame={frame:probe.framesSeen,performanceMs:sample.performanceMs};
    }
    probe.frameSamples.push(sample);
    if(probe.frameSamples.length>10)probe.frameSamples.shift();
    if(probe.framesSeen<80)probe.rafId=requestAnimationFrame(frameSample);
    else {
      probe.fixedWindowFinalSample={...sample,
        session:sample.session?{...sample.session,
          camera:sample.session.camera?{...sample.session.camera}:null}:null};
      probe.finished=true;
      probe.finishPerformanceMs=sample.performanceMs;
      probe.performanceDeltaMs=sample.performanceMs-(probe.resetClick?.performanceMs??sample.performanceMs);
      probe.finalDrawCalls=probe.fixedWindowFinalSample.canvasDrawCalls;
      probe.canvasDrawCountDelta=Number.isFinite(probe.fixedWindowFinalSample.canvasDrawCalls)
        &&Number.isFinite(probe.initialDrawCalls)
        ?probe.fixedWindowFinalSample.canvasDrawCalls-probe.initialDrawCalls:null;
    }
  };
  const onOverviewClick=event=>{
    if(!(event.target instanceof Element)||!button.contains(event.target)||probe.resetClick)return;
    const now=performance.now();
    probe.resetClick={trusted:event.isTrusted,performanceMs:now,
      pointerupToClickMs:probe.lastCanvasPointerUp?now-probe.lastCanvasPointerUp.performanceMs:null,
      targetAriaLabel:button.getAttribute('aria-label'),sessionAtClick:readSession()};
    const initialFrame=window.__stage5Lifecycle?.frameProbe?.()||null;
    probe.initialDrawCalls=initialFrame?.canvasDrawCalls??null;
    probe.rafId=requestAnimationFrame(frameSample);
  };
  document.addEventListener('pointerdown',onPointerDown,true);
  document.addEventListener('pointerup',onPointerUp,true);
  document.addEventListener('click',onOverviewClick,true);
  probe.removeListeners=()=>{
    document.removeEventListener('pointerdown',onPointerDown,true);
    document.removeEventListener('pointerup',onPointerUp,true);
    document.removeEventListener('click',onOverviewClick,true);
  };
  probe.readSession=readSession;
  window.__stage5ImmediateResetProbe=probe;
  return {installed:true,expectedDbUuid,expectedGraphKey,
    canvasPresent:!!canvas,overviewButtonPresent:!!button};
})()
"""

IMMEDIATE_RESET_PROBE_READ_JS = r"""
(()=>{
  const probe=window.__stage5ImmediateResetProbe;
  if(!probe)return null;
  const observedAfterWindowPerformanceMs=performance.now();
  const currentSession=probe.readSession?.()||null;
  const currentFrame=window.__stage5Lifecycle?.frameProbe?.()||null;
  const zoomLabel=document.querySelector('.galaxy-zoom')?.textContent?.trim()||null;
  return {
    installed:probe.installed,expectedDbUuid:probe.expectedDbUuid,
    expectedGraphKey:probe.expectedGraphKey,expectedOverviewCamera:probe.expectedOverviewCamera,
    sessionMatchedAtFrame:probe.sessionMatchedAtFrame,framesSeen:probe.framesSeen,
    finished:probe.finished,performanceDeltaMs:probe.performanceDeltaMs??null,
    initialDrawCalls:probe.initialDrawCalls,finalDrawCalls:probe.finalDrawCalls??null,
    canvasDrawCountDelta:probe.canvasDrawCountDelta??null,
    fixedWindowFinalSample:probe.fixedWindowFinalSample??null,
    postWindowDiagnostic:{observedPerformanceMs:observedAfterWindowPerformanceMs,
      currentCandidateCount:currentFrame?.canvasNodeCandidateCount??null,
      lastDrawTimestampMs:currentFrame?.lastDrawTimestampMs??null,currentSession,zoomLabel},
    drag:probe.drag,resetClick:probe.resetClick,
    frameSamples:probe.frameSamples.map(sample=>({...sample,
      session:sample.session?{...sample.session,camera:sample.session.camera?{...sample.session.camera}:null}:null}))
  };
})()
"""

IMMEDIATE_RESET_PROBE_CLEANUP_JS = r"""
(()=>{
  const probe=window.__stage5ImmediateResetProbe;
  if(!probe)return {probePresent:false,rafCancelled:false,listenersRemoved:false};
  const hadPendingRaf=probe.rafId!==null;
  if(hadPendingRaf)cancelAnimationFrame(probe.rafId);
  probe.rafId=null;
  probe.removeListeners?.();
  probe.cleanup={rafCancelled:hadPendingRaf,listenersRemoved:true,
    pendingRafAfter:false,probeDeleted:true,finished:probe.finished,framesSeen:probe.framesSeen};
  delete window.__stage5ImmediateResetProbe;
  return {probePresent:true,rafCancelled:hadPendingRaf,listenersRemoved:true,
    pendingRafAfter:false,probeDeleted:true,finished:probe.finished,framesSeen:probe.framesSeen};
})()
"""


RAF_INSTRUMENTATION = r"""
(() => {
  if (window.__stage5RafInstalled) return;
  window.__stage5RafInstalled = true;
  window.__stage5Action = 'idle';
  const navigationTiming = performance.getEntriesByType('navigation')[0] || null;
  const navigationStarted = navigationTiming ? navigationTiming.startTime : 0;
  const listenerCounts = {
    persistent: { window: 0, document: 0, scene_root: 0, scene_canvas: 0 },
    once: { window: 0, document: 0, scene_root: 0, scene_canvas: 0 },
    added: { window: 0, document: 0, scene_root: 0, scene_canvas: 0 },
    removed: { window: 0, document: 0, scene_root: 0, scene_canvas: 0 }
  };
  const lifecycle = { workersCreated: 0, workersLive: 0, workerMessages: 0,
    workerMessagesPosted: 0, successfulLayoutResponses: 0, unmatchedLayoutResponses: 0,
    workerUrls: [], workerRequests: [], workerResponses: [], workerPayloadConceptCounts: [],
    workerPayloadMaxConcepts: 0, canvasDrawCalls: 0, canvasDrawCallsByAction: {},
    clearRectDurationSamples: [], canvasFrameSamples: [], continuousFrameIntervals: [],
    firstSuccessfulLayoutResponseAt: null, firstCanvasDrawAfterSuccessfulResponseAt: null,
    canvasNodeCandidates: [], canvasLinkCandidates: [], visibilityChangeHistory: [],
    visibilityChangeHistorySequence: 0, visibilityChangeHistoryDropped: 0,
    visibilityChangeHistoryComplete: true,
    sceneRafPending: 0, allRafPending: 0,
    sceneTimeoutsPending: 0, sceneIntervalsPending: 0 };
  const listenerMap = new WeakMap();
  const originalAdd = EventTarget.prototype.addEventListener;
  const originalRemove = EventTarget.prototype.removeEventListener;
  const recordVisibility = (eventType) => {
    const record = {
      sequence: ++lifecycle.visibilityChangeHistorySequence,
      event_type: eventType,
      performance_time_ms: performance.now(),
      wall_clock_utc: new Date().toISOString(),
      visibility_state: document.visibilityState
    };
    lifecycle.visibilityChangeHistory.push(record);
  };
  recordVisibility('instrumentation_initial');
  originalAdd.call(document, 'visibilitychange', () => recordVisibility('visibilitychange'), { passive: true });
  function targetScope(target) {
    if (target === window) return 'window';
    if (target === document) return 'document';
    if (!(target instanceof Element)) return null;
    const scene = target.closest('.galaxy-scene');
    if (!scene) return null;
    return target instanceof HTMLCanvasElement ? 'scene_canvas' : 'scene_root';
  }
  function listenerBucket(target, type, capture, create) {
    let targetEntries = listenerMap.get(target);
    if (!targetEntries && create) { targetEntries = new Map(); listenerMap.set(target, targetEntries); }
    if (!targetEntries) return null;
    const key = `${type}:${capture}`;
    let entries = targetEntries.get(key);
    if (!entries && create) { entries = new Map(); targetEntries.set(key, entries); }
    return entries || null;
  }
  function releaseListener(record) {
    if (record.released) return;
    record.released = true;
    const entries = listenerBucket(record.target, record.type, record.capture, false);
    entries?.delete(record.listener);
    const bucket = record.once ? listenerCounts.once : listenerCounts.persistent;
    bucket[record.scope] = Math.max(0, bucket[record.scope] - 1);
    listenerCounts.removed[record.scope]++;
    if (record.signal && record.onAbort) originalRemove.call(record.signal, 'abort', record.onAbort);
  }
  EventTarget.prototype.addEventListener = function(type, listener, options) {
    const scope = targetScope(this);
    if (!scope || !listener || (options && typeof options === 'object' && options.signal?.aborted)) {
      return originalAdd.call(this, type, listener, options);
    }
    const capture = typeof options === 'boolean' ? options : !!options?.capture;
    const entries = listenerBucket(this, type, capture, true);
    if (entries.has(listener)) return;
    const once = typeof options === 'object' && !!options.once;
    const signal = typeof options === 'object' ? options.signal : null;
    const record = { target: this, type, capture, listener, scope, once, signal, onAbort: null,
      wrapped: null, released: false };
    record.wrapped = function(event) {
      try {
        return typeof listener === 'function' ? listener.call(this, event) : listener.handleEvent.call(listener, event);
      } finally {
        if (once) releaseListener(record);
      }
    };
    entries.set(listener, record);
    const bucket = once ? listenerCounts.once : listenerCounts.persistent;
    bucket[scope]++;
    listenerCounts.added[scope]++;
    originalAdd.call(this, type, record.wrapped, options);
    if (signal) {
      record.onAbort = () => {
        originalRemove.call(record.target, record.type, record.wrapped, record.capture);
        releaseListener(record);
      };
      originalAdd.call(signal, 'abort', record.onAbort, { once: true });
    }
  };
  EventTarget.prototype.removeEventListener = function(type, listener, options) {
    const capture = typeof options === 'boolean' ? options : !!options?.capture;
    const record = listenerBucket(this, type, capture, false)?.get(listener);
    if (!record) return originalRemove.call(this, type, listener, options);
    releaseListener(record);
    return originalRemove.call(this, type, record.wrapped, options);
  };
  if (window.Worker) {
    const NativeWorker = window.Worker;
    window.Worker = class Stage5ObservedWorker extends NativeWorker {
      constructor(url, options) {
        super(url, options);
        lifecycle.workersCreated++;
        lifecycle.workersLive++;
        lifecycle.workerUrls.push(String(url));
        const requests = new Map();
        originalAdd.call(this, 'message', event => {
          lifecycle.workerMessages++;
          const value = event.data;
          const identity = value?.identity;
          if (identity && Number.isSafeInteger(identity.requestId)) {
            const request = requests.get(identity.requestId);
            const identityMatches = !!request && Object.keys(request.identity).every(key => request.identity[key] === identity[key]);
            const positionIds = Array.isArray(value.positions) ? value.positions.map(item => item?.id).filter(id => typeof id === 'string') : [];
            const positionsMatch = !!request && positionIds.length === request.ids.length
              && new Set(positionIds).size === request.ids.length
              && request.ids.every(id => positionIds.includes(id));
            const matched = value.kind === 'success' && identityMatches && positionsMatch;
            lifecycle.workerResponses.push({ identity, kind: value.kind || null,
              requested_concepts: request?.ids.length || 0, returned_positions: positionIds.length,
              identity_matches_request: identityMatches, positions_match_request: positionsMatch,
              matched_success: matched, received_at_ms: performance.now() - navigationStarted });
            requests.delete(identity.requestId);
            if (matched) {
              lifecycle.successfulLayoutResponses++;
              if (lifecycle.firstSuccessfulLayoutResponseAt === null) {
                lifecycle.firstSuccessfulLayoutResponseAt = performance.now() - navigationStarted;
              }
            } else {
              lifecycle.unmatchedLayoutResponses++;
            }
          }
        });
        const nativePost = this.postMessage.bind(this);
        this.postMessage = (...args) => {
          lifecycle.workerMessagesPosted++;
          const value = args[0];
          const inputNodes = value && value.input && Array.isArray(value.input.nodes) ? value.input.nodes : null;
          if (inputNodes) {
            const ids = new Set(inputNodes.map(node => node && typeof node.id === 'string' ? node.id : null).filter(Boolean));
            const conceptCount = ids.size;
            lifecycle.workerPayloadConceptCounts.push(conceptCount);
            lifecycle.workerPayloadMaxConcepts = Math.max(lifecycle.workerPayloadMaxConcepts, conceptCount);
            if (value.identity && Number.isSafeInteger(value.identity.requestId)) {
              const request = { identity: { ...value.identity }, ids: [...ids] };
              requests.set(value.identity.requestId, request);
              lifecycle.workerRequests.push({ identity: request.identity, requested_concepts: conceptCount,
                requested_at_ms: performance.now() - navigationStarted });
            }
          }
          return nativePost(...args);
        };
        const nativeTerminate = this.terminate.bind(this);
        this.terminate = (...args) => {
          if (!this.__stage5Terminated) { this.__stage5Terminated = true; lifecycle.workersLive--; }
          return nativeTerminate(...args);
        };
      }
    };
  }
  const originalClearRect = window.CanvasRenderingContext2D?.prototype?.clearRect;
  if (originalClearRect) {
    window.CanvasRenderingContext2D.prototype.clearRect = function(...args) {
      const sceneCanvas = this.canvas && this.canvas.closest && this.canvas.closest('.galaxy-scene');
      if (sceneCanvas) {
        const started = performance.now();
        lifecycle.canvasDrawCalls++;
        const action = window.__stage5Action || 'idle';
        lifecycle.canvasDrawCallsByAction[action] = (lifecycle.canvasDrawCallsByAction[action] || 0) + 1;
        lifecycle.canvasNodeCandidates = [];
        lifecycle.canvasLinkCandidates = [];
        const result = originalClearRect.apply(this, args);
        const duration = performance.now() - started;
        lifecycle.clearRectDurationSamples.push({ action, duration_ms: duration,
          timestamp_ms: performance.now() - navigationStarted });
        if (lifecycle.successfulLayoutResponses > 0 && lifecycle.firstCanvasDrawAfterSuccessfulResponseAt === null) {
          lifecycle.firstCanvasDrawAfterSuccessfulResponseAt = performance.now() - navigationStarted;
        }
        return result;
      }
      return originalClearRect.apply(this, args);
    };
  }
  const originalArc = window.CanvasRenderingContext2D?.prototype?.arc;
  if (originalArc) {
    window.CanvasRenderingContext2D.prototype.arc = function(x, y, radius, ...rest) {
      if (this.canvas?.closest?.('.galaxy-scene') && radius >= 4 && radius <= 24
          && x >= 0 && y >= 0 && x <= this.canvas.clientWidth && y <= this.canvas.clientHeight) {
        const key = `${Math.round(x)}:${Math.round(y)}`;
        if (!lifecycle.canvasNodeCandidates.some(item => item.key === key)) {
          const rect = this.canvas.getBoundingClientRect();
          lifecycle.canvasNodeCandidates.push({ key, canvas_x: x, canvas_y: y,
            x: rect.left + x, y: rect.top + y, radius });
          if (lifecycle.canvasNodeCandidates.length > 512) lifecycle.canvasNodeCandidates.shift();
        }
      }
      return originalArc.call(this, x, y, radius, ...rest);
    };
  }
  const contextPaths = new WeakMap();
  const originalBeginPath = window.CanvasRenderingContext2D?.prototype?.beginPath;
  const originalMoveTo = window.CanvasRenderingContext2D?.prototype?.moveTo;
  const originalQuadraticCurveTo = window.CanvasRenderingContext2D?.prototype?.quadraticCurveTo;
  const originalStroke = window.CanvasRenderingContext2D?.prototype?.stroke;
  if (originalBeginPath && originalMoveTo && originalQuadraticCurveTo && originalStroke) {
    window.CanvasRenderingContext2D.prototype.beginPath = function(...args) {
      contextPaths.set(this, { start: null, curve: null });
      return originalBeginPath.apply(this, args);
    };
    window.CanvasRenderingContext2D.prototype.moveTo = function(x, y) {
      const path = contextPaths.get(this);
      if (path) { path.start = { x, y }; path.curve = null; }
      return originalMoveTo.call(this, x, y);
    };
    window.CanvasRenderingContext2D.prototype.quadraticCurveTo = function(cx, cy, x, y) {
      const path = contextPaths.get(this);
      if (path?.start) path.curve = { start: path.start, control: { x: cx, y: cy }, end: { x, y } };
      return originalQuadraticCurveTo.call(this, cx, cy, x, y);
    };
    window.CanvasRenderingContext2D.prototype.stroke = function(...args) {
      const path = contextPaths.get(this);
      if (this.canvas?.closest?.('.galaxy-scene') && args.length === 0 && path?.curve) {
        const curve = path.curve;
        const x = 0.25 * curve.start.x + 0.5 * curve.control.x + 0.25 * curve.end.x;
        const y = 0.25 * curve.start.y + 0.5 * curve.control.y + 0.25 * curve.end.y;
        if (x >= 0 && y >= 0 && x <= this.canvas.clientWidth && y <= this.canvas.clientHeight) {
          const rect = this.canvas.getBoundingClientRect();
          const key = `${Math.round(x)}:${Math.round(y)}`;
          if (!lifecycle.canvasLinkCandidates.some(item => item.key === key)) {
            lifecycle.canvasLinkCandidates.push({ key, canvas_x: x, canvas_y: y,
              x: rect.left + x, y: rect.top + y, timestamp_ms: performance.now() - navigationStarted });
            if (lifecycle.canvasLinkCandidates.length > 2048) lifecycle.canvasLinkCandidates.shift();
          }
        }
      }
      return originalStroke.apply(this, args);
    };
  }
  const native = window.requestAnimationFrame.bind(window);
  const nativeCancel = window.cancelAnimationFrame.bind(window);
  const pendingRaf = new Map();
  let currentFrame = null;
  let previousSceneFrame = null;
  function resetFrameSamples(action) {
    lifecycle.canvasFrameSamples = [];
    lifecycle.continuousFrameIntervals = [];
    lifecycle.clearRectDurationSamples = [];
    previousSceneFrame = null;
    window.__stage5Action = action;
  }
  window.requestAnimationFrame = callback => {
    let handle = 0;
    const scheduledInScene = !!document.querySelector('.galaxy-scene canvas');
    if (currentFrame?.scene) currentFrame.scheduledNext = true;
    handle = native(timestamp => {
      const scheduled = pendingRaf.get(handle);
      pendingRaf.delete(handle);
      lifecycle.allRafPending = pendingRaf.size;
      if (scheduled?.scene) lifecycle.sceneRafPending = Math.max(0, lifecycle.sceneRafPending - 1);
      const scene = !!scheduled?.scene && !!document.querySelector('.galaxy-scene canvas');
      const frame = { scene, action: window.__stage5Action || 'idle', scheduledNext: false,
        started_at: performance.now(), drawBefore: lifecycle.canvasDrawCalls };
      const priorFrame = currentFrame;
      currentFrame = frame;
      try { callback(timestamp); } finally { currentFrame = priorFrame; }
      const endedAt = performance.now();
      const drewScene = lifecycle.canvasDrawCalls > frame.drawBefore;
      if (drewScene) {
        const sample = { action: frame.action, callback_duration_ms: endedAt - frame.started_at,
          timestamp_ms: timestamp, canvas_draw_delta: lifecycle.canvasDrawCalls - frame.drawBefore,
          scheduled_next: frame.scheduledNext };
        lifecycle.canvasFrameSamples.push(sample);
        if (previousSceneFrame && previousSceneFrame.scheduled_next
            && previousSceneFrame.action === frame.action) {
          lifecycle.continuousFrameIntervals.push({ action: frame.action,
            interval_ms: timestamp - previousSceneFrame.timestamp_ms, timestamp_ms: timestamp });
        }
        previousSceneFrame = { timestamp_ms: timestamp, scheduled_next: frame.scheduledNext, action: frame.action };
      }
    });
    pendingRaf.set(handle, { scene: scheduledInScene });
    lifecycle.allRafPending = pendingRaf.size;
    if (scheduledInScene) lifecycle.sceneRafPending++;
    return handle;
  };
  window.cancelAnimationFrame = handle => {
    const scheduled = pendingRaf.get(handle);
    pendingRaf.delete(handle);
    lifecycle.allRafPending = pendingRaf.size;
    if (scheduled?.scene) lifecycle.sceneRafPending = Math.max(0, lifecycle.sceneRafPending - 1);
    return nativeCancel(handle);
  };
  const nativeSetTimeout = window.setTimeout.bind(window);
  const nativeClearTimeout = window.clearTimeout.bind(window);
  const nativeSetInterval = window.setInterval.bind(window);
  const nativeClearInterval = window.clearInterval.bind(window);
  const sceneTimeouts = new Map();
  const sceneTimeoutTrace = [];
  function recordSceneTimeoutEvent(event) {
    sceneTimeoutTrace.push({at_ms: performance.now(), ...event});
    if (sceneTimeoutTrace.length > 2000) sceneTimeoutTrace.splice(0, sceneTimeoutTrace.length - 2000);
  }
  const sceneIntervals = new Set();
  window.setTimeout = (callback, delay, ...args) => {
    const inScene = !!document.querySelector('.galaxy-scene canvas');
    let handle = 0;
    let metadata = null;
    const wrapped = typeof callback === 'function' ? (...values) => {
      const pending = sceneTimeouts.get(handle);
      if (pending) {
        sceneTimeouts.delete(handle);
        recordSceneTimeoutEvent({event:'fired', delay_ms:pending.delay_ms, created_route:pending.created_route,
          route:location.hash, created_at_ms:pending.created_at_ms, creation_stack:pending.creation_stack});
      }
      lifecycle.sceneTimeoutsPending = sceneTimeouts.size;
      return callback(...values);
    } : callback;
    handle = nativeSetTimeout(wrapped, delay, ...args);
    if (inScene) {
      metadata = {delay_ms:Number(delay)||0, created_route:location.hash, created_at_ms:performance.now(),
        scene_canvas_present_at_creation:true,
        callback_name:typeof callback==='function'?(callback.name||'anonymous'):typeof callback,
        callback_preview:String(callback).slice(0,400),
        creation_stack:(new Error('scene timeout created')).stack?.split('\n').slice(0,7).join('\n')||null};
      sceneTimeouts.set(handle, metadata);
      recordSceneTimeoutEvent({event:'created', ...metadata});
    }
    lifecycle.sceneTimeoutsPending = sceneTimeouts.size;
    return handle;
  };
  window.clearTimeout = handle => {
    const pending = sceneTimeouts.get(handle);
    if (pending) {
      sceneTimeouts.delete(handle);
      recordSceneTimeoutEvent({event:'cleared', delay_ms:pending.delay_ms, created_route:pending.created_route,
        route:location.hash, created_at_ms:pending.created_at_ms, creation_stack:pending.creation_stack});
    }
    lifecycle.sceneTimeoutsPending = sceneTimeouts.size;
    return nativeClearTimeout(handle);
  };
  window.setInterval = (callback, delay, ...args) => {
    const handle = nativeSetInterval(callback, delay, ...args);
    if (document.querySelector('.galaxy-scene canvas')) sceneIntervals.add(handle);
    lifecycle.sceneIntervalsPending = sceneIntervals.size;
    return handle;
  };
  window.clearInterval = handle => {
    sceneIntervals.delete(handle);
    lifecycle.sceneIntervalsPending = sceneIntervals.size;
    return nativeClearInterval(handle);
  };
  const snapshot = () => ({
    canvases: document.querySelectorAll('canvas').length,
    workersCreated: lifecycle.workersCreated,
    workersLive: lifecycle.workersLive,
    workerMessages: lifecycle.workerMessages,
    workerMessagesPosted: lifecycle.workerMessagesPosted,
    successfulLayoutResponses: lifecycle.successfulLayoutResponses,
    unmatchedLayoutResponses: lifecycle.unmatchedLayoutResponses,
    workerRequests: [...lifecycle.workerRequests],
    workerResponses: [...lifecycle.workerResponses],
    workerUrls: [...lifecycle.workerUrls],
    workerPayloadConceptCounts: [...lifecycle.workerPayloadConceptCounts],
    workerPayloadMaxConcepts: lifecycle.workerPayloadMaxConcepts,
    canvasDrawCalls: lifecycle.canvasDrawCalls,
    canvasDrawCallsByAction: { ...lifecycle.canvasDrawCallsByAction },
    clearRectDurationSamples: [...lifecycle.clearRectDurationSamples],
    canvasFrameSamples: [...lifecycle.canvasFrameSamples],
    continuousFrameIntervals: [...lifecycle.continuousFrameIntervals],
    firstSuccessfulLayoutResponseAt: lifecycle.firstSuccessfulLayoutResponseAt,
    firstCanvasDrawAfterSuccessfulResponseAt: lifecycle.firstCanvasDrawAfterSuccessfulResponseAt,
    navigationTiming: navigationTiming ? { startTime: navigationTiming.startTime, responseStart: navigationTiming.responseStart,
      domInteractive: navigationTiming.domInteractive, domContentLoadedEventEnd: navigationTiming.domContentLoadedEventEnd,
      loadEventEnd: navigationTiming.loadEventEnd } : null,
    canvasNodeCandidates: [...lifecycle.canvasNodeCandidates],
    canvasLinkCandidates: [...lifecycle.canvasLinkCandidates],
    visibilityChangeHistory: lifecycle.visibilityChangeHistory.map(item => ({...item})),
    visibilityChangeHistorySequence: lifecycle.visibilityChangeHistorySequence,
    visibilityChangeHistoryDropped: lifecycle.visibilityChangeHistoryDropped,
    visibilityChangeHistoryComplete: lifecycle.visibilityChangeHistoryComplete,
    listenerCounts: JSON.parse(JSON.stringify(listenerCounts)),
    sceneRafPending: lifecycle.sceneRafPending,
    allRafPending: lifecycle.allRafPending,
    sceneTimeoutsPending: lifecycle.sceneTimeoutsPending,
    pendingSceneTimeouts: [...sceneTimeouts.entries()].map(([handle, metadata]) => ({handle, ...metadata})),
    sceneTimeoutTrace: [...sceneTimeoutTrace],
    sceneIntervalsPending: lifecycle.sceneIntervalsPending
  });
  const frameProbe = () => {
    const lastDraw = lifecycle.clearRectDurationSamples[lifecycle.clearRectDurationSamples.length - 1] || null;
    const lastCandidate = lifecycle.canvasNodeCandidates[lifecycle.canvasNodeCandidates.length - 1] || null;
    const worker = lifecycle.workerRequests[lifecycle.workerRequests.length - 1] || null;
    return {
      canvasDrawCalls: lifecycle.canvasDrawCalls,
      canvasNodeCandidateCount: lifecycle.canvasNodeCandidates.length,
      lastDrawTimestampMs: lastDraw?.timestamp_ms ?? null,
      lastCandidate: lastCandidate ? {key:lastCandidate.key,x:lastCandidate.x,y:lastCandidate.y,radius:lastCandidate.radius} : null,
      workerIdentity: worker?.identity ? {dbUuid:worker.identity.dbUuid,requestId:worker.identity.requestId} : null
    };
  };
  window.__stage5Lifecycle = { snapshot, frameProbe, resetFrameSamples, scope: 'page observer: Worker request/response identity and exact position-id matching; actual Canvas 2D clearRect, node-arc and relation-curve hit candidates, RAF callback CPU duration, continuous request chains, scene-scoped rAF/timers and persistent/once listeners on window/document/scene root/canvas; it does not observe compositor presentation, GPU execution, worker apply internals, or non-scene app resources' };
})();
"""


def _reduce_app_timer_context_events(events: list[dict[str, Any]], *,
                                    current_main_frame_id: str, current_main_frame_loader_id: str,
                                    port: int) -> dict[str, Any]:
    """Bind loaded App scripts to explicit Runtime context creation/destruction evidence."""
    active_by_id: dict[int, dict[str, Any]] = {}
    context_history: dict[str, dict[str, Any]] = {}
    script_candidates: list[dict[str, Any]] = []
    identity_events: list[dict[str, Any]] = []
    main_frame_navigations: list[dict[str, Any]] = []
    generations: dict[int, int] = {}
    clear_generation = 0

    def context_id(value: Any) -> int | None:
        if isinstance(value, bool):
            return None
        if isinstance(value, int):
            return value
        if isinstance(value, str) and value.isdecimal():
            return int(value)
        return None

    def is_owned_app_asset(url: str) -> bool:
        parsed = urllib.parse.urlsplit(url)
        return (parsed.scheme == "http" and parsed.netloc == f"127.0.0.1:{port}"
                and parsed.path.startswith("/static/app/assets/") and parsed.path.endswith(".js"))

    for event_index, event in enumerate(events):
        method = event.get("method")
        params = event.get("params", {})
        if method == "Page.frameNavigated":
            frame = params.get("frame", {})
            navigation = {"event_index": event_index, "frame_id": frame.get("id"),
                          "parent_id": frame.get("parentId"), "loader_id": frame.get("loaderId"),
                          "url": frame.get("url")}
            main_frame_navigations.append(navigation)
            identity_events.append({"event_index": event_index, "method": method,
                                    "frame_id": navigation["frame_id"],
                                    "parent_id": navigation["parent_id"],
                                    "loader_id": navigation["loader_id"],
                                    "url": navigation["url"]})
        elif method == "Runtime.executionContextsCleared":
            clear_generation += 1
            for record in context_history.values():
                if record["lifecycle_status"] in {"active", "superseded-without-destroy-evidence"}:
                    record["lifecycle_status"] = "cleared"
                    record["ended_event_index"] = event_index
                    record["ended_by"] = method
            active_by_id.clear()
            identity_events.append({"event_index": event_index, "method": method,
                                    "clear_generation": clear_generation})
        elif method == "Runtime.executionContextCreated":
            context = params.get("context", {})
            numeric_id = context_id(context.get("id"))
            if numeric_id is None:
                identity_events.append({"event_index": event_index, "method": method,
                                        "status": "unknown-missing-numeric-context-id"})
                continue
            previous = active_by_id.get(numeric_id)
            if previous is not None:
                previous["lifecycle_status"] = "superseded-without-destroy-evidence"
                previous["ended_event_index"] = event_index
                previous["ended_by"] = "Runtime.executionContextCreated-reused-id"
            generation = generations.get(numeric_id, 0) + 1
            generations[numeric_id] = generation
            unique_id = context.get("uniqueId")
            unique_id = unique_id if isinstance(unique_id, str) and unique_id else None
            identity_token = (f"context:{numeric_id}:unique:{unique_id}:clear:{clear_generation}:event:{event_index}"
                              if unique_id else
                              f"context:{numeric_id}:generation:{generation}:clear:{clear_generation}:event:{event_index}")
            aux = context.get("auxData", {})
            frame_id = aux.get("frameId") if isinstance(aux.get("frameId"), str) else None
            is_default = aux.get("isDefault") if isinstance(aux.get("isDefault"), bool) else None
            preceding_frame_navigation = next((navigation for navigation in reversed(main_frame_navigations)
                                               if navigation.get("frame_id") == frame_id
                                               and isinstance(navigation.get("event_index"), int)
                                               and navigation["event_index"] < event_index), None)
            record = {
                "identity_token": identity_token,
                "execution_context_id": numeric_id,
                "unique_id": unique_id,
                "generation": generation,
                "clear_generation": clear_generation,
                "created_event_index": event_index,
                "frame_id": frame_id,
                "is_default": is_default,
                "frame_loader_id_at_creation": preceding_frame_navigation.get("loader_id")
                if preceding_frame_navigation else None,
                "frame_navigation_event_index_at_creation": preceding_frame_navigation.get("event_index")
                if preceding_frame_navigation else None,
                "origin": context.get("origin") if isinstance(context.get("origin"), str) else None,
                "context_type": aux.get("type") if isinstance(aux.get("type"), str) else None,
                "lifecycle_status": "active",
                "ended_event_index": None,
                "ended_by": None,
            }
            context_history[identity_token] = record
            active_by_id[numeric_id] = record
            identity_events.append({"event_index": event_index, "method": method,
                                    "execution_context_id": numeric_id, "unique_id": unique_id,
                                    "identity_token": identity_token, "frame_id": frame_id,
                                    "is_default": is_default, "frame_loader_id": record["frame_loader_id_at_creation"],
                                    "frame_navigation_event_index": record["frame_navigation_event_index_at_creation"],
                                    "clear_generation": clear_generation})
        elif method == "Runtime.executionContextDestroyed":
            numeric_id = context_id(params.get("executionContextId"))
            event_unique_id = params.get("executionContextUniqueId")
            record = active_by_id.get(numeric_id) if numeric_id is not None else None
            if (record is not None and isinstance(event_unique_id, str) and event_unique_id
                    and record.get("unique_id") != event_unique_id):
                record = next((candidate for candidate in context_history.values()
                               if candidate.get("execution_context_id") == numeric_id
                               and candidate.get("unique_id") == event_unique_id
                               and candidate.get("lifecycle_status") == "superseded-without-destroy-evidence"),
                              None)
            elif record is not None and numeric_id is not None:
                active_by_id.pop(numeric_id, None)
            if record is not None:
                record["lifecycle_status"] = "destroyed"
                record["ended_event_index"] = event_index
                record["ended_by"] = method
                if (numeric_id is not None and active_by_id.get(numeric_id) is record):
                    active_by_id.pop(numeric_id, None)
            identity_events.append({"event_index": event_index, "method": method,
                                    "execution_context_id": numeric_id,
                                    "execution_context_unique_id": params.get("executionContextUniqueId"),
                                    "matched_identity_token": record.get("identity_token") if record else None,
                                    "matched": record is not None})
        elif method == "Debugger.scriptParsed":
            url = str(params.get("url", ""))
            if not is_owned_app_asset(url):
                continue
            numeric_id = context_id(params.get("executionContextId"))
            context = active_by_id.get(numeric_id) if numeric_id is not None else None
            script = {
                "event_index": event_index,
                "script_id": str(params.get("scriptId", "")),
                "url": url,
                "path": urllib.parse.urlsplit(url).path,
                "execution_context_id": numeric_id,
                "context_identity_token": context.get("identity_token") if context else None,
                "context_lifecycle_status_at_parse": context.get("lifecycle_status") if context else None,
                "context_frame_id_at_parse": context.get("frame_id") if context else None,
                "context_is_default_at_parse": context.get("is_default") if context else None,
                "context_loader_id_at_parse": context.get("frame_loader_id_at_creation") if context else None,
                "context_navigation_event_index_at_parse": context.get("frame_navigation_event_index_at_creation")
                if context else None,
                "debugger_hash": params.get("hash"),
            }
            script_candidates.append(script)
            identity_events.append({"event_index": event_index, "method": method,
                                    "script_id": script["script_id"],
                                    "execution_context_id": numeric_id,
                                    "context_identity_token": script["context_identity_token"],
                                    "context_loader_id": script["context_loader_id_at_parse"],
                                    "context_navigation_event_index": script["context_navigation_event_index_at_parse"],
                                    "url": script["path"], "debugger_hash": script["debugger_hash"]})

    active_contexts = list(active_by_id.values())
    current_main_frame_navigation = next((navigation for navigation in reversed(main_frame_navigations)
                                          if navigation.get("frame_id") == current_main_frame_id
                                          and navigation.get("parent_id") is None), None)
    main_frame_loader_matches = bool(
        current_main_frame_navigation
        and isinstance(current_main_frame_navigation.get("loader_id"), str)
        and current_main_frame_navigation.get("loader_id") == current_main_frame_loader_id)
    active_main_frame_contexts = [record for record in active_contexts
                                  if record.get("frame_id") == current_main_frame_id]
    active_default_contexts = [record for record in active_main_frame_contexts
                               if record.get("is_default") is True]
    unknown_default_contexts = [record for record in active_main_frame_contexts
                                if record.get("is_default") is None]
    current_navigation_index = (current_main_frame_navigation.get("event_index")
                                if current_main_frame_navigation else None)
    unknown_loader_contexts = [record for record in active_default_contexts
                               if not main_frame_loader_matches
                               or record.get("frame_loader_id_at_creation") != current_main_frame_loader_id
                               or record.get("frame_navigation_event_index_at_creation") != current_navigation_index]
    unknown_active_contexts = [record for record in active_contexts
                               if record.get("frame_id") is None or record.get("is_default") is None
                               or (record.get("frame_id") == current_main_frame_id
                                   and record.get("is_default") is True
                                   and record in unknown_loader_contexts)]
    return {
        "active_contexts": active_contexts,
        "context_history": context_history,
        "script_candidates": script_candidates,
        "identity_events": identity_events,
        "main_frame_navigations": main_frame_navigations,
        "current_main_frame_navigation": current_main_frame_navigation,
        "main_frame_loader_matches_current": main_frame_loader_matches,
        "active_main_frame_context_count": len(active_main_frame_contexts),
        "active_default_context_count": len(active_default_contexts),
        "unknown_default_context_count": len(unknown_default_contexts),
        "unknown_loader_context_count": len(unknown_loader_contexts),
        "unknown_active_context_count": len(unknown_active_contexts),
        "current_context_identity": active_default_contexts[0] if len(active_default_contexts) == 1
        and not unknown_default_contexts and not unknown_loader_contexts and main_frame_loader_matches else None,
    }


def _same_app_context_identity(left: dict[str, Any] | None,
                               right: dict[str, Any] | None) -> bool:
    if not isinstance(left, dict) or not isinstance(right, dict):
        return False
    fields = ("frame_id", "loader_id", "context_identity_token")
    return all(left.get(field) is not None and left.get(field) == right.get(field) for field in fields)


def _same_app_timer_candidate_identity(left: dict[str, Any] | None,
                                       right: dict[str, Any] | None) -> bool:
    if not isinstance(left, dict) or not isinstance(right, dict):
        return False
    fields = ("script_id", "url", "debugger_hash", "execution_context_id",
              "context_identity_token", "context_loader_id_at_parse",
              "context_navigation_event_index_at_parse")
    return (all(left.get(field) is not None and left.get(field) == right.get(field) for field in fields)
            and bool(str(left.get("script_id", "")).strip())
            and bool(str(left.get("url", "")).strip())
            and bool(str(left.get("debugger_hash", "")).strip()))


class AcceptanceRun:
    def __init__(self, paths: OwnedPaths, port: int, db_path: Path, dataset: dict[str, Any],
                 static_base: Path, http: LocalHttp, cdp: CDPClient, browser_cdp: CDPClient,
                 *, functional_only: bool = False):
        self.paths = paths
        self.port = port
        self.db_path = db_path
        self.dataset = dataset
        self.static_base = static_base
        self.http = http
        self.cdp = cdp
        self.browser_cdp = browser_cdp
        self.functional_only = functional_only
        self.functional_api: dict[str, Any] = {}
        self.api_perf: dict[str, Any] = {}
        self.browser_functional: dict[str, Any] = {}
        self.visual_matrix: dict[str, Any] = {}
        self.lifecycle: dict[str, Any] = {}
        self.frame_perf: dict[str, Any] = {}
        self.conflict_cases: dict[str, Any] = {}
        self.consumer_functional: dict[str, Any] = {}
        self.domain_refresh: dict[str, Any] = {}
        self.extra_http_observations: list[dict[str, Any]] = []
        self.browser_instrumentation: dict[str, Any] = {"edge_initial_url": "about:blank"}
        self.browser_phase_markers: list[dict[str, Any]] = []
        self.started_monotonic = time.perf_counter()
        self._app_timer_mapping: dict[str, Any] | None = None

    def record_browser_phase(self, name: str, *, network_before: set[str] | None = None,
                             details: dict[str, Any] | None = None) -> None:
        requests = []
        if network_before is not None:
            for request_id, entry in self.cdp.network.items():
                if request_id in network_before:
                    continue
                parsed = urllib.parse.urlsplit(str(entry.get("url", "")))
                observed = entry.get("observed_monotonic")
                requests.append({
                    "request_id": request_id,
                    "method": entry.get("method"),
                    "path": parsed.path,
                    "status": entry.get("status"),
                    "loading_failed": entry.get("loadingFailed"),
                    "observed_elapsed_from_phase_ms": round((float(observed) - self.started_monotonic) * 1000, 3)
                    if isinstance(observed, (int, float)) else None,
                })
        self.browser_phase_markers.append({
            "phase": name,
            "elapsed_from_dataset_start_ms": round((time.perf_counter() - self.started_monotonic) * 1000, 3),
            "cdp_event_index": len(self.cdp.events),
            "new_network_requests": requests,
            "details": details or {},
        })

    def _current_app_timer_context_snapshot(self) -> dict[str, Any]:
        try:
            frame_tree = self.cdp.command("Page.getFrameTree", timeout=10)
            frame = frame_tree.get("frameTree", {}).get("frame", {})
            frame_id = frame.get("id")
            if not isinstance(frame_id, str) or not frame_id:
                raise AcceptanceError("Page.getFrameTree did not return a main-frame id")
            loader_id = frame.get("loaderId")
            if not isinstance(loader_id, str) or not loader_id:
                raise AcceptanceError("Page.getFrameTree did not return a main-frame loader id")
            frame_url = str(frame.get("url", ""))
            parsed_frame_url = urllib.parse.urlsplit(frame_url)
            if parsed_frame_url.netloc != f"127.0.0.1:{self.port}":
                raise AcceptanceError(f"current top frame is outside the owned app origin: {frame_url!r}")
            reduced = _reduce_app_timer_context_events(
                list(self.cdp.events), current_main_frame_id=frame_id,
                current_main_frame_loader_id=loader_id, port=self.port,
            )
            current_context = reduced.get("current_context_identity")
            identity = None
            if current_context is not None:
                identity = {
                    "frame_id": frame_id,
                    "loader_id": loader_id,
                    "context_identity_token": current_context.get("identity_token"),
                    "execution_context_id": current_context.get("execution_context_id"),
                    "unique_id": current_context.get("unique_id"),
                    "generation": current_context.get("generation"),
                    "clear_generation": current_context.get("clear_generation"),
                    "created_event_index": current_context.get("created_event_index"),
                    "frame_navigation_event_index": current_context.get("frame_navigation_event_index_at_creation"),
                    "is_default": current_context.get("is_default"),
                }
            context_history = reduced["context_history"]
            classifications: list[dict[str, Any]] = []
            for candidate in reduced["script_candidates"]:
                context = context_history.get(candidate.get("context_identity_token"))
                if context is None:
                    classification = "unknown-no-created-context-identity"
                elif context.get("lifecycle_status") in {"destroyed", "cleared"}:
                    classification = "excluded-explicitly-destroyed-or-cleared"
                elif context.get("lifecycle_status") != "active":
                    classification = "unknown-no-explicit-destroy-or-clear"
                elif context.get("frame_id") is None:
                    classification = "unknown-context-frame-id"
                elif context.get("is_default") is None:
                    classification = "unknown-context-default-world"
                elif context.get("frame_id") != frame_id:
                    classification = "excluded-known-non-main-frame"
                elif context.get("is_default") is False:
                    classification = "excluded-known-non-default-world"
                elif (context.get("frame_loader_id_at_creation") != loader_id
                      or context.get("frame_navigation_event_index_at_creation")
                      != (reduced.get("current_main_frame_navigation") or {}).get("event_index")):
                    classification = "unknown-context-loader-not-bound-to-current-frame"
                elif candidate.get("event_index", -1) <= context.get("frame_navigation_event_index_at_creation", -1):
                    classification = "unknown-script-not-bound-after-current-frame-navigation"
                elif identity is not None and context.get("identity_token") == identity["context_identity_token"]:
                    classification = "current-live-default-main-frame"
                else:
                    classification = "unknown-active-main-frame-context-not-current"
                classifications.append({**candidate, "classification": classification,
                                        "context_lifecycle_status": context.get("lifecycle_status") if context else None,
                                        "context_frame_id": context.get("frame_id") if context else None,
                                        "context_is_default": context.get("is_default") if context else None,
                                        "context_loader_id": context.get("frame_loader_id_at_creation") if context else None,
                                        "context_navigation_event_index": context.get("frame_navigation_event_index_at_creation")
                                        if context else None,
                                        "context_ended_event_index": context.get("ended_event_index") if context else None,
                                        "context_ended_by": context.get("ended_by") if context else None})
            unknown_candidates = [item for item in classifications
                                  if item["classification"].startswith("unknown-")]
            current_candidates = [item for item in classifications
                                  if item["classification"] == "current-live-default-main-frame"]
            gate_passed = (reduced["active_default_context_count"] == 1
                           and reduced["main_frame_loader_matches_current"]
                           and reduced["unknown_default_context_count"] == 0
                           and reduced["unknown_loader_context_count"] == 0
                           and reduced["unknown_active_context_count"] == 0
                           and identity is not None and not unknown_candidates)
            return {
                "status": "identified" if gate_passed else "unknown-fail-closed",
                "reason": None if gate_passed else (
                    f"live default main-frame context count={reduced['active_default_context_count']}; "
                    f"Page.frameNavigated loader matches current={reduced['main_frame_loader_matches_current']}; "
                    f"unknown defaults={reduced['unknown_default_context_count']}; "
                    f"unknown context loaders={reduced['unknown_loader_context_count']}; "
                    f"unknown active contexts={reduced['unknown_active_context_count']}; "
                    f"unresolved App scripts={len(unknown_candidates)}"),
                "main_frame": {"frame_id": frame_id, "loader_id": loader_id,
                               "url": frame_url},
                "context_identity": identity,
                "active_main_frame_context_count": reduced["active_main_frame_context_count"],
                "active_default_context_count": reduced["active_default_context_count"],
                "unknown_default_context_count": reduced["unknown_default_context_count"],
                "unknown_loader_context_count": reduced["unknown_loader_context_count"],
                "unknown_active_context_count": reduced["unknown_active_context_count"],
                "main_frame_loader_matches_current": reduced["main_frame_loader_matches_current"],
                "current_main_frame_navigation": reduced["current_main_frame_navigation"],
                "context_identity_events": reduced["identity_events"],
                "main_frame_navigations": reduced["main_frame_navigations"],
                "candidate_count": len(classifications),
                "current_candidate_count": len(current_candidates),
                "unknown_candidate_count": len(unknown_candidates),
                "script_candidates": classifications,
            }
        except Exception as exc:
            return {"status": "unknown-fail-closed",
                    "reason": f"{type(exc).__name__}: {exc}",
                    "context_identity": None, "context_identity_events": [],
                    "main_frame_navigations": [], "script_candidates": []}

    def _load_app_timer_mapping(self) -> dict[str, Any]:
        context_before = self._current_app_timer_context_snapshot()
        if self._app_timer_mapping is not None:
            live_candidates = [item for item in context_before.get("script_candidates", [])
                               if item.get("classification") == "current-live-default-main-frame"]
            cached_candidate = self._app_timer_mapping.get("candidate", {})
            current_candidate = live_candidates[0] if len(live_candidates) == 1 else {}
            if (context_before.get("status") == "identified"
                    and len(live_candidates) == 1
                    and _same_app_context_identity(self._app_timer_mapping.get("context_identity"),
                                                   context_before.get("context_identity"))
                    and _same_app_timer_candidate_identity(cached_candidate, current_candidate)):
                return self._app_timer_mapping
            self._app_timer_mapping = None

        source_texts: dict[str, str] = {}
        source_hashes: dict[str, str] = {}
        for relative, expected in APP_TIMER_SOURCE_PINS.items():
            path = REPO_ROOT / relative
            raw = path.read_bytes()
            actual = hashlib.sha256(raw).hexdigest().upper()
            source_hashes[relative] = actual
            if actual != expected:
                raise AcceptanceError(f"App timer source pin mismatch: {relative} expected={expected} actual={actual}")
            source_texts[relative] = raw.decode("utf-8", errors="strict")

        def fail_closed(reason: str, candidates: list[dict[str, Any]] | None = None,
                        *, context_after: dict[str, Any] | None = None) -> None:
            proof = {
                "status": "unknown-fail-closed", "reason": reason,
                "source_hashes": source_hashes,
                "context_identity_before": context_before.get("context_identity"),
                "context_identity_after": context_after.get("context_identity") if context_after else None,
                "context_gate_before": context_before,
                "context_gate_after": context_after,
                "candidate_count": len(candidates or []),
                "candidates": candidates or [],
            }
            self.browser_instrumentation["app_timer_mapping_proof"] = proof
            raise AcceptanceError(reason)

        if context_before.get("status") != "identified":
            fail_closed(str(context_before.get("reason") or "current top-frame execution context is unknown"),
                        context_before.get("script_candidates", []))

        if not context_before.get("script_candidates"):
            fail_closed("no owned app asset Debugger.scriptParsed events with context identity", [])

        explicit_stale = [item for item in context_before["script_candidates"]
                          if item["classification"] == "excluded-explicitly-destroyed-or-cleared"]
        known_other_world = [item for item in context_before["script_candidates"]
                             if item["classification"] in {
                                 "excluded-known-non-main-frame", "excluded-known-non-default-world"}]
        unresolved = [item for item in context_before["script_candidates"]
                      if item["classification"].startswith("unknown-")]
        if unresolved:
            fail_closed("owned App script candidate lacks a live or explicitly stale context identity",
                        context_before["script_candidates"])
        current_candidates = [item for item in context_before["script_candidates"]
                              if item["classification"] == "current-live-default-main-frame"]
        if len(current_candidates) != 1:
            fail_closed(f"unique live default main-frame App script count={len(current_candidates)}",
                        context_before["script_candidates"])

        static_root = (self.static_base / "static" / "app" / "assets").resolve(strict=True)
        node_exe = shutil.which("node")
        if not node_exe:
            fail_closed("Node.js is unavailable for TypeScript AST proof", current_candidates)

        candidate = current_candidates[0]
        script_id = candidate.get("script_id")
        url = str(candidate.get("url", ""))
        asset_name = Path(urllib.parse.unquote(str(candidate.get("path", "")))).name
        served_path = (static_root / asset_name).resolve(strict=True)
        if not served_path.is_relative_to(static_root) or not served_path.is_file():
            fail_closed("loaded bundle path is outside the managed served asset directory", current_candidates)
        try:
            response = self.cdp.command("Debugger.getScriptSource", {"scriptId": script_id}, timeout=20)
            loaded_text = response.get("scriptSource")
            if not isinstance(loaded_text, str):
                raise AcceptanceError("Debugger.getScriptSource did not return scriptSource text")
            loaded_bytes = loaded_text.encode("utf-8", errors="strict")
            served_bytes = served_path.read_bytes()
            loaded_hash = hashlib.sha256(loaded_bytes).hexdigest().upper()
            served_hash = hashlib.sha256(served_bytes).hexdigest().upper()
            if loaded_hash != served_hash or loaded_bytes != served_bytes:
                raise AcceptanceError(f"loaded source bytes differ from managed served file ({loaded_hash} != {served_hash})")
            node_input = {
                "root": str(REPO_ROOT), "appText": source_texts["frontend/src/study-ui/app/App.tsx"],
                "timeoutText": source_texts["frontend/src/study-ui/app/latestTimeout.ts"],
                "bundleText": loaded_text,
            }
            proc = subprocess.run([node_exe, "-e", TIMER_MAPPING_AST_SCRIPT], input=json.dumps(node_input),
                                  capture_output=True, text=True, encoding="utf-8", errors="strict",
                                  timeout=30, cwd=REPO_ROOT,
                                  env=minimal_child_env(runtime_root=self.paths.runtime), check=False)
            try:
                ast_proof = json.loads(proc.stdout)
            except json.JSONDecodeError as exc:
                raise AcceptanceError(f"TypeScript AST mapper emitted invalid JSON: {proc.stderr[-1000:]}") from exc
            if proc.returncode != 0 or ast_proof.get("status") != "verified-static-source-bundle-map":
                raise AcceptanceError(f"TypeScript AST mapper did not prove a unique map: {ast_proof}")
        except Exception as exc:
            failed_candidate = {**candidate, "status": "unknown-fail-closed",
                                "reason": f"{type(exc).__name__}: {exc}"}
            fail_closed("active top-frame App bundle source or AST proof failed",
                        [*explicit_stale, *known_other_world, failed_candidate])

        context_after = self._current_app_timer_context_snapshot()
        current_candidates_after = [item for item in context_after.get("script_candidates", [])
                                    if item.get("classification") == "current-live-default-main-frame"]
        if (context_after.get("status") != "identified"
                or not _same_app_context_identity(context_before.get("context_identity"),
                                                  context_after.get("context_identity"))
                or len(current_candidates_after) != 1
                or not _same_app_timer_candidate_identity(candidate, current_candidates_after[0])):
            fail_closed("top-frame App execution context or unique loaded-script identity changed while mapping the source",
                        context_after.get("script_candidates", []), context_after=context_after)

        record = {
            **candidate,
            "status": "verified-static-source-bundle-map",
            "served_asset_relative_path": f"static/app/assets/{asset_name}",
            "loaded_bundle_sha256": loaded_hash,
            "loaded_bundle_bytes": len(loaded_bytes),
            "served_file_sha256": served_hash,
            "served_file_bytes": len(served_bytes),
            "source_hashes": source_hashes,
            "ast_proof": ast_proof,
        }
        proof = {
            "status": "verified-static-source-bundle-map",
            "source_hashes": source_hashes,
            "typescript_version": ast_proof["typescriptVersion"],
            "bundle_url": url,
            "loaded_bundle_sha256": loaded_hash,
            "served_file_sha256": served_hash,
            "served_file_bytes": len(served_bytes),
            "served_asset_relative_path": f"static/app/assets/{asset_name}",
            "ast_proof": ast_proof,
            "context_identity": context_before["context_identity"],
            "main_frame": context_before["main_frame"],
            "context_identity_events": context_before["context_identity_events"],
            "main_frame_navigations": context_before["main_frame_navigations"],
            "candidate_count": len(context_before["script_candidates"]),
            "current_candidate_count": 1,
            "excluded_explicitly_stale_candidates": explicit_stale,
            "excluded_known_non_main_frame_or_non_default_candidates": known_other_world,
            "candidate_statuses": [{key: item.get(key) for key in (
                "url", "script_id", "event_index", "execution_context_id",
                "debugger_hash", "context_identity_token", "context_loader_id_at_parse",
                "context_navigation_event_index_at_parse", "classification", "context_lifecycle_status",
            )} for item in context_before["script_candidates"]],
            "candidate": record,
        }
        self.browser_instrumentation["app_timer_mapping_proof"] = proof
        self._app_timer_mapping = proof
        return proof

    def classify_pending_scene_timeouts(self, snapshot: dict[str, Any]) -> dict[str, Any]:
        mapping = self._load_app_timer_mapping()
        raw_count = int(snapshot.get("sceneTimeoutsPending", -1))
        pending = snapshot.get("pendingSceneTimeouts")
        if not isinstance(pending, list) or raw_count != len(pending):
            raise AcceptanceError(f"raw timeout count/list mismatch: count={raw_count} entries={pending!r}")
        compiled = mapping["ast_proof"]["compiled"]

        def within(line: int, column: int, range_value: dict[str, Any]) -> bool:
            start, end = range_value["start"], range_value["end"]
            return (line, column) >= (int(start["line"]), int(start["column"])) and (
                line, column) < (int(end["line"]), int(end["column"]))

        def stack_frames(stack: Any) -> list[dict[str, Any]]:
            frames = []
            for line in str(stack or "").splitlines():
                left, right = line.rfind("("), line.rfind(")")
                location = line[left + 1:right] if left >= 0 and right > left else line.strip().removeprefix("at ")
                parts = location.rsplit(":", 2)
                if len(parts) != 3:
                    continue
                try:
                    frame_line, frame_column = int(parts[1]), int(parts[2])
                except ValueError:
                    continue
                frames.append({"function": line.strip(), "url": parts[0], "line": frame_line, "column": frame_column})
            return frames

        items = []
        for item in pending:
            frames = stack_frames(item.get("creation_stack"))
            bundle_frames = [frame for frame in frames if frame["url"] == mapping["bundle_url"]]
            method_frames = [frame for frame in bundle_frames
                             if within(frame["line"], frame["column"], compiled["windowSetTimeoutCall"])]
            app_frames = [frame for frame in bundle_frames
                          if within(frame["line"], frame["column"], compiled["appScheduleCall"])]
            if len(method_frames) == 1 and len(app_frames) == 1:
                category = "app_shell"
            else:
                category = "unknown"
            items.append({"handle": item.get("handle"), "category": category,
                          "delay_ms": item.get("delay_ms"), "created_route": item.get("created_route"),
                          "matching_latest_timeout_frame": method_frames[0] if len(method_frames) == 1 else None,
                          "matching_app_schedule_frame": app_frames[0] if len(app_frames) == 1 else None,
                          "stack_frame_count": len(frames)})
        unknown_count = sum(item["category"] == "unknown" for item in items)
        return {"raw_dom_coincident_pending_count": raw_count,
                "app_shell_pending_count": sum(item["category"] == "app_shell" for item in items),
                "recognized_scene_owned_pending_count": 0,
                "scene_timer_source_mapping": "not mapped; every non-App timer is unknown and must be zero",
                "unknown_pending_count": unknown_count, "gate_pass": unknown_count == 0,
                "mapping_bundle_url": mapping["bundle_url"],
                "mapping_bundle_sha256": mapping["loaded_bundle_sha256"],
                "mapping_proof_sha256": hashlib.sha256(json.dumps(mapping["ast_proof"], sort_keys=True,
                                                                     separators=(",", ":")).encode("utf-8")).hexdigest().upper(),
                "items": items}


def _select_port() -> int:
    # Reserve a loopback ephemeral port and close it immediately. The fresh app
    # worker then binds that exact port; no existing service is contacted.
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])


def _parse_pins(raw: list[str]) -> dict[str, str]:
    pins: dict[str, str] = {}
    for value in raw:
        if "=" not in value:
            raise AcceptanceError(f"invalid --pin value (expected repo/path=SHA256): {value}")
        rel, digest = value.split("=", 1)
        rel = Path(rel).as_posix()
        if rel.startswith("../") or Path(rel).is_absolute() or len(digest) != 64:
            raise AcceptanceError(f"invalid source pin: {value}")
        pins[rel] = digest.upper()
    return pins


def _verify_expected_pins(pins: dict[str, str], bindings: dict[str, dict[str, Any]]) -> None:
    if not pins:
        raise AcceptanceError("at least one frozen source --pin is required")
    mismatches = {path: {"expected": expected, "actual": bindings.get(path, {}).get("sha256")}
                  for path, expected in pins.items() if bindings.get(path, {}).get("sha256") != expected}
    if mismatches:
        raise AcceptanceError(f"frozen source pin mismatch: {json.dumps(mismatches, sort_keys=True)}")


def _test_summary(result: unittest.result.TestResult) -> dict[str, Any]:
    return {
        "tests_run": result.testsRun,
        "failures": [{"test": str(test), "traceback": detail} for test, detail in result.failures],
        "errors": [{"test": str(test), "traceback": detail} for test, detail in result.errors],
        "skipped": [{"test": str(test), "reason": reason} for test, reason in result.skipped],
        "successful": result.wasSuccessful(),
    }


def _run_dataset(paths: OwnedPaths, static_base: Path, size: int, result: dict[str, Any],
                 *, functional_only: bool = False, functional_camera_only: bool = False) -> dict[str, Any]:
    database = paths.runtime / "databases" / f"stage5-{size}.sqlite"
    database.parent.mkdir(parents=True, exist_ok=True)
    seed_cmd = [sys.executable, "-I", str(Path(__file__).resolve()), "--seed-worker",
                "--root", str(paths.root), "--database", str(database), "--size", str(size)]
    seed = run_process(seed_cmd, cwd=REPO_ROOT, env=minimal_child_env(database_path=database, runtime_root=paths.runtime),
                       stdout_path=paths.raw / f"seed-{size}.stdout.bin", stderr_path=paths.raw / f"seed-{size}.stderr.bin",
                       timeout=MAX_PROCESS_SECONDS)
    result.setdefault("seed_runs", []).append(seed)
    if seed.get("exit_code") != 0 or seed.get("timed_out"):
        raise AcceptanceError(f"synthetic DB seed failed for size {size}")
    # The worker reports exact row counts as its final stdout JSON record.
    seed_lines = (paths.raw / f"seed-{size}.stdout.bin").read_text(encoding="utf-8", errors="replace").splitlines()
    dataset = json.loads(seed_lines[-1])["seed"]
    port = _select_port()
    server, server_run = _start_server(paths, database, static_base, port, paths.raw)
    http = LocalHttp("127.0.0.1", port, paths.raw)
    memory_sampler: OwnedProcessMemorySampler | None = None
    memory_record: dict[str, Any] | None = None
    edge_cleanup_record: dict[str, Any] | None = None
    server_cleanup_error: str | None = None
    try:
        _await_server(http, server)
        edge, profile, edge_run = _start_edge(paths, port, paths.raw)
        memory_sampler = OwnedProcessMemorySampler([
            ("uvicorn", server.pid), ("edge", edge.pid),
        ])
        memory_sampler.start()
        try:
            debug_port, ws_url, browser_ws_url = _discover_cdp(profile, edge)
            cdp = CDPClient(ws_url, f"http://127.0.0.1:{debug_port}", paths.raw)
            browser_cdp = CDPClient(browser_ws_url, f"http://127.0.0.1:{debug_port}", paths.raw)
            try:
                browser_version = browser_cdp.command("Browser.getVersion", timeout=10)
                try:
                    gpu_info = browser_cdp.command("SystemInfo.getInfo", timeout=10)
                except Exception as exc:
                    gpu_info = {"available": False, "reason": f"{type(exc).__name__}: {exc}"}
                ctx = AcceptanceRun(paths, port, database, dataset, static_base, http, cdp, browser_cdp,
                                    functional_only=functional_only)
                suite = unittest.TestSuite()
                if functional_only:
                    methods = (["test_targeted_canvas_camera_drag_and_overview_reset"]
                               if functional_camera_only else [
                                   "test_targeted_accessible_list_pages_and_canvas_hits",
                                   "test_targeted_canvas_camera_drag_and_overview_reset",
                               ])
                else:
                    methods = [
                        "test_http_snapshot_pagination_alias_focus_path_and_exact_evidence",
                        "test_hot_api_latency_response_bytes_and_bounds",
                        "test_snapshot_conflict_cases_are_http_409",
                        "test_production_bundle_galaxy_behavior_and_accessibility_matrix",
                        "test_palette_and_report_use_paged_snapshot_consumers",
                        "test_galaxy_viewport_theme_reduced_motion",
                        "test_10_mount_unmount_hidden_and_resume_resource_baseline",
                    ]
                    if size in {500, 800, 2_000}:
                        methods.append("test_frame_time_smoke_for_current_dataset")
                    if size == 500:
                        methods.append("test_review_consumer_reads_real_snapshot_neighborhood_after_rating")
                        methods.append("test_explicit_domain_refresh_uses_real_queue_and_preserves_protected_rows")
                for method in methods:
                    case = Stage5HttpAndBrowserContracts(method)
                    case.ctx = ctx
                    suite.addTest(case)
                test_log = paths.raw / f"unittest-{size}.stdout.txt"
                with test_log.open("w", encoding="utf-8", newline="\n") as log:
                    test_result = unittest.TextTestRunner(stream=log, verbosity=2).run(suite)
                outcome = _test_summary(test_result)
                diagnostic_events = cdp.diagnostic_events(
                    int(ctx.browser_instrumentation.get("cdp_event_start_index", 0)))
                diagnostic_counts: dict[str, int] = {}
                for event in diagnostic_events:
                    method = str(event.get("method", "unknown"))
                    diagnostic_counts[method] = diagnostic_counts.get(method, 0) + 1
                diagnostic_path = paths.raw / f"browser-cdp-diagnostics-{size}.json"
                try:
                    final_page_snapshot = cdp.evaluate("window.__stage5Lifecycle?.snapshot?.() || null")
                except Exception as exc:
                    final_page_snapshot = {"error": f"{type(exc).__name__}: {exc}"}
                atomic_json(diagnostic_path, {
                    "schema": "galaxy-stage5-browser-cdp-diagnostics/v1",
                    "run_id": paths.root.name,
                    "dataset_size": size,
                    "recorded_at_utc": utc_now(),
                    "page_instrumentation": ctx.browser_instrumentation,
                    "phase_markers": ctx.browser_phase_markers,
                    "pointer_interactions": cdp.pointer_interactions,
                    "input_interactions": cdp.input_interactions,
                    "input_command_batches": cdp.input_command_batches,
                    "final_page_lifecycle_snapshot": final_page_snapshot,
                    "cdp_event_count_total": len(cdp.events),
                    "cdp_events_from_instrumentation_setup": diagnostic_events,
                })
                diagnostics_reference = {
                    "path": str(diagnostic_path),
                    "sha256": sha256_file(diagnostic_path),
                    "bytes": diagnostic_path.stat().st_size,
                    "selected_event_count": len(diagnostic_events),
                    "event_method_counts": diagnostic_counts,
                }
                memory_record = memory_sampler.stop()
                memory_sampler = None
                result.setdefault("dataset_results", []).append({
                    "dataset": dataset,
                    "execution_mode": ("targeted_camera_only" if functional_camera_only
                                        else "targeted_remaining_functional" if functional_only
                                        else "full_performance"),
                    "selected_test_names": methods,
                    "reused_v5_evidence_reference": result.get("execution_scope", {}).get("reused_v5_evidence"),
                    "reused_v6_evidence_reference": result.get("execution_scope", {}).get("reused_v6_evidence"),
                    "port": port, "server": server_run, "edge": edge_run,
                    "host_profile": result.get("host_profile"),
                    "browser_version": browser_version,
                    "gpu_info": gpu_info,
                    "owned_process_memory": memory_record,
                    "cdp_port": debug_port, "http_observations": http.observations,
                    "browser_network": cdp.network, "external_browser_attempts_blocked": cdp.external_attempts,
                    "input_command_batches": cdp.input_command_batches,
                    "browser_guard_events": {"external_attempts_blocked": cdp.external_attempts,
                                              "page_request_count": len(cdp.network),
                                              "system_network_activity": "not measured"},
                    "cdp_event_count": len(cdp.events),
                    "browser_instrumentation": ctx.browser_instrumentation,
                    "browser_phase_markers": ctx.browser_phase_markers,
                    "browser_cdp_diagnostics": diagnostics_reference,
                    "functional_api": ctx.functional_api,
                    "api_perf": ctx.api_perf, "browser_functional": ctx.browser_functional,
                    "consumer_functional": ctx.consumer_functional, "domain_refresh": ctx.domain_refresh,
                    "visual_matrix": ctx.visual_matrix, "lifecycle": ctx.lifecycle,
                    "conflict_cases": ctx.conflict_cases,
                    "extra_http_observations": ctx.extra_http_observations,
                    "frame_perf": ctx.frame_perf,
                    "tests": outcome, "test_log": str(test_log),
                })
                cdp.close()
                browser_cdp.close()
                if not outcome["successful"]:
                    raise AcceptanceError(f"acceptance checks failed for dataset {size}")
            finally:
                cdp.close()
                browser_cdp.close()
        finally:
            if memory_sampler is not None:
                try:
                    memory_record = memory_sampler.stop()
                    memory_sampler = None
                    result.setdefault("owned_process_memory_by_dataset", []).append({
                        "dataset_size": size, **memory_record,
                    })
                except Exception as exc:
                    result.setdefault("process_cleanup_errors", []).append({
                        "dataset_size": size, "stage": "memory_sampler_stop",
                        "error": f"{type(exc).__name__}: {exc}"})
            try:
                edge_cleanup_record = _stop_edge_tree(edge, paths, profile)
            except Exception as exc:
                edge_cleanup_record = {"pid": edge.pid, "cleanup_successful": False,
                                       "cleanup_error": f"{type(exc).__name__}: {exc}"}
                result.setdefault("process_cleanup_errors", []).append({
                    "dataset_size": size, "stage": "owned_edge_stop",
                    "error": edge_cleanup_record["cleanup_error"]})
            result.setdefault("process_cleanup", []).append({"edge": edge_cleanup_record,
                                                              "profile_preserved": str(profile)})
    finally:
        try:
            server_stop = _stop_process(server)
        except Exception as exc:
            server_cleanup_error = f"{type(exc).__name__}: {exc}"
            server_stop = {"pid": server.pid, "cleanup_successful": False,
                           "cleanup_error": server_cleanup_error}
            result.setdefault("process_cleanup_errors", []).append({
                "dataset_size": size, "stage": "owned_server_stop", "error": server_cleanup_error})
        result.setdefault("process_cleanup", []).append({"server": server_stop})
        server_stdout = Path(server_run["stdout_path"])
        server_stderr = Path(server_run["stderr_path"])
        guard_counts = None
        if server_stdout.is_file():
            for line in reversed(server_stdout.read_bytes().splitlines()):
                try:
                    record = json.loads(line.decode("utf-8"))
                except (UnicodeDecodeError, json.JSONDecodeError):
                    continue
                if isinstance(record, dict) and isinstance(record.get("guard"), dict):
                    guard_counts = record["guard"]
                    break
        result.setdefault("server_guard_records", []).append({
            "dataset_size": size,
            "port": port,
            "status": "present" if guard_counts is not None else "missing",
            "counts": guard_counts,
            "stdout_path": str(server_stdout),
            "stdout_sha256": sha256_file(server_stdout) if server_stdout.is_file() else None,
            "stdout_bytes": server_stdout.stat().st_size if server_stdout.is_file() else None,
            "stderr_path": str(server_stderr),
            "stderr_sha256": sha256_file(server_stderr) if server_stderr.is_file() else None,
            "stderr_bytes": server_stderr.stat().st_size if server_stderr.is_file() else None,
        })
        result.setdefault("http_observations_by_dataset", []).append(http.observations)
    if edge_cleanup_record and edge_cleanup_record.get("cleanup_successful") is False:
        raise AcceptanceError(f"owned Edge cleanup incomplete for dataset {size}: {edge_cleanup_record}")
    if server_cleanup_error:
        raise AcceptanceError(f"owned server cleanup incomplete for dataset {size}: {server_cleanup_error}")
    return dataset


class OwnedProcessMemorySampler:
    """Sample only the process trees rooted at this run's app and Edge PIDs."""

    def __init__(self, roots: list[tuple[str, int]], interval_seconds: float = 0.25):
        self.roots = roots
        self.interval_seconds = interval_seconds
        self.stop_event = threading.Event()
        self.thread: threading.Thread | None = None
        self.psutil = None
        self.sample_count = 0
        self.peak_tree_rss: dict[str, int] = {label: 0 for label, _ in roots}
        self.peak_process_rss: dict[int, dict[str, Any]] = {}
        self.peak_process_working_set: dict[int, dict[str, Any]] = {}
        self.unavailable_reason: str | None = None

    def start(self) -> None:
        try:
            import psutil
            self.psutil = psutil
        except Exception as exc:
            self.unavailable_reason = f"{type(exc).__name__}: {exc}"
            return
        self._sample_once()
        self.thread = threading.Thread(target=self._sample_loop, name="stage5-owned-process-memory", daemon=True)
        self.thread.start()

    def _sample_loop(self) -> None:
        while not self.stop_event.wait(self.interval_seconds):
            self._sample_once()

    def _sample_once(self) -> None:
        if self.psutil is None:
            return
        self.sample_count += 1
        for label, root_pid in self.roots:
            try:
                root = self.psutil.Process(root_pid)
                members = [root, *root.children(recursive=True)]
            except self.psutil.Error:
                continue
            tree_rss = 0
            for process in members:
                try:
                    info = process.memory_info()
                    rss = int(info.rss)
                    name = process.name()
                    tree_rss += rss
                    old = self.peak_process_rss.get(process.pid)
                    if old is None or rss > int(old["rss_bytes"]):
                        self.peak_process_rss[process.pid] = {
                            "root": label, "name": name, "rss_bytes": rss,
                        }
                    peak_wset = getattr(info, "peak_wset", None)
                    if peak_wset is not None:
                        previous = self.peak_process_working_set.get(process.pid)
                        if previous is None or int(peak_wset) > int(previous["peak_working_set_bytes"]):
                            self.peak_process_working_set[process.pid] = {
                                "root": label, "name": name,
                                "peak_working_set_bytes": int(peak_wset),
                            }
                except self.psutil.Error:
                    continue
            self.peak_tree_rss[label] = max(self.peak_tree_rss.get(label, 0), tree_rss)

    def stop(self) -> dict[str, Any]:
        self.stop_event.set()
        if self.thread is not None:
            self.thread.join(timeout=max(1.0, self.interval_seconds * 4))
            if self.thread.is_alive():
                self.unavailable_reason = "memory sampler thread did not stop within its bounded join"
        self._sample_once()
        return {
            "sampling_interval_seconds": self.interval_seconds,
            "sample_count": self.sample_count,
            "root_pids": [{"label": label, "pid": pid} for label, pid in self.roots],
            "peak_sampled_tree_rss_bytes": self.peak_tree_rss,
            "peak_process_rss_by_pid": {str(pid): value for pid, value in self.peak_process_rss.items()},
            "peak_process_working_set_by_pid": {str(pid): value for pid, value in self.peak_process_working_set.items()},
            "scope": "psutil samples only the Uvicorn and owned Edge root process trees; Edge renderer/GPU subprocesses are included when enumerated as descendants; short-lived processes between 250 ms samples can be missed",
            "available": self.psutil is not None and self.unavailable_reason is None,
            "unavailable_reason": self.unavailable_reason,
        }


def _stop_edge_tree(process: subprocess.Popen[bytes], paths: OwnedPaths, expected_profile: Path) -> dict[str, Any]:
    """Stop only the Edge tree whose root command names this owned profile."""
    result: dict[str, Any] = {"pid": process.pid, "exit_before_stop": process.poll(),
                              "taskkill": {"attempted": False, "timed_out": False}}
    raw_args = process.args if isinstance(process.args, (list, tuple)) else [str(process.args)]
    args = [str(value) for value in raw_args]
    profile_value = next((value.split("=", 1)[1] for value in args
                          if value.startswith("--user-data-dir=")), None)
    if not args or not profile_value:
        raise AcceptanceError("owned Edge cleanup refused: Popen command has no explicit user-data-dir")
    profile = Path(profile_value).resolve(strict=True)
    expected_profile = expected_profile.resolve(strict=True)
    paths.verify()
    assert_plain_chain(expected_profile, stop_at=paths.runtime)
    if not paths.owned(expected_profile) or os.path.normcase(str(profile)) != os.path.normcase(str(expected_profile)):
        raise AcceptanceError("owned Edge cleanup refused: Popen profile is not the expected profile inside owned TEMP")
    expected_exe = Path(args[0]).resolve(strict=True)
    result.update({"owned_profile": str(profile), "expected_executable": str(expected_exe)})
    if process.poll() is not None:
        return {**result, "exit_code": process.returncode, "already_exited": True,
                "descendants_captured": None, "remaining_owned_pids": None,
                "cleanup_successful": False,
                "cleanup_error": "Edge root exited before its owned descendant tree could be captured and verified",
                "descendant_state": "not_observable_after_root_exit"}

    import psutil

    root = psutil.Process(process.pid)
    root_exe = Path(root.exe()).resolve(strict=True)
    root_cmdline = [str(value) for value in root.cmdline()]
    root_profile_arg = next((value.split("=", 1)[1] for value in root_cmdline
                             if value.startswith("--user-data-dir=")), None)
    root_profile = Path(root_profile_arg).resolve(strict=True) if root_profile_arg else None
    if (os.path.normcase(str(root_exe)) != os.path.normcase(str(expected_exe)) or root_profile is None
            or os.path.normcase(str(root_profile)) != os.path.normcase(str(profile))):
        raise AcceptanceError("owned Edge cleanup refused: live root executable/profile did not match this Popen")
    root_identity = {"pid": root.pid, "created_at": root.create_time(), "executable": str(root_exe),
                     "profile": str(root_profile)}
    descendants: list[dict[str, Any]] = []
    for child in root.children(recursive=True):
        try:
            child_exe = str(Path(child.exe()).resolve(strict=True))
            child_cmdline = [str(value) for value in child.cmdline()]
            profile_arg = next((value.split("=", 1)[1] for value in child_cmdline
                                if value.startswith("--user-data-dir=")), None)
            child_profile = str(Path(profile_arg).resolve(strict=True)) if profile_arg else None
            descendants.append({"pid": child.pid, "created_at": child.create_time(), "executable": child_exe,
                                "profile_argument": child_profile, "owned_via_root_profile": str(root_profile)})
        except psutil.Error as exc:
            result.setdefault("identity_capture_errors", []).append(f"{type(exc).__name__}: {exc}")
    result.update({"root_identity": root_identity, "captured_descendants": descendants,
                   "identity_capture": "root executable and exact owned profile verified; children captured by ancestry with PID/create_time/executable"})

    taskkill_error: str | None = None
    if os.name == "nt":
        taskkill = shutil.which("taskkill.exe") or shutil.which("taskkill")
        if taskkill:
            try:
                current_root = psutil.Process(process.pid)
                current_profile_arg = next((str(value).split("=", 1)[1] for value in current_root.cmdline()
                                            if str(value).startswith("--user-data-dir=")), None)
                current_profile = Path(current_profile_arg).resolve(strict=True) if current_profile_arg else None
                root_still_matches = (
                    abs(current_root.create_time() - float(root_identity["created_at"])) <= 0.001
                    and os.path.normcase(str(Path(current_root.exe()).resolve(strict=True)))
                    == os.path.normcase(str(root_identity["executable"]))
                    and current_profile is not None
                    and os.path.normcase(str(current_profile)) == os.path.normcase(str(profile)))
            except psutil.NoSuchProcess:
                root_still_matches = False
                result["taskkill"]["skipped"] = "owned root already exited"
            except Exception as exc:
                root_still_matches = False
                result["taskkill"]["preflight_error"] = f"{type(exc).__name__}: {exc}"
            if root_still_matches:
                result["taskkill"]["attempted"] = True
                try:
                    completed = subprocess.run([taskkill, "/PID", str(process.pid), "/T", "/F"],
                                               capture_output=True, timeout=15, env=minimal_child_env(), check=False)
                    result["taskkill"].update({"exit_code": completed.returncode,
                                               "stdout": completed.stdout.decode("utf-8", "replace"),
                                               "stderr": completed.stderr.decode("utf-8", "replace")})
                except subprocess.TimeoutExpired as exc:
                    taskkill_error = f"TimeoutExpired after 15 seconds: {exc}"
                    result["taskkill"].update({"timed_out": True, "timeout_seconds": 15,
                                               "stdout": (exc.stdout or b"").decode("utf-8", "replace")
                                               if isinstance(exc.stdout, bytes) else str(exc.stdout or ""),
                                               "stderr": (exc.stderr or b"").decode("utf-8", "replace")
                                               if isinstance(exc.stderr, bytes) else str(exc.stderr or "")})
                except Exception as exc:
                    taskkill_error = f"{type(exc).__name__}: {exc}"
                    result["taskkill"]["error"] = taskkill_error
        else:
            result["taskkill"]["unavailable"] = True

    cleanup_errors: list[str] = [
        f"descendant identity capture: {message}"
        for message in result.get("identity_capture_errors", [])
    ]
    targeted: list[tuple[dict[str, Any], Any]] = []
    # taskkill may time out or leave children. Revalidate every captured identity
    # before terminating it; a reused PID or changed executable is never touched.
    for identity in [*reversed(descendants), root_identity]:
        try:
            current = psutil.Process(int(identity["pid"]))
            if abs(current.create_time() - float(identity["created_at"])) > 0.001:
                result.setdefault("targeted_cleanup", []).append({**identity, "status": "skipped_pid_reused"})
                continue
            current_exe = str(Path(current.exe()).resolve(strict=True))
            if os.path.normcase(current_exe) != os.path.normcase(str(identity["executable"])):
                result.setdefault("targeted_cleanup", []).append({**identity, "status": "skipped_executable_changed"})
                continue
            if int(identity["pid"]) == root_identity["pid"]:
                current_cmdline = [str(value) for value in current.cmdline()]
                profile_arg = next((value.split("=", 1)[1] for value in current_cmdline
                                    if value.startswith("--user-data-dir=")), None)
                current_profile = Path(profile_arg).resolve(strict=True) if profile_arg else None
                if current_profile is None or os.path.normcase(str(current_profile)) != os.path.normcase(str(profile)):
                    result.setdefault("targeted_cleanup", []).append({**identity, "status": "skipped_profile_changed"})
                    continue
            elif identity.get("profile_argument"):
                current_cmdline = [str(value) for value in current.cmdline()]
                profile_arg = next((value.split("=", 1)[1] for value in current_cmdline
                                    if value.startswith("--user-data-dir=")), None)
                current_profile = Path(profile_arg).resolve(strict=True) if profile_arg else None
                expected_profile = Path(str(identity["profile_argument"])).resolve(strict=True)
                if current_profile is None or os.path.normcase(str(current_profile)) != os.path.normcase(str(expected_profile)):
                    result.setdefault("targeted_cleanup", []).append({**identity, "status": "skipped_profile_changed"})
                    continue
            if current.is_running():
                current.terminate()
                targeted.append((identity, current))
                result.setdefault("targeted_cleanup", []).append({**identity, "status": "terminate_sent"})
            else:
                result.setdefault("targeted_cleanup", []).append({**identity, "status": "already_exited"})
        except psutil.NoSuchProcess:
            result.setdefault("targeted_cleanup", []).append({**identity, "status": "already_exited"})
        except Exception as exc:
            cleanup_errors.append(f"pid={identity.get('pid')}: {type(exc).__name__}: {exc}")
            result.setdefault("targeted_cleanup", []).append({
                **identity, "status": "cleanup_error", "error": f"{type(exc).__name__}: {exc}"})

    if process.poll() is None:
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            # The Popen PID is killed only after the same captured identity is checked again.
            try:
                current_root = psutil.Process(process.pid)
                current_cmdline = [str(value) for value in current_root.cmdline()]
                current_profile_arg = next((value.split("=", 1)[1] for value in current_cmdline
                                            if value.startswith("--user-data-dir=")), None)
                current_profile = Path(current_profile_arg).resolve(strict=True) if current_profile_arg else None
                if (abs(current_root.create_time() - float(root_identity["created_at"])) <= 0.001
                        and os.path.normcase(str(Path(current_root.exe()).resolve(strict=True)))
                        == os.path.normcase(str(root_identity["executable"]))
                        and current_profile is not None
                        and os.path.normcase(str(current_profile)) == os.path.normcase(str(profile))):
                    current_root.kill()
                    result["root_forced_kill"] = True
                    process.wait(timeout=5)
                else:
                    cleanup_errors.append("root identity changed before forced kill; PID left untouched")
            except Exception as exc:
                cleanup_errors.append(f"root forced cleanup: {type(exc).__name__}: {exc}")

    if targeted:
        try:
            _, alive = psutil.wait_procs([current for _, current in targeted], timeout=5)
            for identity, current in targeted:
                if current not in alive or not current.is_running():
                    continue
                try:
                    if (abs(current.create_time() - float(identity["created_at"])) > 0.001
                            or os.path.normcase(str(Path(current.exe()).resolve(strict=True)))
                            != os.path.normcase(str(identity["executable"]))):
                        raise AcceptanceError("captured Edge descendant identity changed before forced kill")
                    current.kill()
                    current.wait(timeout=3)
                    result.setdefault("targeted_cleanup", []).append({**identity, "status": "killed_after_timeout"})
                except Exception as exc:
                    cleanup_errors.append(f"pid={identity.get('pid')} forced cleanup: {type(exc).__name__}: {exc}")
        except Exception as exc:
            cleanup_errors.append(f"wait for captured Edge descendants: {type(exc).__name__}: {exc}")

    remaining: list[int] = []
    for identity in descendants:
        try:
            current = psutil.Process(int(identity["pid"]))
            if abs(current.create_time() - float(identity["created_at"])) <= 0.001 and current.is_running():
                remaining.append(int(identity["pid"]))
        except psutil.NoSuchProcess:
            pass
        except psutil.Error as exc:
            cleanup_errors.append(f"pid={identity.get('pid')} final check: {type(exc).__name__}: {exc}")
    if process.poll() is None:
        remaining.append(process.pid)
    result.update({"exit_code": process.poll() if process.poll() is not None else process.returncode,
                   "taskkill_error": taskkill_error, "remaining_owned_pids": sorted(set(remaining)),
                   "cleanup_errors": cleanup_errors,
                   "cleanup_successful": not cleanup_errors and not remaining})
    return result


def _write_final_records(paths: OwnedPaths, result: dict[str, Any], before_bindings: dict[str, Any],
                         before_git: dict[str, Any], *, parent_exception: str | None) -> dict[str, Any]:
    after_bindings = source_bindings()
    after_git = git_state()
    changed = {key: {"before": before_bindings.get(key), "after": after_bindings.get(key)}
               for key in sorted(set(before_bindings) | set(after_bindings))
               if before_bindings.get(key) != after_bindings.get(key)}
    result.update({
        "ended_at_utc": utc_now(), "source_bindings_before": before_bindings,
        "source_bindings_after": after_bindings, "source_mismatches": changed,
        "git_before": before_git, "git_after": after_git,
        "git_metadata_available_before_after": bool(before_git.get("metadata_available"))
        and bool(after_git.get("metadata_available")),
        "git_head_unchanged": bool(before_git.get("head"))
        and before_git.get("head") == after_git.get("head"),
        "git_branch_unchanged": bool(before_git.get("branch"))
        and before_git.get("branch") == after_git.get("branch"),
        "git_status_sha256_before_after_equal": before_git.get("status_sha256") is not None
        and before_git.get("status_sha256") == after_git.get("status_sha256"),
        "parent_exception": parent_exception,
    })
    atomic_json(paths.root / "runtime-review.json", {
        "recorded_at_utc": utc_now(), "runtime_root": str(paths.runtime),
        "runtime_exists": paths.runtime.exists(), "runtime_cleanup": "not_attempted_by_acceptance-runner",
        "browser_profiles_preserved_for_review": str(paths.runtime / "edge-profiles"),
        "browser_profiles_exist": (paths.runtime / "edge-profiles").exists(),
    })
    return changed


def _run_once(args: argparse.Namespace) -> int:
    if args.functional_camera_only and not args.functional_only:
        raise AcceptanceError("--functional-camera-only requires --functional-only")
    if not args.authorize_single_run:
        raise AcceptanceError("refusing to run without --authorize-single-run")
    if not EDGE_EXE.is_file():
        raise AcceptanceError(f"required Edge executable missing: {EDGE_EXE}")
    if args.expected_runner_sha256.upper() != sha256_file(Path(__file__).resolve()):
        raise AcceptanceError("runner SHA does not match the explicit frozen pin")
    pins = _parse_pins(args.pin)
    before_bindings = source_bindings()
    _verify_expected_pins(pins, before_bindings)
    before_git = git_state()
    paths = OwnedPaths.create()
    result: dict[str, Any] = {
        "schema": "galaxy-stage5-acceptance-result/v1", "run_id": paths.root.name,
        "started_at_utc": utc_now(), "runner": str(Path(__file__).resolve()),
        "runner_sha256": sha256_file(Path(__file__).resolve()), "explicit_pins": pins,
        "git_before": before_git, "source_bindings_before": before_bindings,
        "expected_perf_gates": EXPECTED_PERF_GATES,
        "execution_scope": {
            "mode": ("targeted_camera_only" if args.functional_camera_only
                     else "targeted_remaining_functional" if args.functional_only
                     else "full_performance"),
            "dataset_sizes_scheduled": [500] if args.functional_only else list(DATASET_SIZES),
            "selected_test_names": ([("test_targeted_canvas_camera_drag_and_overview_reset")]
                                    if args.functional_camera_only else ([
                                        "test_targeted_accessible_list_pages_and_canvas_hits",
                                        "test_targeted_canvas_camera_drag_and_overview_reset",
                                    ] if args.functional_only else None)),
            "reused_v5_evidence": ({
                "summary_path": "docs/evidence/raw/galaxy-stage5-browser-acceptance-2026-10-07/attempt-v5-g5a-eucys39x/summary.json",
                "summary_sha256": "7BE96D6983674247132F8A7E09808E476973F635D1CA40980D65295FFCCBC1BB",
                "accepted_prior_run_scope": "fresh synthetic 500 fixture; 10 attempted methods, 8 passed, 1 failed and 1 errored; only specifically recorded successful sub-evidence is reused",
                "reused_categories": [
                    "snapshot pagination, alias, path and exact-source behavior where recorded successful",
                    "HTTP 409 conflict behavior",
                    "search A/B race with immediate Enter and later B selection",
                    "Palette and Report consumers",
                    "Review durable rating/snapshot read",
                    "Domain queue and protected-row checks",
                    "five viewports, themes, reduced motion, 10 mount/unmount cycles and hidden/resume checks",
                    "prior real Canvas selection/zoom controls only where explicitly recorded",
                ],
                "not_retested": True,
                "coverage_combination_note": ("prior v5 evidence and the accepted v6 list/Canvas case remain separate evidence; this camera-only run selects one case and is not merged into a same-suite pass count"
                                              if args.functional_camera_only else "prior v5 evidence plus this two-case targeted run is not represented as one 10/10 suite"),
            } if args.functional_only else None),
            "reused_v6_evidence": ({
                "summary_path": "docs/evidence/raw/galaxy-stage5-browser-acceptance-2026-10-07/attempt-v6-g5a-glu10dpj/summary.json",
                "summary_sha256": "0F4816C6D156A5A1D1ABD08876882B75C260EBA482DFA7ABE71A2FEE35F99358",
                "reused_case": "test_targeted_accessible_list_pages_and_canvas_hits",
                "reused_case_status": "passed_targeted_gaps_only",
                "not_retested": True,
                "coverage_note": "separate prior v6 case evidence; not included in this camera-only suite result",
            } if args.functional_camera_only else None),
            "deferred_to_stage6": [
                "800/2000/10000 synthetic dataset acceptance",
                "four hot API categories with 30-sample P95 gates",
                "three 30-second Canvas frame-action rounds and continuous draw-interval P95/60-sample gates",
                "10000-concept navigation-start-to-matching-Canvas first-clear limit",
                "large-scale cache, pagination, and 10000-node coverage gates",
            ] if args.functional_only else [],
            "performance_gates_evaluated": not args.functional_only,
            "note": (("camera-only mode runs only the previously incomplete camera/reset case on a fresh 500 fixture; list/Canvas is reused as separate v6 evidence and is not in this suite count; deferred performance gates remain defined and are not marked passed"
                      if args.functional_camera_only else "targeted mode runs only the two incomplete list/Canvas and camera/reset cases on a fresh 500 fixture; it does not rerun accepted v5 cases or claim a combined 10/10 suite; deferred performance gates remain defined and are not marked passed")
                     if args.functional_only else "full performance mode retains all original tests and gates"),
        },
        "host_profile": host_profile(),
        "source_scope": {
            "frontend_index_html_bound": (REPO_ROOT / "frontend" / "index.html").is_file(),
            "frontend_public_directory_present": (REPO_ROOT / "frontend" / "public").is_dir(),
            "frontend_public_files_bound": [
                path.relative_to(REPO_ROOT).as_posix()
                for path in repo_source_paths()
                if path.is_relative_to(REPO_ROOT / "frontend" / "public")
            ],
        },
        "runtime_limits": {
            "created_subprocess_seconds": MAX_PROCESS_SECONDS,
            "default_build_seconds": BUILD_TIMEOUT_SECONDS,
            "server_ready_seconds": SERVER_READY_TIMEOUT_SECONDS,
            "edge_ready_seconds": EDGE_READY_TIMEOUT_SECONDS,
            "http_request_default_seconds": 20,
            "cdp_command_default_seconds": 20,
            "suite_total_wallclock_cap": "not implemented; per-process, per-request, and per-wait deadlines are recorded and enforced",
        },
        "output_scope": {
            "owned_temp_outputs": "database, source objects, profile, logs, screenshots, raw HTTP bodies, and records",
            "repository_generated_output_exception": ("targeted mode does not build and byte-copies the accepted v5 generated app tree only after full-tree and recorded served-hash checks; full mode retains its one default npm run build with a byte-backed-up existing tree"
                                                       if args.functional_only else "one default npm run build writes app/web/static/app; its existing tree is byte-backed up to owned TEMP first, and the built tree is byte-copied to owned TEMP for serving"),
        },
        "isolation": {"owned_root": str(paths.root), "owned_runtime": str(paths.runtime),
                      "marker_path": str(paths.marker), "marker_sha256": sha256_file(paths.marker),
                      "dotenv_disabled": True, "provider_keys_set_empty": list(PROVIDER_ENV_KEYS),
                      "embedding_provider": "ngram", "network_guard_scope": "owned Python app worker; browser request interception; no OS-wide counter"},
        "limitations": ["No existing app service, port 5187, user database, user data, or .env is used.",
                        "Browser network interception does not measure all operating-system network activity.",
                        "Frame intervals are real browser requestAnimationFrame callbacks, not a GPU compositor presentation measurement.",
                        "No Firefox or physical-device run is performed by this harness."],
    }
    parent_exception = None
    exit_code = 1
    try:
        static_base = (reuse_accepted_v5_frontend(paths, result) if args.functional_only
                       else build_default_frontend(paths, result))
        result["static_base"] = str(static_base)
        static_hash = result["owned_static_copy"]["tree_sha256"]
        dataset_results = []
        scheduled_sizes = [500] if args.functional_only else DATASET_SIZES
        for size in scheduled_sizes:
            dataset_results.append(_run_dataset(paths, Path(result["static_base"]), size, result,
                                                functional_only=args.functional_only,
                                                functional_camera_only=args.functional_camera_only))
        result["datasets"] = dataset_results
        if any(d["size"] == 10_000 for d in dataset_results):
            sample = next(item for item in result["dataset_results"] if item["dataset"]["size"] == 10_000)
            browser_start = sample.get("browser_functional", {}).get(
                "first_screen_ms_from_navigation_start_to_matching_canvas_clear"
            )
            result["first_screen_10k_ms"] = browser_start
            if browser_start is None or browser_start > EXPECTED_PERF_GATES["first_screen_10k_ms"]:
                raise AcceptanceError("10k first-screen timing was absent or exceeded 2 seconds")
        if result.get("owned_static_copy", {}).get("tree_sha256") != static_hash:
            raise AcceptanceError("owned served bundle changed during acceptance")
        if result.get("source_mismatches"):
            raise AcceptanceError("bound app/frontend/test sources changed during acceptance")
        exit_code = 0
    except BaseException as exc:
        parent_exception = f"{type(exc).__name__}: {exc}"
        result["exception_traceback"] = traceback.format_exc()
    finally:
        try:
            final_mismatches = _write_final_records(paths, result, before_bindings, before_git,
                                                    parent_exception=parent_exception)
            if final_mismatches and exit_code == 0:
                exit_code = 1
                parent_exception = "AcceptanceError: bound application/frontend/test source changed during the run"
                result["parent_exception"] = parent_exception
        except BaseException as write_exc:
            result["record_write_error"] = f"{type(write_exc).__name__}: {write_exc}"
            exit_code = 1
        result["parent_exit_code"] = exit_code
        with contextlib.suppress(Exception):
            atomic_json(paths.raw / "result.json", result)
        (paths.raw / "parent-exit.txt").write_text(f"{exit_code}\n", encoding="ascii")
        print(json.dumps({"owned_root": str(paths.root), "parent_exit_code": exit_code,
                          "result_path": str(paths.raw / "result.json")}, ensure_ascii=False), flush=True)
    return exit_code


def _argument_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run", action="store_true", help="perform one explicitly pinned acceptance run")
    parser.add_argument("--functional-only", action="store_true",
                        help="run only the two unfinished 500-fixture functional cases; reuse accepted v5 evidence and defer scale/performance gates to Stage 6")
    parser.add_argument("--functional-camera-only", action="store_true",
                        help="with --functional-only, run only the remaining camera/reset case without repeating the accepted list/Canvas case")
    parser.add_argument("--authorize-single-run", action="store_true", help="required for all side-effecting work")
    parser.add_argument("--expected-runner-sha256", default="")
    parser.add_argument("--pin", action="append", default=[], help="repo relative source pin path=SHA256")
    parser.add_argument("--seed-worker", action="store_true", help=argparse.SUPPRESS)
    parser.add_argument("--serve-worker", action="store_true", help=argparse.SUPPRESS)
    parser.add_argument("--root")
    parser.add_argument("--database")
    parser.add_argument("--static-base")
    parser.add_argument("--size", type=int)
    parser.add_argument("--port", type=int)
    return parser


def main(argv: list[str] | None = None) -> int:
    args = _argument_parser().parse_args(argv)
    try:
        if args.seed_worker:
            if not all((args.root, args.database, args.size)):
                raise AcceptanceError("seed worker arguments are incomplete")
            return _seed_worker(args)
        if args.serve_worker:
            if not all((args.root, args.database, args.static_base, args.port)):
                raise AcceptanceError("server worker arguments are incomplete")
            return _serve_worker(args)
        if args.run:
            return _run_once(args)
        raise AcceptanceError("choose --run; no action is performed without explicit authorization")
    except BaseException as exc:
        print(f"stage5 acceptance refused/failed: {type(exc).__name__}: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
