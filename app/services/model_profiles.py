"""Local model selection and encrypted user-added credentials."""

from __future__ import annotations

import os
import threading
import uuid
from contextlib import contextmanager
from collections.abc import Iterator
import sqlite3
from pathlib import Path
from urllib.parse import urlsplit

from cryptography.fernet import Fernet, InvalidToken

from app.config import PROJECT_ROOT, config, resolve_data_dir, resolve_vault_key_path
from app.memory.database import get_connection, init_db


_vault_lock = threading.Lock()
_ENV_MODELS = (
    ("env:deepseek", "DeepSeek（环境变量）", "deepseek"),
    ("env:moonshot", "Kimi（环境变量）", "moonshot"),
)
_ALLOWED_PROVIDERS = {"moonshot", "deepseek", "openai_compatible"}


@contextmanager
def _db() -> Iterator[sqlite3.Connection]:
    conn = get_connection()
    try:
        with conn:
            yield conn
    finally:
        conn.close()


class ModelProfileError(ValueError):
    pass


def _read_vault_key_file(path: Path) -> str:
    try:
        if path.is_symlink() or not path.is_file():
            return ""
        return path.read_text(encoding="utf-8").strip()
    except OSError:
        return ""


def _write_vault_key_file(path: Path, key: str) -> None:
    if path.parent.is_symlink() or path.is_symlink():
        raise ModelProfileError("密钥存储路径不能是符号链接")
    if os.name != "nt":
        path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
        try:
            os.chmod(path.parent, 0o700)
        except OSError:
            pass
    else:
        path.parent.mkdir(parents=True, exist_ok=True)

    tmp_path = path.with_name(f".{path.name}.{uuid.uuid4().hex}.tmp")
    payload = f"{key}\n".encode("ascii")
    try:
        flags = os.O_WRONLY | os.O_CREAT | os.O_EXCL
        if hasattr(os, "O_NOFOLLOW"):
            flags |= os.O_NOFOLLOW
        fd = os.open(str(tmp_path), flags, 0o600)
        try:
            os.write(fd, payload)
            os.fsync(fd)
        finally:
            os.close(fd)
        if os.name != "nt":
            try:
                os.chmod(tmp_path, 0o600)
            except OSError:
                pass
        os.replace(tmp_path, path)
    except Exception:
        try:
            tmp_path.unlink(missing_ok=True)
        except OSError:
            pass
        raise


def _fernet(*, create_if_missing: bool = False, replacing_profile_id: str | None = None) -> Fernet:
    with _vault_lock:
        key = config.MODEL_VAULT_KEY or os.getenv("MODEL_VAULT_KEY", "")
        vault_path = resolve_vault_key_path()
        if not key:
            key = _read_vault_key_file(vault_path)
            if key:
                config.MODEL_VAULT_KEY = key
        if not key:
            if not create_if_missing:
                raise ModelProfileError("MODEL_VAULT_KEY 缺失，无法解密已保存密钥；请恢复原密钥")
            _profiles, _selection, stored = _read_profile_state()
            stored_ids = set(stored)
            can_replace_single_profile = (
                replacing_profile_id is not None and stored_ids == {replacing_profile_id}
            )
            if stored_ids and not can_replace_single_profile:
                raise ModelProfileError(
                    "MODEL_VAULT_KEY 缺失，现有配置仍有加密密钥；请恢复原密钥后再添加或更换密钥"
                )
            # The vault key is created only for an explicit credential write.
            key = Fernet.generate_key().decode("ascii")
            if resolve_data_dir() is not None:
                _write_vault_key_file(vault_path, key)
            else:
                env_path = PROJECT_ROOT / ".env"
                try:
                    with env_path.open("a", encoding="utf-8") as handle:
                        handle.write(f"\nMODEL_VAULT_KEY={key}\n")
                except OSError:
                    _write_vault_key_file(vault_path, key)
            config.MODEL_VAULT_KEY = key
            os.environ["MODEL_VAULT_KEY"] = key
        try:
            return Fernet(key.encode("ascii"))
        except (ValueError, TypeError) as exc:
            raise ModelProfileError("MODEL_VAULT_KEY 无效，无法读取已加密密钥") from exc


def _env_profiles() -> list[dict]:
    return [
        {
            "id": profile_id,
            "label": label,
            "provider": provider,
            "model": config.MOONSHOT_MODEL if provider == "moonshot" else config.DEEPSEEK_CHAT_MODEL,
            "endpoint_url": None,
            "configured": bool(config.MOONSHOT_API_KEY if provider == "moonshot" else config.DEEPSEEK_API_KEY),
            "source": "environment",
        }
        for profile_id, label, provider in _ENV_MODELS
    ]


def _read_profile_state() -> tuple[list[dict], str | None, dict[str, dict]]:
    """Read model metadata without creating, migrating, or initializing a database."""
    profiles = _env_profiles()
    stored: dict[str, dict] = {}
    selected_id: str | None = None
    db_path = Path(config.DATABASE_PATH)
    if not db_path.is_file():
        return profiles, selected_id, stored

    try:
        conn = sqlite3.connect(f"{db_path.resolve().as_uri()}?mode=ro", uri=True)
        conn.row_factory = sqlite3.Row
        try:
            tables = {
                row["name"]
                for row in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'")
            }
            if "model_profiles" in tables:
                columns = {
                    row["name"] for row in conn.execute("PRAGMA table_info(model_profiles)")
                }
                endpoint_expr = "endpoint_url" if "endpoint_url" in columns else "NULL AS endpoint_url"
                key_expr = "encrypted_key" if "encrypted_key" in columns else "NULL AS encrypted_key"
                order_expr = "created_at, id" if "created_at" in columns else "id"
                rows = conn.execute(
                    f"SELECT id, label, provider, model, {endpoint_expr}, {key_expr} "
                    f"FROM model_profiles ORDER BY {order_expr}"
                ).fetchall()
                for row in rows:
                    item = {
                        "id": row["id"],
                        "label": row["label"],
                        "provider": row["provider"],
                        "model": row["model"],
                        "endpoint_url": row["endpoint_url"],
                        "configured": bool(row["encrypted_key"]),
                        "source": "encrypted",
                    }
                    profiles.append(item)
                    stored[item["id"]] = {**item, "encrypted_key": row["encrypted_key"]}
            if "model_selection" in tables:
                selection = conn.execute(
                    "SELECT profile_id FROM model_selection WHERE id = 1"
                ).fetchone()
                if selection:
                    selected_id = selection["profile_id"]
        finally:
            conn.close()
    except sqlite3.DatabaseError as exc:
        raise ModelProfileError("无法读取模型配置数据库") from exc
    return profiles, selected_id, stored


def _resolve_active_id(profiles: list[dict], selected_id: str | None) -> str:
    if selected_id and any(
        item["id"] == selected_id and item["configured"] for item in profiles
    ):
        return selected_id
    return next((item["id"] for item in profiles if item["configured"]), "")


def list_model_profiles() -> dict:
    profiles, selected_id, _stored = _read_profile_state()
    return {"profiles": profiles, "active_id": _resolve_active_id(profiles, selected_id)}


def _validated_profile_fields(
    label: str, provider: str, model: str, endpoint_url: str | None
) -> tuple[str, str, str, str | None]:
    if provider not in _ALLOWED_PROVIDERS:
        raise ModelProfileError("不支持的模型供应商")
    label, model = label.strip(), model.strip()
    if not label or not model:
        raise ModelProfileError("名称和模型标识不能为空")
    endpoint_url = (endpoint_url or "").strip().rstrip("/") or None
    if provider == "openai_compatible":
        try:
            parsed = urlsplit(endpoint_url or "")
            local_http = parsed.scheme == "http" and parsed.hostname in {"localhost", "127.0.0.1", "::1"}
            if (
                not parsed.hostname
                or parsed.scheme != "https" and not local_http
                or parsed.username
                or parsed.password
                or parsed.query
                or parsed.fragment
            ):
                raise ValueError
        except ValueError:
            raise ModelProfileError(
                "兼容接口地址必须是 HTTPS；本机调试可用 localhost HTTP，且不能带密钥、查询参数或片段"
            ) from None
    elif endpoint_url:
        raise ModelProfileError("只有 OpenAI 兼容接口需要填写自定义地址")
    return label, provider, model, endpoint_url


def _public_profile(
    profile_id: str,
    label: str,
    provider: str,
    model: str,
    endpoint_url: str | None,
) -> dict:
    return {
        "id": profile_id,
        "label": label,
        "provider": provider,
        "model": model,
        "endpoint_url": endpoint_url,
        "configured": True,
        "source": "encrypted",
    }


def add_model_profile(label: str, provider: str, model: str, api_key: str, endpoint_url: str | None = None) -> dict:
    label, provider, model, endpoint_url = _validated_profile_fields(
        label, provider, model, endpoint_url
    )
    api_key = api_key.strip()
    if not api_key:
        raise ModelProfileError("名称、模型标识和密钥不能为空")
    profile_id = uuid.uuid4().hex
    encrypted = _fernet(create_if_missing=True).encrypt(api_key.encode("utf-8")).decode("ascii")
    init_db()
    with _db() as conn:
        conn.execute(
            "INSERT INTO model_profiles (id, label, provider, model, endpoint_url, encrypted_key) VALUES (?, ?, ?, ?, ?, ?)",
            (profile_id, label, provider, model, endpoint_url, encrypted),
        )
    return _public_profile(profile_id, label, provider, model, endpoint_url)


def update_model_profile(
    profile_id: str,
    label: str,
    provider: str,
    model: str,
    endpoint_url: str | None = None,
    api_key: str | None = None,
) -> dict:
    if profile_id.startswith("env:"):
        raise ModelProfileError("环境变量配置为只读")
    _profiles, _selected_id, stored = _read_profile_state()
    if profile_id not in stored:
        raise ModelProfileError("模型配置不存在")
    label, provider, model, endpoint_url = _validated_profile_fields(
        label, provider, model, endpoint_url
    )
    api_key = (api_key or "").strip()
    encrypted = None
    if api_key:
        encrypted = _fernet(
            create_if_missing=True, replacing_profile_id=profile_id
        ).encrypt(api_key.encode("utf-8")).decode("ascii")
    with _db() as conn:
        if encrypted is None:
            changed = conn.execute(
                "UPDATE model_profiles SET label = ?, provider = ?, model = ?, endpoint_url = ? WHERE id = ?",
                (label, provider, model, endpoint_url, profile_id),
            ).rowcount
        else:
            changed = conn.execute(
                "UPDATE model_profiles SET label = ?, provider = ?, model = ?, endpoint_url = ?, encrypted_key = ? WHERE id = ?",
                (label, provider, model, endpoint_url, encrypted, profile_id),
            ).rowcount
    if not changed:
        raise ModelProfileError("模型配置不存在")
    return _public_profile(profile_id, label, provider, model, endpoint_url)


def replace_model_key(profile_id: str, api_key: str) -> None:
    if profile_id.startswith("env:"):
        raise ModelProfileError("环境变量密钥请在服务端 .env 中修改")
    api_key = api_key.strip()
    if not api_key:
        raise ModelProfileError("密钥不能为空")
    _profiles, _selected_id, stored = _read_profile_state()
    if profile_id not in stored:
        raise ModelProfileError("模型配置不存在")
    encrypted = _fernet(
        create_if_missing=True, replacing_profile_id=profile_id
    ).encrypt(api_key.encode("utf-8")).decode("ascii")
    with _db() as conn:
        changed = conn.execute(
            "UPDATE model_profiles SET encrypted_key = ? WHERE id = ?", (encrypted, profile_id)
        ).rowcount
    if not changed:
        raise ModelProfileError("模型配置不存在")


def select_model_profile(profile_id: str) -> None:
    init_db()
    profiles, _selected_id, _stored = _read_profile_state()
    if not any(item["id"] == profile_id and item["configured"] for item in profiles):
        raise ModelProfileError("模型不存在或没有可用密钥")
    with _db() as conn:
        conn.execute(
            "INSERT INTO model_selection (id, profile_id) VALUES (1, ?) "
            "ON CONFLICT(id) DO UPDATE SET profile_id = excluded.profile_id", (profile_id,)
        )


def delete_model_profile(profile_id: str) -> str:
    if profile_id.startswith("env:"):
        raise ModelProfileError("环境变量配置请在服务端 .env 中删除")
    _profiles, _selected_id, stored = _read_profile_state()
    if profile_id not in stored:
        raise ModelProfileError("模型配置不存在")
    with _db() as conn:
        changed = conn.execute("DELETE FROM model_profiles WHERE id = ?", (profile_id,)).rowcount
        if not changed:
            raise ModelProfileError("模型配置不存在")
        conn.execute("DELETE FROM model_selection WHERE id = 1 AND profile_id = ?", (profile_id,))
    return list_model_profiles()["active_id"]


def active_model_configuration() -> tuple[str, str, str, str | None]:
    profiles, selected_id, stored = _read_profile_state()
    active_id = _resolve_active_id(profiles, selected_id)
    if not active_id:
        raise ModelProfileError("未配置可用模型")
    if active_id in stored:
        custom = stored[active_id]
        encrypted_key = custom.get("encrypted_key")
        if not encrypted_key:
            raise ModelProfileError("模型密钥缺失，请重新配置该模型")
        try:
            key = _fernet().decrypt(encrypted_key.encode("ascii")).decode("utf-8")
        except (InvalidToken, UnicodeError, AttributeError) as exc:
            raise ModelProfileError("密钥无法解密，请恢复 MODEL_VAULT_KEY 或重新添加模型") from exc
        return custom["provider"], custom["model"], key, custom["endpoint_url"]
    env = next((item for item in profiles if item["id"] == active_id), None)
    if env is None:
        raise ModelProfileError("模型配置不存在")
    if env["provider"] == "moonshot":
        return "moonshot", config.MOONSHOT_MODEL, config.MOONSHOT_API_KEY, None
    return "deepseek", config.DEEPSEEK_CHAT_MODEL, config.DEEPSEEK_API_KEY, None


def active_model_credentials() -> tuple[str, str, str]:
    """Credential tuple kept stable for integrations that inspect provider/model/key."""
    provider, model, key, _endpoint = active_model_configuration()
    return provider, model, key


def model_available() -> bool:
    try:
        return bool(active_model_configuration()[2])
    except ModelProfileError:
        return False
