"""联合备份 HTTP API：创建、列表、校验与路径安全（全部使用临时目录 + 临时数据库）。"""

from __future__ import annotations

import hashlib
import json
import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest import mock

# 在导入 app 之前把数据库指向临时路径，避免默认配置触碰仓库 data/ 或用户 AppData。
_IMPORT_SCOPE = tempfile.TemporaryDirectory(prefix="knownexus-backup-api-import-")
os.environ["DATABASE_PATH"] = str(Path(_IMPORT_SCOPE.name) / "bootstrap.db")
os.environ["KNOWNEXUS_BACKUP_DIR"] = str(Path(_IMPORT_SCOPE.name) / "bootstrap-backups")

from fastapi import FastAPI, Request  # noqa: E402
from fastapi.encoders import jsonable_encoder  # noqa: E402
from fastapi.exceptions import RequestValidationError  # noqa: E402
from fastapi.responses import JSONResponse  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.config import PROJECT_ROOT, config  # noqa: E402
from app.memory.database import init_db  # noqa: E402
from app.services.source_backup import (  # noqa: E402
    resolve_backup_dir,
    verify_backup,
)
from app.services.source_storage import persist_source  # noqa: E402
from app.web.routers.backup import _safe_backup_path  # noqa: E402
from app.web.routers.backup import router as backup_router  # noqa: E402
from app.web.routers.common import ApiError  # noqa: E402


def _build_test_app() -> FastAPI:
    """只装配备份路由与 server.py 同款错误包，便于在路由接入 __init__ 前独立测试。"""
    app = FastAPI()

    @app.exception_handler(ApiError)
    async def api_error_handler(request: Request, exc: ApiError):
        return JSONResponse(
            status_code=exc.status,
            content={"ok": False, "data": None, "error": exc.message},
        )

    @app.exception_handler(RequestValidationError)
    async def validation_error_handler(request: Request, exc: RequestValidationError):
        return JSONResponse(
            status_code=422,
            content={
                "ok": False,
                "data": None,
                "error": "请求参数不合法",
                "detail": jsonable_encoder(exc.errors()),
            },
        )

    app.include_router(backup_router, prefix="/api/v1")
    return app


_TEST_APP = _build_test_app()


def tearDownModule():
    _IMPORT_SCOPE.cleanup()


def _create_link_like(link: Path, target: Path) -> bool:
    """创建符号链接；Windows 无符号链接权限时退回目录联接以保证安全用例可执行。"""
    try:
        os.symlink(target, link, target_is_directory=True)
        return True
    except (OSError, NotImplementedError):
        pass
    if os.name != "nt":
        return False
    try:
        completed = subprocess.run(
            ["cmd", "/c", "mklink", "/J", str(link), str(target)],
            capture_output=True,
            text=True,
            check=False,
        )
    except OSError:
        return False
    return completed.returncode == 0 and link.exists()


class BackupDirectoryResolutionTests(unittest.TestCase):
    def test_backup_dir_prefers_env_and_falls_back_to_repo_data_backups(self):
        with mock.patch.dict(
            os.environ, {"KNOWNEXUS_BACKUP_DIR": str(PROJECT_ROOT / "tmp-env-backups")}
        ):
            self.assertEqual(
                resolve_backup_dir(), (PROJECT_ROOT / "tmp-env-backups").resolve()
            )
        # 空环境变量视为未配置：开发态回退到 <repo>/data/backups；仅断言路径，不创建目录。
        with mock.patch.dict(os.environ, {"KNOWNEXUS_BACKUP_DIR": ""}):
            self.assertEqual(resolve_backup_dir(), PROJECT_ROOT / "data" / "backups")


class BackupApiTestCase(unittest.TestCase):
    def setUp(self):
        self._temporary = tempfile.TemporaryDirectory(prefix="knownexus-backup-api-")
        self.addCleanup(self._temporary.cleanup)
        self.root = Path(self._temporary.name)
        self.data_dir = self.root / "data"
        self.data_dir.mkdir()
        self.backup_root = self.root / "backups"

        previous_database_path = config.DATABASE_PATH
        self.addCleanup(setattr, config, "DATABASE_PATH", previous_database_path)
        config.DATABASE_PATH = str(self.data_dir / "learning_agent.db")
        environment = mock.patch.dict(
            os.environ, {"KNOWNEXUS_BACKUP_DIR": str(self.backup_root)}
        )
        environment.start()
        self.addCleanup(environment.stop)

        init_db()
        self.client = TestClient(_TEST_APP)
        self.addCleanup(self.client.close)
        self._persist_fixture_source()

    def _persist_fixture_source(self):
        self.original_bytes = b"backup api fixture source bytes\x00"
        stored = persist_source(
            source_type="upload",
            source_name="backup-api-fixture",
            title="备份接口夹具",
            content="备份接口正文片段",
            raw=self.original_bytes,
            original_filename="fixture.txt",
            mime_type="text/plain",
        )
        self.fixture_version = stored["version"]

    def _create_backup(self, label: str | None = None) -> dict:
        payload = {} if label is None else {"label": label}
        response = self.client.post("/api/v1/system/backup", json=payload)
        self.assertEqual(response.status_code, 200, response.text)
        body = response.json()
        self.assertTrue(body["ok"])
        self.assertIsNone(body["error"])
        return body["data"]

    # ---- 创建 ----

    def test_create_returns_contract_and_writes_joint_backup_outside_data_dir(self):
        data = self._create_backup(label="每日备份")

        for key in (
            "id",
            "path",
            "created_at",
            "database_bytes",
            "object_count",
            "manifest_sha256",
        ):
            self.assertIn(key, data)
        self.assertRegex(data["id"], r"^backup-\d{8}T\d{6}Z-[0-9a-f]{8}$")
        self.assertRegex(data["manifest_sha256"], r"^[0-9a-f]{64}$")
        self.assertGreater(data["database_bytes"], 0)
        self.assertEqual(data["object_count"], 1)

        backup_path = Path(data["path"])
        self.assertTrue(backup_path.is_dir())
        self.assertEqual(backup_path.parent, self.backup_root.resolve())
        # 备份目录独立于数据目录：恢复替换数据目录时不会连带丢失备份历史。
        self.assertFalse(backup_path.is_relative_to(self.data_dir.resolve()))

        manifest = json.loads(
            (backup_path / "manifest.json").read_text(encoding="utf-8")
        )
        self.assertEqual(manifest["schema_version"], 1)
        self.assertEqual(manifest["created_at"], data["created_at"])
        self.assertEqual(manifest["label"], "每日备份")
        self.assertEqual(len(manifest["objects"]), 1)
        database_file = backup_path / manifest["database_name"]
        self.assertEqual(
            hashlib.sha256(database_file.read_bytes()).hexdigest(),
            manifest["database_sha256"],
        )
        self.assertEqual(
            hashlib.sha256(
                (backup_path / "manifest.json").read_bytes()
            ).hexdigest(),
            data["manifest_sha256"],
        )

        # 在线创建不能破坏源数据：数据库与原件仍可正常读取且字节未变。
        self.assertTrue((self.data_dir / "learning_agent.db").is_file())
        source_object = (
            self.data_dir / "source_objects" / self.fixture_version["object_key"]
        )
        self.assertTrue(source_object.is_file())
        self.assertEqual(source_object.read_bytes(), self.original_bytes)

    def test_create_accepts_missing_body_and_normalizes_blank_label(self):
        response = self.client.post("/api/v1/system/backup")
        self.assertEqual(response.status_code, 200, response.text)
        self.assertIsNone(response.json()["data"]["label"])

        blank = self.client.post("/api/v1/system/backup", json={"label": "   "})
        self.assertEqual(blank.status_code, 200, blank.text)
        self.assertIsNone(blank.json()["data"]["label"])

    def test_create_rejects_overlong_or_control_char_label(self):
        for label in ("x" * 121, "bad\nlabel", "bad\x00label"):
            response = self.client.post("/api/v1/system/backup", json={"label": label})
            self.assertEqual(response.status_code, 400, label)
            body = response.json()
            self.assertFalse(body["ok"])
            self.assertIsNone(body["data"])

    # ---- 列表 ----

    def test_list_reports_backups_with_size_time_and_unique_ids(self):
        empty = self.client.get("/api/v1/system/backups")
        self.assertEqual(empty.status_code, 200)
        self.assertEqual(empty.json()["data"], [])

        first = self._create_backup()
        second = self._create_backup(label="第二次备份")
        self.assertNotEqual(first["id"], second["id"])

        # 非备份目录与隐藏暂存目录不应出现在列表中。
        (self.backup_root / "not-a-backup").mkdir()
        (self.backup_root / ".hidden-staging").mkdir()

        response = self.client.get("/api/v1/system/backups")
        self.assertEqual(response.status_code, 200)
        items = response.json()["data"]
        self.assertEqual({item["id"] for item in items}, {first["id"], second["id"]})

        by_id = {item["id"]: item for item in items}
        for item in items:
            self.assertGreater(item["size_bytes"], 0)
            self.assertIsInstance(item["created_at"], str)
            self.assertIsNone(item["verified_at"])
            self.assertEqual(item["path"], str(self.backup_root.resolve() / item["id"]))
        self.assertEqual(by_id[second["id"]]["label"], "第二次备份")
        self.assertIsNone(by_id[first["id"]]["label"])
        self.assertEqual(by_id[first["id"]]["object_count"], 1)
        self.assertGreaterEqual(
            by_id[first["id"]]["size_bytes"], first["database_bytes"]
        )
        self.assertGreater(by_id[first["id"]]["created_at"], "")
        self.assertEqual(len(by_id[first["id"]]["created_at"]), 25)  # ISO-8601 + 时区

    # ---- 校验 ----

    def test_verify_accepts_intact_backup(self):
        created = self._create_backup()
        response = self.client.post(
            f"/api/v1/system/backups/{created['id']}/verify"
        )
        self.assertEqual(response.status_code, 200, response.text)
        envelope = response.json()
        self.assertTrue(envelope["ok"])
        report = envelope["data"]
        self.assertTrue(report["ok"])
        self.assertEqual(report["errors"], [])
        self.assertEqual(report["object_count"], 1)
        self.assertEqual(report["checked_files"], 2)  # 数据库 + 1 个原件对象
        self.assertGreater(report["database_bytes"], 0)
        self.assertEqual(report["manifest_sha256"], created["manifest_sha256"])
        self.assertEqual(report["id"], created["id"])

    def test_verify_rejects_tampered_manifest(self):
        created = self._create_backup()
        backup_path = Path(created["path"])
        manifest_path = backup_path / "manifest.json"
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        original_digest = manifest["objects"][0]["sha256"]
        manifest["objects"][0]["sha256"] = (
            "f" if original_digest[0] != "f" else "0"
        ) + original_digest[1:]
        manifest_path.write_text(
            json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )

        response = self.client.post(
            f"/api/v1/system/backups/{created['id']}/verify"
        )
        self.assertEqual(response.status_code, 200, response.text)
        report = response.json()["data"]
        self.assertFalse(report["ok"])
        self.assertTrue(report["errors"])
        self.assertTrue(
            any("散列与清单不一致" in error or "散列不一致" in error for error in report["errors"]),
            report["errors"],
        )
        # 文件本身仍存在且被完整读取，只是与篡改后的清单不符。
        self.assertEqual(report["checked_files"], 2)
        # 清单文件已变，重新计算出的清单散列不再等于创建时返回值。
        self.assertNotEqual(report["manifest_sha256"], created["manifest_sha256"])

    def test_verify_rejects_tampered_database_and_object_bytes(self):
        created = self._create_backup()
        backup_path = Path(created["path"])
        manifest = json.loads(
            (backup_path / "manifest.json").read_text(encoding="utf-8")
        )

        database_file = backup_path / manifest["database_name"]
        database_file.write_bytes(database_file.read_bytes() + b"damaged")
        response = self.client.post(
            f"/api/v1/system/backups/{created['id']}/verify"
        )
        report = response.json()["data"]
        self.assertFalse(report["ok"])
        self.assertTrue(
            any("数据库散列与清单不一致" in error for error in report["errors"]),
            report["errors"],
        )

        object_file = backup_path / "source_objects" / manifest["objects"][0]["key"]
        object_file.write_bytes(b"tampered object bytes")
        report = self.client.post(
            f"/api/v1/system/backups/{created['id']}/verify"
        ).json()["data"]
        self.assertFalse(report["ok"])
        self.assertTrue(
            any("原件对象" in error and "不一致" in error for error in report["errors"]),
            report["errors"],
        )

    def test_verify_reports_unreadable_manifest_instead_of_raising(self):
        created = self._create_backup()
        (Path(created["path"]) / "manifest.json").write_text(
            "{ definitely not json", encoding="utf-8"
        )
        response = self.client.post(
            f"/api/v1/system/backups/{created['id']}/verify"
        )
        self.assertEqual(response.status_code, 200, response.text)
        report = response.json()["data"]
        self.assertFalse(report["ok"])
        self.assertEqual(report["checked_files"], 0)
        self.assertTrue(any("清单" in error for error in report["errors"]))

    # ---- 路径与 ID 安全 ----

    def test_verify_unknown_id_returns_404(self):
        response = self.client.post(
            "/api/v1/system/backups/backup-20990101T000000Z-deadbeef/verify"
        )
        self.assertEqual(response.status_code, 404)
        body = response.json()
        self.assertFalse(body["ok"])
        self.assertIsNone(body["data"])
        self.assertIn("不存在", body["error"])

    def test_verify_rejects_traversal_and_absolute_ids(self):
        root = self.backup_root
        for bad_id in (
            "..",
            ".",
            "../escape",
            "..\\escape",
            "C:\\Windows",
            "\\\\server\\share",
            "/etc/passwd",
            "nested/../escape",
            "",
        ):
            with self.assertRaises(ApiError, msg=bad_id):
                _safe_backup_path(root, bad_id)

        # 即使构造出越界路径，也必须由 HTTP 层拒绝（4xx），不能返回备份内容。
        for encoded in ("..", "%2e%2e", "..%2fescape", "%2e%2e%2fescape", "C%3A"):
            response = self.client.post(
                f"/api/v1/system/backups/{encoded}/verify"
            )
            self.assertIn(
                response.status_code,
                (400, 403, 404),
                f"{encoded}: {response.status_code}",
            )
            self.assertNotIn("manifest_sha256", response.text)

    def test_verify_rejects_symlinked_backup_directory(self):
        created = self._create_backup()
        link = self.backup_root / "backup-19990101T000000Z-00000000"
        if not _create_link_like(link, Path(created["path"])):
            self.skipTest("当前环境不允许创建符号链接/目录联接，跳过链接越界用例")

        response = self.client.post(f"/api/v1/system/backups/{link.name}/verify")
        self.assertIn(response.status_code, (400, 403), response.text)
        self.assertFalse(response.json()["ok"])
        # 校验接口不允许通过符号链接读取备份内容。
        self.assertNotIn("manifest_sha256", response.text)
        # 列表同样不得把符号链接/目录联接当作可恢复备份。
        listed_ids = {
            item["id"] for item in self.client.get("/api/v1/system/backups").json()["data"]
        }
        self.assertNotIn(link.name, listed_ids)

    def test_verify_persists_verified_at_and_restore_prepare_stages_sibling(self):
        created = self._create_backup(label="待恢复备份")
        secrets_dir = self.data_dir / "secrets"
        secrets_dir.mkdir(exist_ok=True)
        (secrets_dir / "vault.key").write_bytes(b"secret-vault-key-material")

        verify_resp = self.client.post(f"/api/v1/system/backups/{created['id']}/verify")
        self.assertEqual(verify_resp.status_code, 200, verify_resp.text)
        verify_data = verify_resp.json()["data"]
        self.assertTrue(verify_data["ok"])
        self.assertIsInstance(verify_data["verified_at"], str)

        listed = self.client.get("/api/v1/system/backups").json()["data"]
        by_id = {item["id"]: item for item in listed}
        self.assertEqual(by_id[created["id"]]["verified_at"], verify_data["verified_at"])

        prep_resp = self.client.post(
            "/api/v1/system/restore/prepare",
            json={"backup_id": created["id"]},
        )
        self.assertEqual(prep_resp.status_code, 200, prep_resp.text)
        prep_data = prep_resp.json()["data"]
        staging = Path(prep_data["staging"])
        self.assertTrue(staging.is_dir())
        self.assertEqual(staging.parent, self.data_dir.parent.resolve())
        self.assertFalse(staging.is_relative_to(self.data_dir.resolve()))
        self.assertTrue((staging / "learning_agent.db").is_file())
        self.assertTrue((staging / "secrets" / "vault.key").is_file())
        self.assertEqual(prep_data["files"], 2)

        status_resp = self.client.get("/api/v1/system/restore/status")
        self.assertEqual(status_resp.status_code, 200)
        self.assertEqual(status_resp.json()["data"]["phase"], "staged")

    def test_restore_prepare_rejects_tampered_backup(self):
        created = self._create_backup()
        backup_path = Path(created["path"])
        manifest = json.loads((backup_path / "manifest.json").read_text(encoding="utf-8"))
        db_file = backup_path / manifest["database_name"]
        db_file.write_bytes(db_file.read_bytes() + b"corrupted")

        prep_resp = self.client.post(
            "/api/v1/system/restore/prepare",
            json={"backup_id": created["id"]},
        )
        self.assertEqual(prep_resp.status_code, 400, prep_resp.text)
        self.assertFalse(prep_resp.json()["ok"])


class BackupServiceVerifyTests(unittest.TestCase):
    def test_verify_helper_reports_errors_for_missing_directory(self):
        with tempfile.TemporaryDirectory(prefix="knownexus-backup-verify-") as temporary:
            report = verify_backup(Path(temporary) / "does-not-exist")
        self.assertFalse(report["ok"])
        self.assertTrue(report["errors"])
        self.assertEqual(report["checked_files"], 0)


if __name__ == "__main__":
    unittest.main()
