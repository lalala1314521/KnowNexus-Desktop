"""Offline stub-driven verification for `.github/workflows/release.yml` PowerShell gates.

Extracts the real `run:` PowerShell blocks directly from `.github/workflows/release.yml`
and executes them against isolated local stub executables in a temporary directory
(respecting TEMP/TMP/TMPDIR) so every native-command failure, MSI/NSIS bundle gate,
`gh release view` exception, 43-module test list, bilingual release notes, and
`SHA256SUMS.txt` generation are verified without network access or real builds.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import textwrap
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
WORKFLOW_PATH = REPO_ROOT / ".github" / "workflows" / "release.yml"

EXPECTED_BACKEND_MODULES = (
    "tests.test_agent_adaptive",
    "tests.test_agent_anthropic_stream",
    "tests.test_agent_context_refs",
    "tests.test_agent_continuity",
    "tests.test_agent_galaxy",
    "tests.test_agent_graph_tool_output",
    "tests.test_agent_interaction",
    "tests.test_agent_note_lookup",
    "tests.test_agent_planning",
    "tests.test_agent_resume",
    "tests.test_agent_runtime",
    "tests.test_agent_verification",
    "tests.test_agent_workbench",
    "tests.test_agent_writes",
    "tests.test_galaxy_snapshot",
    "tests.test_galaxy_snapshot_api",
    "tests.test_galaxy_consistency_closure",
    "tests.test_generation_postprocess",
    "tests.test_search_snippets",
    "tests.test_note_field_conflict",
    "tests.test_desktop_concurrent_writes",
    "tests.test_action_policy",
    "tests.test_action_proposals",
    "tests.test_action_history",
    "tests.test_organization_candidates",
    "tests.test_organization_workflow",
    "tests.test_backup_api",
    "tests.test_source_backup",
    "tests.test_trash",
    "tests.test_generation_guards",
    "tests.test_generation_model_tier",
    "tests.test_answer_verification",
    "tests.test_long_doc_rag_and_galaxy",
    "tests.test_generation_frozen_and_web_search",
    "tests.test_audit_backend_fixes",
    "tests.test_web_fetcher_and_images",
    "tests.test_ask_reasoning_telemetry",
    "tests.test_search",
    "tests.test_doc_parser_and_models",
    "tests.test_model_profiles",
    "tests.test_desktop_config",
    "tests.test_sidecar_auth",
    "tests.test_workspace_persistence",
)


def parse_workflow_steps(path: Path) -> dict[str, dict[str, str]]:
    """Minimal, dependency-free extractor for job steps in release.yml."""
    lines = path.read_text(encoding="utf-8").splitlines()
    steps: dict[str, dict[str, str]] = {}
    idx = 0
    while idx < len(lines):
        match = re.match(r"^      - name:\s*(.+?)\s*$", lines[idx])
        if not match:
            idx += 1
            continue
        name = match.group(1)
        step: dict[str, str] = {"name": name}
        idx += 1
        while idx < len(lines) and not re.match(r"^      - name:\s*", lines[idx]):
            line = lines[idx]
            shell_m = re.match(r"^        shell:\s*(.+?)\s*$", line)
            if shell_m:
                step["shell"] = shell_m.group(1)
                idx += 1
                continue
            wd_m = re.match(r"^        working-directory:\s*(.+?)\s*$", line)
            if wd_m:
                step["working-directory"] = wd_m.group(1)
                idx += 1
                continue
            run_block = re.match(r"^        run:\s*\|\s*$", line)
            if run_block:
                idx += 1
                block_lines: list[str] = []
                while idx < len(lines):
                    cur = lines[idx]
                    if cur == "" or cur.startswith("          "):
                        block_lines.append(cur[10:] if len(cur) >= 10 else "")
                        idx += 1
                    else:
                        break
                step["run"] = "\n".join(block_lines).rstrip() + "\n"
                continue
            run_inline = re.match(r"^        run:\s*(.+?)\s*$", line)
            if run_inline:
                step["run"] = run_inline.group(1) + "\n"
                idx += 1
                continue
            idx += 1
        steps[name] = step
    return steps


def resolve_powershell() -> str:
    return shutil.which("pwsh") or shutil.which("powershell") or "powershell.exe"


def install_stub_commands(
    bin_dir: Path,
    *,
    log_path: Path,
    rules: list[dict],
) -> None:
    """Write lightweight local Python-backed `.cmd` stubs for uv/npm/npx/cargo/gh."""
    driver_path = bin_dir / "_stub_driver.py"
    rules_path = bin_dir / "_stub_rules.json"
    rules_path.write_text(json.dumps(rules, ensure_ascii=False, indent=2), encoding="utf-8")

    driver_code = textwrap.dedent(
        """\
        import json
        import os
        import sys
        from pathlib import Path

        tool = sys.argv[1]
        args = sys.argv[2:]
        joined = " ".join([tool] + args)
        log_path = Path(os.environ["KN_STUB_LOG"])
        rules = json.loads(Path(os.environ["KN_STUB_RULES"]).read_text(encoding="utf-8"))

        entry = {
            "tool": tool,
            "args": args,
            "cmd": joined,
            "galaxy_snap_root": os.environ.get("GALAXY_SNAPSHOT_TEST_ROOT"),
            "galaxy_api_root": os.environ.get("GALAXY_SNAPSHOT_API_TEST_ROOT"),
            "database_path": os.environ.get("DATABASE_PATH"),
        }
        with log_path.open("a", encoding="utf-8") as fh:
            fh.write(json.dumps(entry, ensure_ascii=False) + "\\n")

        exit_code = 0
        for rule in rules:
            if rule.get("tool") and rule["tool"] != tool:
                continue
            contains = rule.get("contains")
            if contains and contains not in joined:
                continue
            if rule.get("stderr"):
                sys.stderr.write(rule["stderr"] + "\\n")
            if rule.get("stdout"):
                sys.stdout.write(rule["stdout"] + "\\n")
            exit_code = int(rule.get("exit_code", 0))
            break
        sys.exit(exit_code)
        """
    )
    driver_path.write_text(driver_code, encoding="utf-8")

    python_exe = sys.executable
    for cmd_name in ("uv", "npm", "npx", "cargo", "gh"):
        wrapper = bin_dir / f"{cmd_name}.cmd"
        wrapper.write_text(
            f'@echo off\r\n"{python_exe}" "{driver_path}" {cmd_name} %*\r\nexit /b %ERRORLEVEL%\r\n',
            encoding="ascii",
        )


def read_stub_log(log_path: Path) -> list[dict]:
    if not log_path.is_file():
        return []
    return [
        json.loads(line)
        for line in log_path.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]


class ReleaseWorkflowGateTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.steps = parse_workflow_steps(WORKFLOW_PATH)
        cls.ps_exe = resolve_powershell()

    def _run_step(
        self,
        step_name: str,
        *,
        rules: list[dict] | None = None,
        setup_workdir=None,
        tag: str = "v0.6.3",
    ) -> tuple[subprocess.CompletedProcess[str], list[dict], Path, tempfile.TemporaryDirectory]:
        tmp = tempfile.TemporaryDirectory(prefix="kn-release-gate-")
        root = Path(tmp.name)
        bin_dir = root / "bin"
        work_dir = root / "work"
        step_tmp = root / "step_tmp"
        bin_dir.mkdir()
        work_dir.mkdir()
        step_tmp.mkdir()
        log_path = root / "invocations.jsonl"
        install_stub_commands(bin_dir, log_path=log_path, rules=rules or [])

        if setup_workdir is not None:
            setup_workdir(work_dir)

        script = self.steps[step_name]["run"]
        script_path = root / "step.ps1"
        script_path.write_text(script, encoding="utf-8-sig")

        env = os.environ.copy()
        # No real CLI can be reached if a stub is missing or mistyped.
        env["PATH"] = os.pathsep.join((str(bin_dir), str(Path(os.environ["SystemRoot"]) / "System32")))
        env["RELEASE_TAG"] = tag
        for key in ("GITHUB_TOKEN", "GH_TOKEN", "GALAXY_SNAPSHOT_TEST_ROOT",
                    "GALAXY_SNAPSHOT_API_TEST_ROOT", "DATABASE_PATH"):
            env.pop(key, None)
        env["TEMP"] = str(step_tmp)
        env["TMP"] = str(step_tmp)
        env["TMPDIR"] = str(step_tmp)
        env["KN_STUB_LOG"] = str(log_path)
        env["KN_STUB_RULES"] = str(bin_dir / "_stub_rules.json")

        proc = subprocess.run(
            [self.ps_exe, "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", str(script_path)],
            cwd=str(work_dir),
            env=env,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=30,
        )
        return proc, read_stub_log(log_path), work_dir, tmp

    def test_workflow_preserves_43_modules_bilingual_notes_and_pwsh_shells(self) -> None:
        backend_run = self.steps["Install Python dependencies & run backend tests"]["run"]
        found_modules = re.findall(r"tests\.test_[a-zA-Z0-9_]+", backend_run)
        self.assertEqual(len(found_modules), 43)
        self.assertEqual(set(found_modules), set(EXPECTED_BACKEND_MODULES))

        for step_name in (
            "Install Python dependencies & run backend tests",
            "Install frontend dependencies & verify budgets",
            "Run Rust desktop shell unit tests",
            "Build & smoke-test standalone Python Sidecar",
            "Build Windows NSIS & MSI Release installers",
            "Prepare bilingual release notes",
            "Create or update GitHub Release with installers",
        ):
            self.assertEqual(self.steps[step_name].get("shell"), "pwsh", step_name)

        notes_run = self.steps["Prepare bilingual release notes"]["run"]
        self.assertIn("简体中文更新亮点", notes_run)
        self.assertIn("English Highlights", notes_run)
        self.assertIn("SHA256SUMS.txt", self.steps["Create or update GitHub Release with installers"]["run"])

    def test_backend_step_succeeds_and_cleans_snapshot_env_and_temp_dirs(self) -> None:
        proc, calls, work_dir, tmp = self._run_step(
            "Install Python dependencies & run backend tests",
            rules=[{"tool": "uv", "stderr": "Ran 10 tests in 0.1s\nOK", "exit_code": 0}],
        )
        try:
            self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)
            self.assertEqual(len(calls), 12)
            self.assertEqual(calls[0]["cmd"], "uv sync --frozen")
            # Snapshot tests received isolated temp env vars; later tests did not.
            self.assertTrue(calls[1]["galaxy_snap_root"])
            self.assertIsNone(calls[1]["galaxy_api_root"])
            self.assertIsNone(calls[2]["galaxy_snap_root"])
            self.assertTrue(calls[2]["galaxy_api_root"])
            self.assertTrue(calls[2]["database_path"].startswith(calls[2]["galaxy_api_root"]))
            self.assertIsNone(calls[3]["galaxy_snap_root"])
            self.assertIsNone(calls[3]["galaxy_api_root"])
            self.assertIsNone(calls[3]["database_path"])
            # Finally block cleaned up both snapshot temp directories.
            self.assertFalse(Path(calls[1]["galaxy_snap_root"]).exists())
            self.assertFalse(Path(calls[2]["galaxy_api_root"]).exists())
            self.assertTrue(work_dir.exists())
        finally:
            tmp.cleanup()

    def test_backend_step_stops_immediately_on_uv_sync_or_middle_unittest_failure(self) -> None:
        # Failure 1: uv sync fails -> zero unittest commands run.
        proc1, calls1, _, tmp1 = self._run_step(
            "Install Python dependencies & run backend tests",
            rules=[{"tool": "uv", "contains": "sync --frozen", "stderr": "sync failed", "exit_code": 2}],
        )
        try:
            self.assertNotEqual(proc1.returncode, 0)
            self.assertEqual([c["cmd"] for c in calls1], ["uv sync --frozen"])
        finally:
            tmp1.cleanup()

        # Failure 2: galaxy_snapshot fails inside try -> stops before api test and cleans temp dirs.
        proc2, calls2, _, tmp2 = self._run_step(
            "Install Python dependencies & run backend tests",
            rules=[{"tool": "uv", "contains": "tests.test_galaxy_snapshot -v", "stderr": "FAIL", "exit_code": 1}],
        )
        try:
            self.assertNotEqual(proc2.returncode, 0)
            self.assertEqual(len(calls2), 2)
            self.assertIn("tests.test_galaxy_snapshot -v", calls2[1]["cmd"])
            self.assertFalse(Path(calls2[1]["galaxy_snap_root"]).exists())
        finally:
            tmp2.cleanup()

        # Failure 3: middle unittest batch fails -> subsequent batches must not run.
        proc3, calls3, _, tmp3 = self._run_step(
            "Install Python dependencies & run backend tests",
            rules=[{"tool": "uv", "contains": "tests.test_note_field_conflict", "stderr": "FAILED", "exit_code": 1}],
        )
        try:
            self.assertNotEqual(proc3.returncode, 0)
            self.assertEqual(len(calls3), 6)
            self.assertIn("tests.test_note_field_conflict", calls3[-1]["cmd"])
            self.assertFalse(any("test_action_policy" in c["cmd"] for c in calls3))
            self.assertFalse(any("test_workspace_persistence" in c["cmd"] for c in calls3))
        finally:
            tmp3.cleanup()

    def test_frontend_step_stops_immediately_on_middle_command_failure_and_passes_when_green(self) -> None:
        proc_ok, calls_ok, _, tmp_ok = self._run_step(
            "Install frontend dependencies & verify budgets",
            rules=[
                {"tool": "npm", "stderr": "npm notice", "exit_code": 0},
                {"tool": "npx", "exit_code": 0},
            ],
        )
        try:
            self.assertEqual(proc_ok.returncode, 0, proc_ok.stdout + proc_ok.stderr)
            self.assertEqual(
                [c["cmd"] for c in calls_ok],
                [
                    "npm ci",
                    "npx tsc -b --pretty false",
                    "npm run build",
                    "npm run build:desktop",
                    "npm run test:v2",
                ],
            )
        finally:
            tmp_ok.cleanup()

        proc_fail, calls_fail, _, tmp_fail = self._run_step(
            "Install frontend dependencies & verify budgets",
            rules=[{"tool": "npx", "contains": "tsc -b", "stderr": "TS2322 error", "exit_code": 2}],
        )
        try:
            self.assertNotEqual(proc_fail.returncode, 0)
            self.assertEqual(
                [c["cmd"] for c in calls_fail],
                ["npm ci", "npx tsc -b --pretty false"],
            )
        finally:
            tmp_fail.cleanup()

        proc_build_fail, calls_build_fail, _, tmp_bf = self._run_step(
            "Install frontend dependencies & verify budgets",
            rules=[{"tool": "npm", "contains": "run build", "stderr": "vite error", "exit_code": 1}],
        )
        try:
            self.assertNotEqual(proc_build_fail.returncode, 0)
            self.assertEqual(
                [c["cmd"] for c in calls_build_fail],
                ["npm ci", "npx tsc -b --pretty false", "npm run build"],
            )
        finally:
            tmp_bf.cleanup()

    def test_rust_sidecar_and_installer_steps_fail_fast_on_nonzero_exit(self) -> None:
        cases = (
            ("Run Rust desktop shell unit tests", "cargo", "test --lib"),
            ("Build & smoke-test standalone Python Sidecar", "uv", "build_sidecar.py"),
            ("Build Windows NSIS & MSI Release installers", "npx", "@tauri-apps/cli@2.10.0"),
        )
        for step_name, tool, needle in cases:
            with self.subTest(step=step_name, mode="ok"):
                proc, calls, _, tmp = self._run_step(
                    step_name,
                    rules=[{"tool": tool, "stderr": "progress stderr", "exit_code": 0}],
                )
                try:
                    self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)
                    self.assertEqual(len(calls), 1)
                    self.assertIn(needle, calls[0]["cmd"])
                finally:
                    tmp.cleanup()

            with self.subTest(step=step_name, mode="fail"):
                proc, calls, _, tmp = self._run_step(
                    step_name,
                    rules=[{"tool": tool, "stderr": "fatal error", "exit_code": 1}],
                )
                try:
                    self.assertNotEqual(proc.returncode, 0)
                    self.assertEqual(len(calls), 1)
                finally:
                    tmp.cleanup()

    def test_release_upload_requires_both_msi_and_nsis(self) -> None:
        def only_nsis(work_dir: Path) -> None:
            nsis_dir = work_dir / "src-tauri" / "target" / "release" / "bundle" / "nsis"
            nsis_dir.mkdir(parents=True)
            (nsis_dir / "KnowNexus_0.6.3_x64-setup.exe").write_bytes(b"nsis-binary")

        def only_msi(work_dir: Path) -> None:
            msi_dir = work_dir / "src-tauri" / "target" / "release" / "bundle" / "msi"
            msi_dir.mkdir(parents=True)
            (msi_dir / "KnowNexus_0.6.3_x64_en-US.msi").write_bytes(b"msi-binary")

        for label, setup_fn, expected_msg in (
            ("missing_msi", only_nsis, "Missing MSI installer artifact"),
            ("missing_nsis", only_msi, "Missing NSIS installer artifact"),
        ):
            with self.subTest(case=label):
                proc, calls, _, tmp = self._run_step(
                    "Create or update GitHub Release with installers",
                    setup_workdir=setup_fn,
                )
                try:
                    self.assertNotEqual(proc.returncode, 0)
                    self.assertIn(expected_msg, proc.stdout + proc.stderr)
                    self.assertEqual(calls, [], "gh must never run when MSI or NSIS is missing")
                finally:
                    tmp.cleanup()

    def test_release_upload_handles_gh_view_exception_checksums_and_upload_failure_gate(self) -> None:
        msi_bytes = b"knownexus-msi-payload-0.6.3"
        nsis_bytes = b"knownexus-nsis-payload-0.6.3"

        def both_bundles(work_dir: Path) -> None:
            msi_dir = work_dir / "src-tauri" / "target" / "release" / "bundle" / "msi"
            nsis_dir = work_dir / "src-tauri" / "target" / "release" / "bundle" / "nsis"
            msi_dir.mkdir(parents=True)
            nsis_dir.mkdir(parents=True)
            (msi_dir / "KnowNexus_0.6.3_x64_en-US.msi").write_bytes(msi_bytes)
            (nsis_dir / "KnowNexus_0.6.3_x64-setup.exe").write_bytes(nsis_bytes)
            (work_dir / "release_notes.md").write_text("# Notes\n", encoding="utf-8")

        proc_denied, calls_denied, _, tmp_denied = self._run_step(
            "Create or update GitHub Release with installers",
            setup_workdir=both_bundles,
            rules=[{"tool": "gh", "contains": "release view", "stderr": "auth error", "exit_code": 1}],
        )
        try:
            self.assertNotEqual(proc_denied.returncode, 0)
            self.assertEqual([x["cmd"] for x in calls_denied], ["gh release view v0.6.3"])
        finally:
            tmp_denied.cleanup()

        # Only an absent release can fall through to creation.
        proc_create, calls_create, work_create, tmp_create = self._run_step(
            "Create or update GitHub Release with installers",
            setup_workdir=both_bundles,
            rules=[
                {"tool": "gh", "contains": "release view", "stderr": "release not found", "exit_code": 1},
                {"tool": "gh", "contains": "release create", "exit_code": 0},
            ],
        )
        try:
            self.assertEqual(proc_create.returncode, 0, proc_create.stdout + proc_create.stderr)
            self.assertEqual(len(calls_create), 2)
            self.assertIn("release view v0.6.3", calls_create[0]["cmd"])
            self.assertIn("release create v0.6.3", calls_create[1]["cmd"])
            self.assertIn("KnowNexus_0.6.3_x64_en-US.msi", calls_create[1]["cmd"])
            self.assertIn("KnowNexus_0.6.3_x64-setup.exe", calls_create[1]["cmd"])
            self.assertIn("SHA256SUMS.txt", calls_create[1]["cmd"])

            sums = (work_create / "SHA256SUMS.txt").read_text(encoding="ascii").splitlines()
            self.assertEqual(
                sums,
                [
                    f"{hashlib.sha256(msi_bytes).hexdigest()}  KnowNexus_0.6.3_x64_en-US.msi",
                    f"{hashlib.sha256(nsis_bytes).hexdigest()}  KnowNexus_0.6.3_x64-setup.exe",
                ],
            )
        finally:
            tmp_create.cleanup()

        # Case 2: existing release -> gh release upload fails -> MUST block gh release edit!
        proc_up_fail, calls_up_fail, _, tmp_up_fail = self._run_step(
            "Create or update GitHub Release with installers",
            setup_workdir=both_bundles,
            rules=[
                {"tool": "gh", "contains": "release view", "exit_code": 0},
                {"tool": "gh", "contains": "release upload", "stderr": "upload 500", "exit_code": 1},
                {"tool": "gh", "contains": "release edit", "exit_code": 0},
            ],
        )
        try:
            self.assertNotEqual(proc_up_fail.returncode, 0)
            self.assertEqual(len(calls_up_fail), 2)
            self.assertIn("release view v0.6.3", calls_up_fail[0]["cmd"])
            self.assertIn("release upload v0.6.3", calls_up_fail[1]["cmd"])
            self.assertFalse(any("release edit" in c["cmd"] for c in calls_up_fail))
        finally:
            tmp_up_fail.cleanup()

        # Case 3: existing release -> upload succeeds, edit fails -> step fails non-zero.
        proc_ed_fail, calls_ed_fail, _, tmp_ed_fail = self._run_step(
            "Create or update GitHub Release with installers",
            setup_workdir=both_bundles,
            rules=[
                {"tool": "gh", "contains": "release view", "exit_code": 0},
                {"tool": "gh", "contains": "release upload", "exit_code": 0},
                {"tool": "gh", "contains": "release edit", "stderr": "edit failed", "exit_code": 1},
            ],
        )
        try:
            self.assertNotEqual(proc_ed_fail.returncode, 0)
            self.assertEqual(len(calls_ed_fail), 3)
            self.assertIn("release edit v0.6.3", calls_ed_fail[2]["cmd"])
        finally:
            tmp_ed_fail.cleanup()

        # Case 4: existing release -> upload & edit both succeed -> exits 0.
        proc_ok, calls_ok, _, tmp_ok = self._run_step(
            "Create or update GitHub Release with installers",
            setup_workdir=both_bundles,
            rules=[
                {"tool": "gh", "contains": "release view", "exit_code": 0},
                {"tool": "gh", "contains": "release upload", "exit_code": 0},
                {"tool": "gh", "contains": "release edit", "exit_code": 0},
            ],
        )
        try:
            self.assertEqual(proc_ok.returncode, 0, proc_ok.stdout + proc_ok.stderr)
            self.assertEqual(len(calls_ok), 3)
            self.assertIn("release upload v0.6.3", calls_ok[1]["cmd"])
            self.assertIn("release edit v0.6.3", calls_ok[2]["cmd"])
        finally:
            tmp_ok.cleanup()

    def test_prepare_bilingual_release_notes_generates_file_and_rejects_empty_tag(self) -> None:
        proc_ok, _, work_ok, tmp_ok = self._run_step(
            "Prepare bilingual release notes",
            tag="v0.6.3",
        )
        try:
            self.assertEqual(proc_ok.returncode, 0, proc_ok.stdout + proc_ok.stderr)
            notes = (work_ok / "release_notes.md").read_text(encoding="utf-8-sig")
            self.assertIn("## KnowNexus Desktop v0.6.3", notes)
            self.assertIn("简体中文更新亮点", notes)
            self.assertIn("English Highlights", notes)
            self.assertIn("SHA256SUMS.txt", notes)
        finally:
            tmp_ok.cleanup()

        proc_empty, _, _, tmp_empty = self._run_step(
            "Prepare bilingual release notes",
            tag="",
        )
        try:
            self.assertNotEqual(proc_empty.returncode, 0)
            self.assertIn("Release tag is empty", proc_empty.stdout + proc_empty.stderr)
        finally:
            tmp_empty.cleanup()


if __name__ == "__main__":
    unittest.main()
