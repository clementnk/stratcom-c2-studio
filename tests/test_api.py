"""
End-to-end tests of the local HTTP API against an isolated temporary data dir.
Run all tests:  python -m unittest discover -s tests -v
"""
import json
import os
import shutil
import sys
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# Keep all temporary test data on the project drive (D:), never in C:\...\Temp
(ROOT / ".tmp").mkdir(exist_ok=True)
tempfile.tempdir = str(ROOT / ".tmp")
sys.path.insert(0, str(ROOT / "app"))

_TMP = tempfile.mkdtemp(prefix="stratcom_test_")
os.environ["STRATCOM_DATA_DIR"] = _TMP  # never touch real campaign data

from backend import server as S  # noqa: E402

SRV = PORT = CTX = None


def setUpModule():
    global SRV, PORT, CTX
    SRV, PORT, CTX = S.start_server(0)
    threading.Thread(target=SRV.serve_forever, daemon=True).start()


def tearDownModule():
    SRV.shutdown()
    SRV.server_close()
    CTX.db.conn.close()
    time.sleep(0.2)
    shutil.rmtree(_TMP, ignore_errors=True)


def call(method, path, body=None, headers=None, raw=None):
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    h = {"Content-Type": "application/json"}
    h.update(headers or {})
    req = urllib.request.Request(f"http://127.0.0.1:{PORT}{path}", data=data, method=method, headers=h)
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            payload = r.read()
            return r.status, r.headers, payload
    except urllib.error.HTTPError as e:
        with e:
            return e.code, e.headers, e.read()


def jcall(method, path, body=None, **kw):
    st, _, payload = call(method, path, body, **kw)
    return st, json.loads(payload) if payload else None


class TestStaticAndSecurity(unittest.TestCase):
    def test_data_dir_is_isolated(self):
        self.assertTrue(str(CTX.db.db_path).startswith(_TMP))

    def test_index_and_assets(self):
        st, h, body = call("GET", "/")
        self.assertEqual(st, 200)
        self.assertIn(b"/assets/js/01-state.js", body)
        for path, ctype in [
            ("/assets/js/01-state.js", "text/javascript"),
            ("/assets/css/app.css", "text/css"),
            ("/assets/css/fonts.css", "text/css"),
            ("/assets/fonts/inter-latin-wght-normal.woff2", "font/woff2"),
            ("/vendor/tailwind.min.css", "text/css"),
        ]:
            st, h, _ = call("GET", path)
            self.assertEqual(st, 200, path)
            self.assertTrue(h["Content-Type"].startswith(ctype), (path, h["Content-Type"]))

    def test_every_script_referenced_by_index_exists(self):
        _, _, body = call("GET", "/")
        import re

        for src in re.findall(rb'src="(/[^"]+)"', body) + re.findall(rb'href="(/[^"]+)"', body):
            st, _, _ = call("GET", src.decode())
            self.assertEqual(st, 200, src)

    def test_pmtiles_ranges(self):
        st, h, body = call("GET", "/tiles/vietnam_tactical.pmtiles", headers={"Range": "bytes=0-6"})
        self.assertEqual((st, body), (206, b"PMTiles"))
        size = CTX.pmtiles_path.stat().st_size
        st, h, body = call("GET", "/tiles/vietnam_tactical.pmtiles", headers={"Range": "bytes=-16"})
        self.assertEqual(st, 206)
        self.assertEqual(h["Content-Range"], f"bytes {size - 16}-{size - 1}/{size}")
        st, _, _ = call("GET", "/tiles/vietnam_tactical.pmtiles", headers={"Range": f"bytes={size + 10}-"})
        self.assertEqual(st, 416)

    def test_head(self):
        self.assertEqual(call("HEAD", "/tiles/vietnam_tactical.pmtiles")[0], 200)
        self.assertEqual(call("HEAD", "/does-not-exist")[0], 404)

    def test_path_traversal_blocked(self):
        self.assertEqual(call("GET", "/vendor/%2e%2e/%2e%2e/launcher.py")[0], 403)
        self.assertEqual(call("GET", "/assets/..%2f..%2fbackend/server.py")[0], 403)

    def test_foreign_origin_and_host_rejected(self):
        self.assertEqual(jcall("POST", "/api/soldiers/reset-casualties", {}, headers={"Origin": "http://evil.example"})[0], 403)
        self.assertEqual(jcall("GET", "/api/health", headers={"Host": "attacker.example"})[0], 403)
        self.assertEqual(jcall("POST", "/api/heartbeat", {}, headers={"Origin": f"http://127.0.0.1:{PORT}"})[0], 200)

    def test_no_wildcard_cors(self):
        _, h, _ = call("GET", "/api/health")
        self.assertIsNone(h.get("Access-Control-Allow-Origin"))


class TestApi(unittest.TestCase):
    def test_health(self):
        st, d = jcall("GET", "/api/health")
        self.assertEqual(st, 200)
        self.assertEqual(d["version"], S.APP_VERSION)
        self.assertTrue(d["pmtiles_ready"])

    def test_bad_input_returns_400(self):
        self.assertEqual(jcall("GET", "/api/soldiers?limit=abc")[0], 400)
        self.assertEqual(jcall("POST", "/api/dem/los", {"lat1": 16})[0], 400)
        st, _, _ = call("POST", "/api/dem/los", raw=b"{nope")
        self.assertEqual(st, 400)
        self.assertEqual(jcall("POST", "/api/dem/batch-los", {"pairs": "x"})[0], 400)

    def test_dem_endpoints(self):
        st, d = jcall("POST", "/api/dem/los", {"lat1": 16, "lng1": 108, "lat2": 16.3, "lng2": 107.8})
        self.assertEqual(st, 200)
        self.assertIn("clear", d)
        self.assertGreater(len(d["profile"]), 8)
        st, d = jcall("POST", "/api/dem/radar-viewshed", {"lat": 16.0, "lng": 108.2, "radius_km": 80, "rays": 60})
        self.assertEqual(len(d["coords"]), 61)
        self.assertEqual(d["coords"][0], d["coords"][-1])
        st, d = jcall("POST", "/api/dem/missile-profile", {"lat1": 16, "lng1": 108, "lat2": 15.5, "lng2": 108.5})
        self.assertEqual(len(d["waypoints"]), 29)

    def test_route_and_bridges(self):
        st, d = jcall("POST", "/api/route", {"start_lat": 16.07, "start_lng": 108.22, "end_lat": 15.57, "end_lng": 108.47})
        self.assertTrue(d["routed"])
        st, d = jcall("POST", "/api/bridges/damage", {"bridge_id": "BRG-HAN", "damage": 40})
        self.assertEqual(d["bridge"]["status"], "DAMAGED")
        st, d = jcall("POST", "/api/bridges/status", {"bridge_id": "BRG-HAN", "status": "INTACT"})
        self.assertEqual(d["bridge"]["hp"], 100)
        self.assertEqual(jcall("POST", "/api/bridges/status", {"bridge_id": "NOPE"})[0], 404)

    def test_soldiers_and_casualties(self):
        st, d = jcall("GET", "/api/soldiers?limit=5")
        self.assertEqual(len(d["items"]), 5)
        st, d = jcall("POST", "/api/soldiers/casualty", {"unit_id": "u-bb1", "count": 4})
        self.assertEqual(d["total"], 4)
        st, d = jcall("GET", "/api/soldiers?status=CASUALTY&limit=50")
        self.assertGreaterEqual(d["filtered"], 4)
        jcall("POST", "/api/soldiers/reset-casualties", {})
        self.assertEqual(jcall("GET", "/api/soldiers?status=CASUALTY")[1]["filtered"], 0)

    def test_logs_batch_and_pruning(self):
        import backend.database as D

        st, d = jcall("POST", "/api/logs/batch", {"entries": [{"sim_time": "t", "message": f"m{i}"} for i in range(5)]})
        self.assertEqual(d["inserted"], 5)
        old = D.MAX_BATTLE_LOGS
        try:
            D.MAX_BATTLE_LOGS = 10
            CTX.db.append_battle_logs([{"message": f"x{i}"} for i in range(30)])
            self.assertLessEqual(CTX.db.get_db_stats()["battle_logs"], 10)
        finally:
            D.MAX_BATTLE_LOGS = old

    def test_save_slots_report_version(self):
        payload = {"format": {"schema": 1, "app": "v9.7"}, "meta": {"scen": "Test", "time": "t"}, "sim": {}, "units": [], "zones": []}
        self.assertEqual(jcall("POST", "/api/saves/3", payload)[0], 200)
        slots = {s["slot_id"]: s for s in jcall("GET", "/api/saves")[1]["slots"]}
        self.assertEqual(slots[3]["app_version"], "v9.7")
        self.assertEqual(slots[3]["save_schema"], 1)
        self.assertEqual(jcall("GET", "/api/saves/3")[1]["meta"]["scen"], "Test")
        self.assertEqual(jcall("GET", "/api/saves/4")[0], 404)

    def test_heartbeat_and_bye(self):
        jcall("POST", "/api/heartbeat", {})
        self.assertIsNotNone(CTX.last_heartbeat)
        jcall("POST", "/api/bye", {})
        self.assertIsNotNone(CTX.bye_at)
        jcall("POST", "/api/heartbeat", {})
        self.assertIsNone(CTX.bye_at)

    def test_db_backup_rotation(self):
        bdir = Path(_TMP) / "test_backups"
        for i in range(3):
            self.assertIsNotNone(CTX.db.backup_rotating(bdir, keep=2, min_interval_s=0))
        self.assertEqual(len(list(bdir.glob("stratcom_c2_*.db"))), 2)
        # a fresh backup exists -> the default 1h interval skips the next one
        self.assertIsNone(CTX.db.backup_rotating(bdir, keep=2))


if __name__ == "__main__":
    unittest.main()
