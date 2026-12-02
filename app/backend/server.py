"""
Multi-threaded Local HTTP, PMTiles Range Server & REST API Backend for STRATCOM C2 Studio.
Zero external web framework dependencies (uses Python stdlib http.server.ThreadingHTTPServer).
"""
import json
import mimetypes
import os
import re
import sys
import urllib.parse
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Dict, Optional

from .database import StratcomDatabase
from .dem_engine import SRTMDEMEngine
from .osm_routing import OSMRoutingEngine


def get_resource_root() -> Path:
    """Returns bundle root when frozen by PyInstaller (_MEIPASS), or app/ in dev mode."""
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        return Path(sys._MEIPASS)
    return Path(__file__).resolve().parent.parent


def get_writable_data_dir() -> Path:
    """Returns writable directory next to .exe (for persistent SQLite DB), or app/data in dev mode."""
    if getattr(sys, "frozen", False):
        d = Path(sys.executable).resolve().parent / "stratcom_data"
        d.mkdir(parents=True, exist_ok=True)
        return d
    d = Path(__file__).resolve().parent.parent / "data"
    d.mkdir(parents=True, exist_ok=True)
    return d


class StratcomAppContext:
    def __init__(self):
        self.res_root = get_resource_root()
        self.web_dir = self.res_root / "web"
        self.bundled_data_dir = self.res_root / "data"
        self.writable_data_dir = get_writable_data_dir()

        self.dem = SRTMDEMEngine(self.bundled_data_dir)
        self.db = StratcomDatabase(self.writable_data_dir / "stratcom_c2.db")
        self.db.ensure_soldiers_initialized(28000)
        self.router = OSMRoutingEngine(initial_bridges=self.db.get_bridge_states())
        self.pmtiles_path = self.bundled_data_dir / "vietnam_tactical.pmtiles"


def make_handler(ctx: StratcomAppContext):
    class StratcomHandler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def log_message(self, format: str, *args: Any) -> None:
            # Keep console clean unless debugging
            if os.environ.get("STRATCOM_DEBUG"):
                super().log_message(format, *args)

        def _send_json(self, obj: Any, status: int = 200) -> None:
            raw = json.dumps(obj, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(raw)

        def _read_json(self) -> Dict:
            length = int(self.headers.get("Content-Length", "0") or "0")
            if length <= 0:
                return {}
            body = self.rfile.read(length)
            return json.loads(body.decode("utf-8"))

        def _serve_file_with_range(self, file_path: Path, content_type: Optional[str] = None) -> None:
            if not file_path.exists() or not file_path.is_file():
                self.send_error(HTTPStatus.NOT_FOUND, "File not found")
                return
            size = file_path.stat().st_size
            ctype = content_type or mimetypes.guess_type(str(file_path))[0] or "application/octet-stream"
            range_hdr = self.headers.get("Range")

            if range_hdr:
                m = re.match(r"bytes=(\d+)-(\d*)", range_hdr)
                if m:
                    start = int(m.group(1))
                    end = int(m.group(2)) if m.group(2) else size - 1
                    end = min(end, size - 1)
                    if start > end or start >= size:
                        self.send_response(HTTPStatus.REQUESTED_RANGE_NOT_SATISFIABLE)
                        self.send_header("Content-Range", f"bytes */{size}")
                        self.send_header("Content-Length", "0")
                        self.end_headers()
                        return
                    length = end - start + 1
                    with open(file_path, "rb") as f:
                        f.seek(start)
                        chunk = f.read(length)
                    self.send_response(HTTPStatus.PARTIAL_CONTENT)
                    self.send_header("Content-Type", ctype)
                    self.send_header("Accept-Ranges", "bytes")
                    self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
                    self.send_header("Content-Length", str(len(chunk)))
                    self.send_header("Access-Control-Allow-Origin", "*")
                    self.end_headers()
                    self.wfile.write(chunk)
                    return

            data = file_path.read_bytes()
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", ctype)
            self.send_header("Accept-Ranges", "bytes")
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(data)

        def do_OPTIONS(self) -> None:
            self.send_response(HTTPStatus.NO_CONTENT)
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type, Range")
            self.send_header("Content-Length", "0")
            self.end_headers()

        def do_HEAD(self) -> None:
            parsed = urllib.parse.urlparse(self.path)
            if parsed.path == "/tiles/vietnam_tactical.pmtiles" and ctx.pmtiles_path.exists():
                size = ctx.pmtiles_path.stat().st_size
                self.send_response(HTTPStatus.OK)
                self.send_header("Content-Type", "application/vnd.pmtiles")
                self.send_header("Accept-Ranges", "bytes")
                self.send_header("Content-Length", str(size))
                self.send_header("Access-Control-Allow-Origin", "*")
                self.end_headers()
                return
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Length", "0")
            self.end_headers()

        def do_GET(self) -> None:
            parsed = urllib.parse.urlparse(self.path)
            path = parsed.path
            qs = urllib.parse.parse_qs(parsed.query)

            def q1(key: str, default: str = "") -> str:
                return qs.get(key, [default])[0]

            # --- Static & PMTiles ---
            if path in ("/", "/index.html"):
                return self._serve_file_with_range(ctx.web_dir / "index.html", "text/html; charset=utf-8")
            if path == "/tiles/vietnam_tactical.pmtiles":
                return self._serve_file_with_range(ctx.pmtiles_path, "application/vnd.pmtiles")
            if path.startswith("/vendor/") or path.startswith("/assets/"):
                rel = path.lstrip("/")
                target = (ctx.web_dir / rel).resolve()
                if str(target).startswith(str(ctx.web_dir.resolve())):
                    return self._serve_file_with_range(target)
                return self.send_error(HTTPStatus.FORBIDDEN)

            # --- Health & System Info ---
            if path == "/api/health":
                return self._send_json(
                    {
                        "status": "ok",
                        "dem_source": ctx.dem.source_label,
                        "pmtiles_ready": ctx.pmtiles_path.exists(),
                        "db": ctx.db.get_db_stats(),
                    }
                )

            # --- SRTM DEM ---
            if path == "/api/dem/elevation":
                lat = float(q1("lat", "16.043"))
                lng = float(q1("lng", "108.199"))
                elev = ctx.dem.get_elevation(lat, lng)
                return self._send_json({"lat": lat, "lng": lng, "elevation_m": round(elev, 1)})

            # --- OSM Roads & Bridges ---
            if path == "/api/roads/geojson":
                wx = q1("weather", "CLEAR")
                return self._send_json(ctx.router.to_geojson(weather_state=wx))

            if path == "/api/bridges":
                wx = q1("weather", "CLEAR")
                return self._send_json({"bridges": ctx.router.get_bridges_list(weather_state=wx)})

            # --- SQLite Personnel ---
            if path == "/api/db/stats":
                return self._send_json(ctx.db.get_db_stats())

            if path == "/api/soldiers":
                res = ctx.db.query_soldiers(
                    offset=int(q1("offset", "0")),
                    limit=int(q1("limit", "60")),
                    unit_name=q1("unit", "ALL"),
                    role=q1("role", "ALL"),
                    status=q1("status", "ALL"),
                    fav_only=q1("fav", "0") in ("1", "true", "True"),
                    search=q1("q", "").strip(),
                )
                return self._send_json(res)

            if path == "/api/soldiers/units":
                return self._send_json({"units": ctx.db.get_soldier_units()})

            if path == "/api/soldiers/summary":
                return self._send_json({"summary": ctx.db.get_soldier_summary()})

            m_sol = re.match(r"^/api/soldiers/(\d+)$", path)
            if m_sol:
                s = ctx.db.get_soldier(int(m_sol.group(1)))
                return self._send_json(s if s else {"error": "Not found"}, 200 if s else 404)

            # --- SQLite Saves & Battle Logs ---
            if path == "/api/saves":
                return self._send_json({"slots": ctx.db.list_save_slots()})

            m_save = re.match(r"^/api/saves/(\d+)$", path)
            if m_save:
                data = ctx.db.load_campaign_slot(int(m_save.group(1)))
                return self._send_json(data if data else {"error": "Empty slot"}, 200 if data else 404)

            if path == "/api/logs":
                limit = int(q1("limit", "120"))
                return self._send_json({"logs": ctx.db.get_battle_logs(limit=limit)})

            if path == "/api/promotions/history":
                limit = int(q1("limit", "30"))
                return self._send_json({"history": ctx.db.list_promotion_history(limit=limit)})

            self.send_error(HTTPStatus.NOT_FOUND, f"Unknown endpoint: {path}")

        def do_POST(self) -> None:
            parsed = urllib.parse.urlparse(self.path)
            path = parsed.path
            try:
                body = self._read_json()
            except Exception as e:
                return self._send_json({"error": f"Invalid JSON: {e}"}, 400)

            # --- SRTM DEM ---
            if path == "/api/dem/los":
                res = ctx.dem.compute_los(
                    lat1=float(body["lat1"]),
                    lng1=float(body["lng1"]),
                    h1_agl=float(body.get("h1", 25.0)),
                    lat2=float(body["lat2"]),
                    lng2=float(body["lng2"]),
                    h2_agl=float(body.get("h2", 25.0)),
                    samples=int(body.get("samples", 64)),
                    radio=bool(body.get("radio", True)),
                    h1_is_asl=bool(body.get("h1_asl", False)),
                    h2_is_asl=bool(body.get("h2_asl", False)),
                )
                return self._send_json(res)

            if path == "/api/dem/batch-los":
                pairs = body.get("pairs", [])
                results = []
                for p in pairs:
                    r = ctx.dem.compute_los(
                        lat1=float(p["lat1"]),
                        lng1=float(p["lng1"]),
                        h1_agl=float(p.get("h1", 25.0)),
                        lat2=float(p["lat2"]),
                        lng2=float(p["lng2"]),
                        h2_agl=float(p.get("h2", 25.0)),
                        samples=28,
                        radio=True,
                        h1_is_asl=bool(p.get("h1_asl", False)),
                        h2_is_asl=bool(p.get("h2_asl", False)),
                    )
                    results.append(
                        {
                            "id": p.get("id"),
                            "clear": r["clear"],
                            "max_obstruction_m": r["max_obstruction_m"],
                            "max_terrain_m": r["max_terrain_m"],
                        }
                    )
                return self._send_json({"results": results})

            if path == "/api/dem/radar-viewshed":
                res = ctx.dem.compute_radar_viewshed(
                    lat=float(body["lat"]),
                    lng=float(body["lng"]),
                    radius_km=float(body["radius_km"]),
                    radar_agl_m=float(body.get("radar_agl_m", 25.0)),
                    target_alt_m=float(body.get("target_alt_m", 250.0)),
                    rays=int(body.get("rays", 72)),
                )
                return self._send_json(res)

            if path == "/api/dem/missile-profile":
                res = ctx.dem.compute_missile_terrain_profile(
                    lat1=float(body["lat1"]),
                    lng1=float(body["lng1"]),
                    lat2=float(body["lat2"]),
                    lng2=float(body["lng2"]),
                    weapon_label=str(body.get("weapon", "KALIBR")),
                    samples=int(body.get("samples", 28)),
                )
                return self._send_json(res)

            # --- OSM Routing & Bridges ---
            if path == "/api/route":
                res = ctx.router.compute_route(
                    start_lat=float(body["start_lat"]),
                    start_lng=float(body["start_lng"]),
                    end_lat=float(body["end_lat"]),
                    end_lng=float(body["end_lng"]),
                    weather_state=str(body.get("weather", "CLEAR")),
                )
                return self._send_json(res)

            if path == "/api/bridges/status":
                bid = str(body.get("bridge_id", ""))
                st = str(body.get("status", "INTACT"))
                updated = ctx.router.set_bridge_status(bid, st)
                if not updated:
                    return self._send_json({"error": "Bridge not found"}, 404)
                ctx.db.set_bridge_state(bid, st)
                return self._send_json({"bridge": updated})

            if path == "/api/bridges/damage":
                bid = str(body.get("bridge_id", ""))
                dmg = int(body.get("damage", 15))
                updated = ctx.router.damage_bridge(bid, dmg)
                if not updated:
                    return self._send_json({"error": "Bridge not found"}, 404)
                ctx.db.set_bridge_state(bid, updated["status"])
                return self._send_json({"bridge": updated})

            # --- SQLite Personnel ---
            if path == "/api/soldiers/generate":
                cnt = int(body.get("count", 28000))
                seed = body.get("seed", None)
                reset_promos = bool(body.get("reset_promotions", False))
                actual = ctx.db.generate_soldiers(cnt, seed=seed, reset_promotions=reset_promos)
                return self._send_json({"count": actual, "db": ctx.db.get_db_stats()})

            m_fav = re.match(r"^/api/soldiers/(\d+)/fav$", path)
            if m_fav:
                s = ctx.db.toggle_soldier_fav(int(m_fav.group(1)))
                return self._send_json(s if s else {"error": "Not found"}, 200 if s else 404)

            if path == "/api/soldiers/casualty":
                res = ctx.db.record_casualties(
                    unit_id=str(body.get("unit_id", "")),
                    unit_name=str(body.get("unit_name", "")),
                    count=int(body.get("count", 2)),
                    sim_time=str(body.get("sim_time", "")),
                    coords=str(body.get("coords", "")),
                    agent=str(body.get("agent", "Hỏa lực đối phương")),
                    biohazard=bool(body.get("biohazard", False)),
                )
                return self._send_json(res)

            if path == "/api/soldiers/reset-casualties":
                ctx.db.reset_all_casualties()
                return self._send_json({"ok": True})

            if path == "/api/soldiers/reinforce":
                res = ctx.db.reinforce_unit_soldiers(
                    unit_id=str(body.get("unit_id", "")),
                    unit_name=str(body.get("unit_name", "Đơn vị tiền phương")),
                    role=str(body.get("role", "Bộ binh")),
                    vehicle=str(body.get("vehicle", "Khí tài biên chế bổ sung")),
                    count=int(body.get("count", 25)),
                    source_region=str(body.get("source_region", "Dự bị động viên")),
                )
                return self._send_json(res)

            # --- SQLite Campaign Saves & Battle Logs ---
            m_save = re.match(r"^/api/saves/(\d+)$", path)
            if m_save:
                slot = int(m_save.group(1))
                meta = body.get("meta", {})
                res = ctx.db.save_campaign_slot(
                    slot_id=slot,
                    title=f"SAVE SLOT #{slot}" if slot > 0 else "AUTO-SAVE",
                    scenario_name=str(meta.get("scen", "Chiến dịch STRATCOM")),
                    sim_time=str(meta.get("time", "")),
                    payload=body,
                )
                return self._send_json(res)

            if path == "/api/logs":
                lid = ctx.db.append_battle_log(
                    sim_time=str(body.get("sim_time", "")),
                    message=str(body.get("message", "")),
                    category=str(body.get("category", "C2")),
                )
                return self._send_json({"id": lid})

            if path == "/api/promotions/nominate":
                props = ctx.db.nominate_promotions(
                    count=int(body.get("count", 3)),
                    hq_integrity=int(body.get("hq_integrity", 75)),
                    enemy_kia=int(body.get("enemy_kia", 0)),
                    active_unit_ids=body.get("active_unit_ids"),
                )
                return self._send_json({"proposals": props})

            if path == "/api/promotions/decide":
                res = ctx.db.apply_promotion_decision(
                    stt=int(body.get("stt", 0)),
                    new_rank=str(body.get("new_rank", "Thượng úy")),
                    true_origin=str(body.get("true_origin", "MERIT")),
                    decision=str(body.get("decision", "REJECT")),
                    sim_time=str(body.get("sim_time", "")),
                )
                return self._send_json(res, 200 if "error" not in res else 404)

            self.send_error(HTTPStatus.NOT_FOUND, f"Unknown POST endpoint: {path}")

    return StratcomHandler


def start_server(port: int = 0) -> tuple[ThreadingHTTPServer, int, StratcomAppContext]:
    ctx = StratcomAppContext()
    server = ThreadingHTTPServer(("127.0.0.1", port), make_handler(ctx))
    actual_port = server.server_address[1]
    return server, actual_port, ctx
