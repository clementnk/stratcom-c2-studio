import json
import os
import re
import shutil
import subprocess
import tempfile
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
_SERVER_SRC = (ROOT / "app" / "backend" / "server.py").read_text(encoding="utf-8")
APP_VERSION = re.search(r'^APP_VERSION\s*=\s*"([^"]+)"', _SERVER_SRC, re.M).group(1)
_NAME = f"STRATCOM_C2_Studio_{APP_VERSION}"
EXE = ROOT / "dist" / _NAME / f"{_NAME}.exe"  # onedir build (v9.7+)


def post(base: str, path: str, obj: dict) -> dict:
    req = urllib.request.Request(
        base + path,
        data=json.dumps(obj).encode("utf-8"),
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=8) as r:
        return json.loads(r.read())


def main():
    print(f"EXE path: {EXE}")
    bundle = sum(f.stat().st_size for f in EXE.parent.rglob("*") if f.is_file())
    print(f"Bundle size: {bundle / (1024 * 1024):.2f} MB")

    env = os.environ.copy()
    env["STRATCOM_HEADLESS"] = "1"
    env["STRATCOM_PORT"] = "18923"
    # This script mutates data (casualties, bridges, saves...) -> always run against a throwaway data dir
    (ROOT / ".tmp").mkdir(exist_ok=True)
    tmp_data = tempfile.mkdtemp(prefix="stratcom_verify_", dir=ROOT / ".tmp")  # stay on the project drive
    env["STRATCOM_DATA_DIR"] = tmp_data
    print(f"Data dir (temp): {tmp_data}")
    proc = subprocess.Popen([str(EXE)], env=env)
    base = "http://127.0.0.1:18923"

    try:
        health = None
        for _ in range(50):
            try:
                with urllib.request.urlopen(base + "/api/health", timeout=2) as r:
                    health = json.loads(r.read())
                    break
            except Exception:
                time.sleep(0.3)
        if not health:
            raise RuntimeError("EXE backend did not start in time!")
        print("1. HEALTH:", health)

        # PMTiles HTTP Range 206 + v3 magic
        req = urllib.request.Request(base + "/tiles/vietnam_tactical.pmtiles", headers={"Range": "bytes=0-126"})
        with urllib.request.urlopen(req, timeout=5) as r:
            hdr = r.read()
            print("2. PMTILES Range:", r.status, "len=", len(hdr), "magic=", hdr[:8])
            assert r.status == 206 and hdr[:8] == b"PMTiles\x03"

        # Offline vendor assets + index.html (verify Zombie + HQ AI + Promotions bundled)
        with urllib.request.urlopen(base + "/", timeout=5) as r:
            assert r.status == 200
            idx_html = r.read().decode("utf-8")
        # app code lives in ordered classic scripts referenced by index.html -> check the whole bundle
        for src in re.findall(r'<script src="(/assets/js/[^"]+)"', idx_html):
            with urllib.request.urlopen(base + src, timeout=5) as r:
                idx_html += r.read().decode("utf-8")
        bundle_markers = [
            "startZombieOutbreak",
            "executeHQSmartBattlePlan",
            "decidePromotion",
            "regenerateCampaignCast",
            "regenerateAllCommanders",
            "runEnemyInfrastructureAI",
            "resolveInfrastructureImpact",
            "DEPOT-HK",
            "setAirAltitudeLayer",
            "setSubDepthLayer",
            "toggleEWJamming",
            "fieldRepairUnitNow",
            "reinforceUnitNow",
            "ASW-TORP",
        ]
        missing = [m for m in bundle_markers if m not in idx_html]
        assert not missing, missing
        for vp in ["/vendor/maplibre-gl.js", "/vendor/maplibre-gl.css", "/vendor/pmtiles.js", "/vendor/tailwind.min.css",
                   "/assets/css/app.css", "/assets/css/fonts.css", "/assets/fonts/inter-latin-wght-normal.woff2"]:
            with urllib.request.urlopen(base + vp, timeout=5) as r:
                raw = r.read()
                assert r.status == 200 and len(raw) > 1000, vp
        print("3. OFFLINE FRONTEND, ZOMBIE, HQ-AI & PROMOTIONS: OK (100% zero-CDN)")

        # SRTM DEM
        los = post(base, "/api/dem/los", {"lat1": 16.0439, "lng1": 108.1994, "h1": 25, "lat2": 15.95, "lng2": 107.75, "h2": 50})
        vs = post(base, "/api/dem/radar-viewshed", {"lat": 16.058, "lng": 108.152, "radius_km": 85})
        mp = post(base, "/api/dem/missile-profile", {"lat1": 16.15, "lng1": 108.9, "lat2": 15.95, "lng2": 107.8, "weapon": "KALIBR"})
        print(
            f"4. SRTM DEM: LOS clear={los['clear']} obstr={los['max_obstruction_m']}m | "
            f"Viewshed shadow={vs['shadow_pct']}% | TERCOM max_terr={mp['max_terrain_m']}m"
        )
        assert los["clear"] is False and vs["shadow_pct"] > 20

        # OSM Routing + Flood + Bridge demolition/restore
        rt_flood = post(base, "/api/route", {"start_lat": 16.058, "start_lng": 108.152, "end_lat": 15.573, "end_lng": 108.474, "weather": "FLASH_FLOOD"})
        print("5. OSM ROUTING (FLASH_FLOOD):", rt_flood["roads"], rt_flood["distance_km"], "km |", rt_flood["detour_reason"])
        assert rt_flood["routed"] is True

        post(base, "/api/bridges/status", {"bridge_id": "BRG-CDO", "status": "DESTROYED"})
        post(base, "/api/bridges/status", {"bridge_id": "BRG-CDO", "status": "INTACT"})
        # Realistic multi-hit bridge damage (1st hit -> DAMAGED, 2nd hit -> DESTROYED, then restore)
        d1 = post(base, "/api/bridges/damage", {"bridge_id": "BRG-CDO", "damage": 40})["bridge"]
        d2 = post(base, "/api/bridges/damage", {"bridge_id": "BRG-CDO", "damage": 65})["bridge"]
        post(base, "/api/bridges/status", {"bridge_id": "BRG-CDO", "status": "INTACT"})
        assert d1["status"] == "DAMAGED" and d1["hp"] == 60 and d2["status"] == "DESTROYED" and d2["hp"] == 0
        print(f"   BRIDGE MULTI-HIT DAMAGE & REPAIR: OK (Hit1: {d1['hp']}% {d1['status']} -> Hit2: {d2['hp']}% {d2['status']})")

        # SQLite Soldiers + Summary + Save Slot
        with urllib.request.urlopen(base + "/api/soldiers?offset=0&limit=3", timeout=5) as r:
            sol = json.loads(r.read())
        with urllib.request.urlopen(base + "/api/soldiers/summary", timeout=5) as r:
            summ = json.loads(r.read())
        save_res = post(base, "/api/saves/1", {"meta": {"scen": "VERIFY", "time": "01/12/2026 08:00:00"}, "units": [], "zones": []})
        bio_res = post(base, "/api/soldiers/casualty", {
            "unit_id": "u-bb1", "unit_name": "Tiểu đoàn Bộ binh 1", "count": 2,
            "sim_time": "01/12/2026 08:15:00", "coords": "15.985N, 108.145E",
            "agent": "Tấn công cận chiến Z-Virus", "biohazard": True
        })
        post(base, "/api/soldiers/reset-casualties", {})
        print(
            f"6. SQLITE: {sol['total']:,} soldiers | {len(summ['summary'])} units grouped | "
            f"Save slot #1 ({save_res['size_bytes']}B) | Biohazard casualties: {bio_res}"
        )
        assert sol["total"] >= 28000 and len(summ["summary"]) > 0 and bio_res["total"] == 2

        # Promotion Council (Nominate -> Decide -> History in SQLite)
        nom = post(base, "/api/promotions/nominate", {"count": 3, "hq_integrity": 40, "enemy_kia": 25})
        props = nom.get("proposals", [])
        assert len(props) == 3
        p0 = props[0]
        dec = post(base, "/api/promotions/decide", {
            "stt": p0["stt"], "new_rank": p0["newRank"], "true_origin": p0["trueOrigin"],
            "decision": "APPROVE", "sim_time": "01/12/2026 09:00:00"
        })
        with urllib.request.urlopen(base + "/api/promotions/history?limit=5", timeout=5) as r:
            hist = json.loads(r.read())
        print(
            f"7. PROMOTIONS (SQLITE): {len(props)} nominated (origins={[p['trueOrigin'] for p in props]}) | "
            f"Approved {dec['fullName']} ({dec['oldRank']}->{dec['newRank']}) | history={len(hist['history'])}"
        )
        assert dec.get("ok") is True and len(hist["history"]) >= 1

        # Verify fresh randomized character generation between two new scenarios
        post(base, "/api/soldiers/generate", {"count": 28000, "reset_promotions": True})
        with urllib.request.urlopen(base + "/api/soldiers?offset=0&limit=5", timeout=5) as r:
            cast1 = [s["fullName"] for s in json.loads(r.read())["items"]]
        post(base, "/api/soldiers/generate", {"count": 28000, "reset_promotions": True})
        with urllib.request.urlopen(base + "/api/soldiers?offset=0&limit=5", timeout=5) as r:
            cast2 = [s["fullName"] for s in json.loads(r.read())["items"]]
        print(f"8. NEW SCENARIO FRESH CAST: Scen1={cast1[:3]} vs Scen2={cast2[:3]}")
        assert cast1 != cast2

        # Verify SQLite Reinforcement Draft (+25 recruits persisted)
        reinf = post(base, "/api/soldiers/reinforce", {
            "unit_id": "u-bb1", "unit_name": "Tiểu đoàn Bộ binh 1", "role": "Bộ binh", "count": 25, "source_region": "Quảng Nam"
        })
        print(f"9. REINFORCEMENT DRAFT (SQLITE): added={reinf['added']} -> total_soldiers={reinf['total_soldiers']:,}")
        assert reinf["ok"] is True and reinf["added"] == 25 and reinf["total_soldiers"] == 28025

        print("ALL END-TO-END EXE VERIFICATION CHECKS PASSED!")
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()
        shutil.rmtree(tmp_data, ignore_errors=True)


if __name__ == "__main__":
    main()
