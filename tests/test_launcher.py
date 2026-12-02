"""Tests for launcher process-lifetime helpers (single instance lock, heartbeat watchdog)."""
import shutil
import sys
import tempfile
import threading
import time
import types
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# Keep all temporary test data on the project drive (D:), never in C:\...\Temp
(ROOT / ".tmp").mkdir(exist_ok=True)
tempfile.tempdir = str(ROOT / ".tmp")
sys.path.insert(0, str(ROOT / "app"))

import launcher  # noqa: E402


class TestSingleInstance(unittest.TestCase):
    def setUp(self):
        self.dir = Path(tempfile.mkdtemp(prefix="stratcom_lock_"))

    def tearDown(self):
        shutil.rmtree(self.dir, ignore_errors=True)

    def test_second_lock_fails_until_released(self):
        a = launcher.SingleInstance(self.dir)
        self.assertTrue(a.acquire())
        b = launcher.SingleInstance(self.dir)
        self.assertFalse(b.acquire())
        a._fh.close()  # release (process exit does the same)
        c = launcher.SingleInstance(self.dir)
        self.assertTrue(c.acquire())
        c._fh.close()

    def test_running_url_none_when_dead(self):
        a = launcher.SingleInstance(self.dir)
        a.publish(1)  # nothing listens on port 1
        self.assertIsNone(a.running_url())


class TestWatchdog(unittest.TestCase):
    def _run(self, ctx, timeout=3.0):
        stop = threading.Event()
        t = threading.Thread(target=launcher.heartbeat_watchdog, args=(ctx, stop), daemon=True)
        t.start()
        return stop.wait(timeout)

    def setUp(self):
        self._orig = (launcher.HEARTBEAT_TIMEOUT_S, launcher.NO_PAGE_TIMEOUT_S, launcher.BYE_GRACE_S, launcher.WATCHDOG_POLL_S)
        launcher.HEARTBEAT_TIMEOUT_S, launcher.NO_PAGE_TIMEOUT_S, launcher.BYE_GRACE_S, launcher.WATCHDOG_POLL_S = 1, 1, 0, 0.05

    def tearDown(self):
        (launcher.HEARTBEAT_TIMEOUT_S, launcher.NO_PAGE_TIMEOUT_S,
         launcher.BYE_GRACE_S, launcher.WATCHDOG_POLL_S) = self._orig

    def test_stops_when_no_page_connects(self):
        ctx = types.SimpleNamespace(started_at=time.monotonic() - 5, last_heartbeat=None, bye_at=None)
        self.assertTrue(self._run(ctx))

    def test_stops_after_bye(self):
        now = time.monotonic()
        ctx = types.SimpleNamespace(started_at=now, last_heartbeat=now, bye_at=now - 1)
        self.assertTrue(self._run(ctx))

    def test_keeps_running_with_fresh_heartbeats(self):
        ctx = types.SimpleNamespace(started_at=time.monotonic(), last_heartbeat=time.monotonic(), bye_at=None)
        stop = threading.Event()
        threading.Thread(target=launcher.heartbeat_watchdog, args=(ctx, stop), daemon=True).start()
        for _ in range(10):
            ctx.last_heartbeat = time.monotonic()
            time.sleep(0.1)
        self.assertFalse(stop.is_set())
        ctx.last_heartbeat = time.monotonic() - 10  # page gone
        self.assertTrue(stop.wait(2.0))


if __name__ == "__main__":
    unittest.main()
