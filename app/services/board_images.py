"""Content-addressed images with a recoverable write boundary for board transactions."""
from __future__ import annotations

from contextlib import contextmanager, closing
import hashlib
import logging
import os
from pathlib import Path
import re
import secrets

from app.config import config
from app.memory import database
from app.services.action_history import ActionConflict

log = logging.getLogger(__name__)
MAX_BYTES = 15 * 1024 * 1024
ID = re.compile(r"[a-f0-9]{64}\.(?:png|jpe?g|gif|webp)")
_STAGE = re.compile(r"[a-f0-9]{24}-(.+)\.part")


def image_extension(raw: bytes) -> str | None:
    for signature, ext in ((b"\x89PNG\r\n\x1a\n", ".png"), (b"\xff\xd8\xff", ".jpg"),
                           (b"GIF87a", ".gif"), (b"GIF89a", ".gif")):
        if raw.startswith(signature):
            return ext
    if raw[:4] == b"RIFF" and raw[8:12] == b"WEBP":
        return ".webp"
    return None


def _dir(name, create=False):
    root = Path(config.DATABASE_PATH).parent / name
    if root.is_symlink() or root.is_junction():
        raise OSError("附件目录不能是链接")
    if create:
        root.mkdir(exist_ok=True, parents=True)
    return root


def read_attachment(name):
    if not ID.fullmatch(name):
        raise ValueError("无效附件")
    path = _dir("note_attachments") / name
    if path.is_symlink() or not path.is_file() or path.stat().st_size > MAX_BYTES:
        raise ValueError("附件已失效")
    raw = path.read_bytes()
    if hashlib.sha256(raw).hexdigest() != name.split(".")[0]:
        raise ValueError("附件校验失败")
    return raw


def _referenced(conn, name):
    # Include soft-deleted content: the user can restore it.
    return any(conn.execute(f"SELECT 1 FROM {table} WHERE instr({col},?) LIMIT 1", (name,)).fetchone()
               for table, col in (("board_overlays", "payload_json"), ("standalone_notes", "content"),
                                  ("source_versions", "parsed_content")))


def _clean(conn, path):
    m = _STAGE.fullmatch(path.name)
    if not m or not ID.fullmatch(m[1]) or path.is_symlink() or not path.is_file():
        return
    target = _dir("note_attachments") / m[1]
    # A surviving hard link proves this transaction actually created the target.
    # Never delete an earlier copy merely because its bytes have the same digest.
    if target.is_file() and not target.is_symlink() and path.samefile(target) and not _referenced(conn, m[1]):
        target.unlink()
    path.unlink(missing_ok=True)


def recover():
    with database.storage_lock:
        root = _dir(".board-image-staging")
        if root.is_dir():
            with database.write_transaction() as conn:
                for path in root.glob("*.part"):
                    _clean(conn, path)


class Images:
    def __init__(self):
        self.files = {}

    def stage(self, raw):
        if not 0 < len(raw) <= MAX_BYTES:
            raise ActionConflict("原图为空或超过 15 MB。")
        ext = image_extension(raw)
        if not ext:
            raise ActionConflict("该图像格式不支持，未提交。")
        name = hashlib.sha256(raw).hexdigest() + ext
        if name not in self.files:
            path = _dir(".board-image-staging", True) / f"{secrets.token_hex(12)}-{name}.part"
            with path.open("xb") as f:
                self.files[name] = path
                f.write(raw)
                f.flush()
                os.fsync(f.fileno())
        return "/api/v1/workspace/attachments/" + name

    def publish(self):
        for name, path in self.files.items():
            target = _dir("note_attachments", True) / name
            try:
                os.link(path, target)
            except FileExistsError:
                try:
                    read_attachment(name)
                except (ValueError, OSError) as exc:
                    raise ActionConflict("同名附件已损坏，未覆盖原文件。") from exc
            except OSError as exc:
                raise ActionConflict("附件目录不可写或不支持硬链接，未提交。") from exc

    def finish(self, committed):
        if committed:
            for path in self.files.values():
                path.unlink(missing_ok=True)
        elif self.files:
            with database.write_transaction() as conn:
                for path in self.files.values():
                    _clean(conn, path)


@contextmanager
def card_transaction(workspace, changes):
    from app.services import agent_assets

    handles = {c.asset_id for c in changes if c.op == "add_asset"}
    if not handles:
        with workspace.task.transaction() as conn:
            yield conn, {}
        return
    images = Images()
    committed = False
    with database.storage_lock:
        try:
            workspace.task.check_storage()
            workspace.task.active()
            with closing(database.get_connection()) as conn:
                prepared = agent_assets.prepare(conn, workspace, handles, images)
            with workspace.task.transaction() as conn:
                agent_assets.verify(conn, workspace, prepared)
                images.publish()
                yield conn, prepared
            committed = True
        finally:
            # A cleanup failure must not mask a committed receipt or the original error.
            try:
                images.finish(committed)
            except Exception:
                log.exception("本次附件清理未完成，将在下次启动时核对")
