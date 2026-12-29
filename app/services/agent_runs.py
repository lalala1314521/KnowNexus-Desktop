"""Durable task identity and commit fence. Never hold a database lock during inference."""
from __future__ import annotations

import time
from contextlib import contextmanager

from app.config import config
from app.memory import database, generation_runtime
from app.services.action_history import ActionConflict, fingerprint
from app.services.jobs import JobCancelled

_OWNER = generation_runtime.new_runtime_id()


class Task:
    def __init__(self, task_id, request_id, thread, question, amendments, scope, active, storage):
        self.id = task_id
        self.request = request_id
        self.thread = thread
        self.revision = len(amendments)
        self.hashes = [fingerprint([question, scope, amendments[:i]]) for i in range(self.revision + 1)]
        self.instruction = amendments[-1] if amendments else question
        self.active = active
        self.storage = storage
        self.epoch = fingerprint(storage)
        self.receipts = []
        self.replayed = False

    def check_storage(self):
        if not self.storage[1] or database.storage_identity() != self.storage:
            raise ActionConflict("资料库已切换或恢复，请在当前库重新发起任务。")

    @contextmanager
    def transaction(self):
        with database.storage_lock:
            self.check_storage()
            self.active()
            with database.write_transaction() as conn:
                row = conn.execute("SELECT * FROM agent_runs WHERE request_id=?", (self.request,)).fetchone()
                if (not row or row["state"] != "active" or row["owner"] != _OWNER
                        or row["db_epoch"] != self.epoch or row["task_id"] != self.id):
                    raise ActionConflict("此任务已被替代，未执行操作。")
                yield conn
                if not config.AGENT_WRITES or not config.AGENT_ENABLED:
                    raise ActionConflict("助手写入已停用。")
                self.check_storage()
                self.active()

    def start(self):
        with database.storage_lock:
            self.check_storage()
            with database.write_transaction() as conn:
                self.active()
                prior = conn.execute(
                    "SELECT * FROM agent_runs WHERE task_id=? ORDER BY revision DESC,rowid DESC LIMIT 1",
                    (self.id,),
                ).fetchone()
                if prior and (prior["thread_id"] != self.thread or prior["revision"] > self.revision
                              or prior["goal_hash"] != self.hashes[prior["revision"]]):
                    raise ActionConflict("任务已更新或不属于本次请求，请刷新会话。")
                if conn.execute("SELECT 1 FROM agent_runs WHERE request_id=?", (self.request,)).fetchone():
                    raise ActionConflict("该请求已处理，请在操作记录中核对。")
                old = conn.execute("SELECT * FROM agent_runs WHERE thread_id=? AND state='active'",
                                   (self.thread,)).fetchone()
                if old:
                    replaced = old["task_id"] == self.id and old["revision"] < self.revision
                    if not (old["owner"] == _OWNER and (replaced or old["db_epoch"] != self.epoch)
                            or generation_runtime.confirmed_exit(old["owner"])):
                        raise ActionConflict("会话仍有执行中的操作。")
                    conn.execute("UPDATE agent_runs SET state='interrupted' WHERE request_id=?", (old["request_id"],))
                conn.execute("""INSERT INTO agent_runs
                    (request_id,task_id,thread_id,owner,db_epoch,revision,goal_hash,state,started_at)
                    VALUES (?,?,?,?,?,?,?,'active',?)""",
                    (self.request, self.id, self.thread, _OWNER, self.epoch, self.revision,
                     self.hashes[-1], int(time.time() * 1000)))
                self.receipts = [dict(row) for row in conn.execute(
                    """SELECT id,summary,undone_at FROM agent_action_receipts
                       WHERE task_id=? OR undo_request IN (SELECT request_id FROM agent_runs WHERE task_id=?)
                       ORDER BY rowid""", (self.id, self.id))]
                self.replayed = bool(self.receipts and prior and prior["revision"] == self.revision)

    @contextmanager
    def session(self):
        self.start()
        state = "interrupted"
        try:
            yield self
            self.active()
            state = "completed"
        except JobCancelled:
            state = "cancelled"
            raise
        finally:
            with database.storage_lock:
                if self.storage == database.storage_identity():
                    with database.write_transaction() as conn:
                        conn.execute("""UPDATE agent_runs SET state=?
                            WHERE request_id=? AND owner=? AND state='active'""",
                            (state, self.request, _OWNER))

    def report(self):
        return [{"id": r["id"], "summary": r["summary"], "undone": r.get("undone_at") is not None}
                for r in self.receipts]
