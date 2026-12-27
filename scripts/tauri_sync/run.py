"""Windows only. Run from the repo with offline Cargo and installed frontend dependencies."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SHELL = ROOT / "src-tauri"


def prepare(work: Path) -> None:
    for name in ("src", "icons", "capabilities"):
        shutil.copytree(SHELL / name, work / name)
    for name in ("Cargo.toml", "Cargo.lock", "build.rs"):
        shutil.copyfile(SHELL / name, work / name)
    config = json.loads((SHELL / "tauri.conf.json").read_text(encoding="utf-8"))
    config.update(identifier="com.knownexus.sync.probe", build={"frontendDist": "dist"})
    config["bundle"] = {"active": False, "icon": config["bundle"]["icon"]}
    config["app"]["windows"] = []
    (work / "tauri.conf.json").write_text(json.dumps(config), encoding="utf-8")
    shutil.copyfile(HERE / "probe.rs", work / "src/probe.rs")
    with (work / "src/lib.rs").open("a", encoding="utf-8") as lib:
        lib.write("\npub mod probe;\n")
    (work / "src/main.rs").write_text("fn main() { knownexus_desktop_lib::probe::run_probe(); }\n")
    dist = work / "dist"
    dist.mkdir()
    (dist / "index.html").write_text('<!doctype html><title>Sync</title><script defer src="./probe.js"></script>')
    subprocess.run([
        "node", "node_modules/esbuild/bin/esbuild", str(HERE / "probe.mjs"),
        "--bundle", "--format=iife", f"--outfile={dist / 'probe.js'}",
    ], cwd=ROOT / "frontend", check=True)


def main() -> None:
    if os.name != "nt":
        raise SystemExit("Requires Windows with WebView2")
    with tempfile.TemporaryDirectory(prefix="kn-two-windows-", ignore_cleanup_errors=True) as tmp:
        work = Path(tmp)
        prepare(work)
        target = Path(os.environ.get("KN_SYNC_PROBE_TARGET", work / "target")).resolve()
        subprocess.run(["cargo", "build", "--offline", "--locked", "--target-dir", str(target)],
                       cwd=work, check=True)
        # Do not run a desktop profile, Sidecar, or single-instance plugin.
        env = dict(os.environ, APPDATA=str(work / "roaming"), LOCALAPPDATA=str(work / "local"),
                   WEBVIEW2_USER_DATA_FOLDER=str(work / "webview"),
                   WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS="--disable-background-networking --disable-component-update")
        result = subprocess.run([target / "debug/knownexus-desktop.exe"], cwd=work, env=env,
                                capture_output=True, timeout=45, encoding="utf-8", errors="replace")
        print(result.stdout, result.stderr)
        result.check_returncode()
        if "SYNC_OK" not in result.stdout:
            raise RuntimeError("Expected two completed rounds on distinct Tauri windows")


if __name__ == "__main__":
    main()
