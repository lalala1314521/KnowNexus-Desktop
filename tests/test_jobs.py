"""可取消、可超时后台任务的生命周期测试。"""

import threading
import time
import unittest

from app.services.jobs import ensure_job_active, retry_job, start_job


class JobsTestCase(unittest.TestCase):
    def _wait_for_terminal(self, job_id, timeout=2.0):
        from app.services import jobs

        deadline = time.time() + timeout
        snapshot = jobs.get_job(job_id)
        while snapshot and snapshot["status"] in {"running", "pending"} and time.time() < deadline:
            time.sleep(0.005)
            snapshot = jobs.get_job(job_id)
        self.assertIsNotNone(snapshot)
        self.assertIn(snapshot["status"], {"done", "error", "cancelled", "timeout"})
        return snapshot

    def test_cancel_and_retry(self):
        release = threading.Event()

        def runner(job):
            while not release.is_set():
                ensure_job_active(job)
                time.sleep(0.005)
            return {"ok": True}

        from app.services import jobs

        job_id = start_job(runner, title="测试任务", timeout_seconds=1)
        cancelled = jobs.cancel_job(job_id)
        self.assertEqual(cancelled["stage"], "正在取消…")

        for _ in range(100):
            snapshot = jobs.get_job(job_id)
            if snapshot["status"] == "cancelled":
                break
            time.sleep(0.01)
        self.assertEqual(jobs.get_job(job_id)["status"], "cancelled")

        release.set()
        retry_id = retry_job(job_id)
        self.assertIsNotNone(retry_id)
        for _ in range(100):
            retry_snapshot = jobs.get_job(retry_id)
            if retry_snapshot["status"] == "done":
                break
            time.sleep(0.01)
        self.assertEqual(jobs.get_job(retry_id)["status"], "done")
        self.assertEqual(jobs.get_job(retry_id)["attempt"], 2)

    def test_timeout_becomes_terminal_and_retry_gets_a_new_attempt(self):
        def runner(job):
            while True:
                ensure_job_active(job)
                time.sleep(0.005)

        from app.services import jobs

        first_id = start_job(runner, title="超时任务", timeout_seconds=0.025)
        first = self._wait_for_terminal(first_id)
        self.assertEqual(first["status"], "timeout")
        self.assertEqual(first["error"], "任务超过允许处理时间")

        retry_id = retry_job(first_id)
        self.assertNotEqual(retry_id, first_id)
        second = self._wait_for_terminal(retry_id)
        self.assertEqual(second["status"], "timeout")
        self.assertEqual(second["attempt"], 2)
        self.assertEqual(second["retry_of"], first_id)

    def test_cancel_at_result_boundary_does_not_publish_stale_result(self):
        entered = threading.Event()
        release = threading.Event()

        def runner(_job):
            entered.set()
            release.wait(timeout=2)
            return {"answer": "不得提交的旧结果"}

        from app.services import jobs

        job_id = start_job(runner, title="提交边界竞态", timeout_seconds=1)
        self.assertTrue(entered.wait(timeout=1))
        jobs.cancel_job(job_id)
        release.set()

        final = self._wait_for_terminal(job_id)
        self.assertEqual(final["status"], "cancelled")
        self.assertIsNone(final["result"])


if __name__ == "__main__":
    unittest.main()
