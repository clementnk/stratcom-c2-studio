"""
Multi-threaded Local HTTP, PMTiles Range Server & REST API Backend for STRATCOM C2 Studio.
Zero external web framework dependencies (uses Python stdlib http.server.ThreadingHTTPServer).
"""
import json
import logging
import mimetypes
import os
import re
import shutil
import sqlite3
import sys
import threading
import time
import urllib.parse
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Dict, Optional

from .database import StratcomDatabase
from .dem_engine import SRTMDEMEngine
from .osm_routing import OSMRoutingEngine

APP_VERSION = "v9.7"
log = logging.getLogger("stratcom.server")
MAX_JSON_BODY = 32 * 1024 * 1024  # 32 MB (campaign saves can be large)
RANGE_RE = re.compile(r"bytes=(\d*)-(\d*)$")
SOLDIER_RE = re.compile(r"^/api/soldiers/(\d+)$")
SOLDIER_FAV_RE = re.compile(r"^/api/soldiers/(\d+)/fav$")
SAVE_RE = re.compile(r"^/api/saves/(\d+)$")
# Fixed MIME map: the Windows registry can report wrong types (e.g. text/plain for .css -> browser refuses it)
STATIC_MIME = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".woff2": "font/woff2",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".pmtiles": "application/vnd.pmtiles",
}


class BadRequest(Exception):
    """Raised for malformed client input; mapped to HTTP 400."""


def get_resource_root() -> Path:
    """Returns bundle root when frozen by PyInstaller (_MEIPASS), or app/ in dev mode."""
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        return Path(sys._MEIPASS)
    return Path(__file__).resolve().parent.parent


APP_DATA_NAME = "STRATCOM_C2_Studio"


def get_writable_data_dir() -> Path:
    """
    Writable directory for the persistent SQLite DB, backups, logs and the browser profile.
    Always on the same drive as the app (nothing is written to C: unless the app itself lives there):
    - $STRATCOM_DATA_DIR if set (tests / verify_exe)
    - frozen + 'portable.txt' next to the .exe -> <app folder>/stratcom_data
    - frozen (default) -> <folder containing the app folder>/stratcom_data, e.g. dist/stratcom_data.
      It sits *beside* dist/STRATCOM_C2_Studio_<ver>/, so rebuilding or replacing the app folder on
      upgrade never deletes it, and every version shares the same campaign data.
    - dev mode -> app/data
    """
    env_dir = os.environ.get("STRATCOM_DATA_DIR")
    if env_dir:
        d = Path(env_dir)
    elif getattr(sys, "frozen", False):
        exe_dir = Path(sys.executable).resolve().parent
        d = exe_dir / "stratcom_data" if (exe_dir / "portable.txt").exists() else exe_dir.parent / "stratcom_data"
    else:
        d = Path(__file__).resolve().parent.parent / "data"
    d.mkdir(parents=True, exist_ok=True)
    return d


def legacy_db_candidates() -> list:
    """Where earlier builds kept the campaign DB (v9.7 pre-release used %LOCALAPPDATA%)."""
    exe_dir = Path(sys.executable).resolve().parent
    cands = [exe_dir / "stratcom_data" / "stratcom_c2.db", exe_dir.parent / "stratcom_data" / "stratcom_c2.db"]
    if os.environ.get("LOCALAPPDATA"):
        cands.append(Path(os.environ["LOCALAPPDATA"]) / APP_DATA_NAME / "stratcom_c2.db")
    return cands


def migrate_legacy_db(data_dir: Path) -> None:
    """
    First run of a build with a new data location: copy the campaign DB (personnel, saves, logs, bridges)
    from the newest legacy location so nothing is lost. The legacy copy is left untouched.
    """
    if not getattr(sys, "frozen", False) or os.environ.get("STRATCOM_DATA_DIR"):
        return
    dest = data_dir / "stratcom_c2.db"
    if dest.exists():
        return
    found = [c for c in legacy_db_candidates() if c.exists() and c.resolve() != dest.resolve()]
    if not found:
        return
    legacy = max(found, key=lambda c: c.stat().st_mtime)
    try:
        src = sqlite3.connect(f"file:{legacy}?mode=ro", uri=True)
        dst = sqlite3.connect(str(dest))
        with dst:
            src.backup(dst)
        src.close()
        dst.close()
        log.info("Migrated legacy DB %s -> %s", legacy, dest)
    except Exception:
        log.exception("Legacy DB migration failed")
        dest.unlink(missing_ok=True)


class StratcomAppContext:
    def __init__(self):
        self.res_root = get_resource_root()
        self.web_dir = (self.res_root / "web").resolve()
        self.bundled_data_dir = self.res_root / "data"
        self.writable_data_dir = get_writable_data_dir()
        migrate_legacy_db(self.writable_data_dir)

        self.dem = SRTMDEMEngine(self.bundled_data_dir)
        self.db = StratcomDatabase(self.writable_data_dir / "stratcom_c2.db")
        # Rotating backup of the DB as it was at startup (runs in background, keeps last 5)
        threading.Thread(
            target=self.db.backup_rotating, args=(self.writable_data_dir / "backups", 5), daemon=True
        ).start()
        self.db.ensure_soldiers_initialized(28000)
        self.router = OSMRoutingEngine(initial_bridges=self.db.get_bridge_states())
        self.pmtiles_path = self.bundled_data_dir / "vietnam_tactical.pmtiles"

        # Browser liveness (used by the launcher watchdog to exit when the UI is closed)
        self.started_at = time.monotonic()
        self.last_heartbeat: Optional[float] = None
        self.bye_at: Optional[float] = None


def _f(d: Dict, key: str, default: Any = None) -> float:
    v = d.get(key, default)
    if v is None:
        raise BadRequest(f"Missing field: {key}")
    try:
        return float(v)
    except (TypeError, ValueError):
        raise BadRequest(f"Field '{key}' must be a number")


def _i(d: Dict, key: str, default: Any = None) -> int:
    v = d.get(key, default)
    if v is None:
        raise BadRequest(f"Missing field: {key}")
    try:
        return int(v)
    except (TypeError, ValueError):
        raise BadRequest(f"Field '{key}' must be an integer")


def make_handler(ctx: StratcomAppContext):
    class StratcomHandler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def log_message(self, format: str, *args: Any) -> None:
            # Access log goes to the debug log level (stdout/stderr are absent in the windowed .exe)
            log.debug("%s - %s", self.address_string(), format % args)

        # ---------------------------------------------------------------- helpers
        def _send_json(self, obj: Any, status: int = 200) -> None:
            raw = json.dumps(obj, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(raw)

        def _read_json(self) -> Dict:
            try:
                length = int(self.headers.get("Content-Length", "0") or "0")
            except ValueError:
                raise BadRequest("Invalid Content-Length")
            if length <= 0:
                return {}
            if length > MAX_JSON_BODY:
                raise BadRequest("Request body too large")
            body = self.rfile.read(length)
            try:
                data = json.loads(body.decode("utf-8"))
            except (UnicodeDecodeError, json.JSONDecodeError) as e:
                raise BadRequest(f"Invalid JSON: {e}")
            if not isinstance(data, dict):
                raise BadRequest("JSON body must be an object")
            return data

        def _discard_body(self) -> None:
            try:
                remaining = min(int(self.headers.get("Content-Length", "0") or "0"), MAX_JSON_BODY)
            except ValueError:
                return
            while remaining > 0:
                chunk = self.rfile.read(min(remaining, 65536))
                if not chunk:
                    break
                remaining -= len(chunk)

        def _is_trusted_request(self) -> bool:
            """
            Blocks other websites open in the user's browser from driving the local API:
            - Host must be loopback (defeats DNS-rebinding attacks).
            - If the browser sends an Origin header, it must be this same server.
            """
            host = (self.headers.get("Host") or "").strip().lower()
            hostname = host.rsplit(":", 1)[0] if not host.startswith("[") else host.split("]")[0] + "]"
            if hostname not in ("127.0.0.1", "localhost", "[::1]"):
                return False
            origin = self.headers.get("Origin")
            if origin and origin.lower() not in (f"http://{host}",):
                return False
            return True

        def _dispatch(self, handler) -> None:
            if not self._is_trusted_request():
                # Drain any request body before replying, then close: replying to an unread body makes
                # Windows reset the socket and the client sees "connection reset" instead of the 403.
                self._discard_body()
                self.close_connection = True
                return self._send_json({"error": "Forbidden origin"}, HTTPStatus.FORBIDDEN)
            try:
                handler()
            except BadRequest as e:
                self.close_connection = True
                self._send_json({"error": str(e)}, HTTPStatus.BAD_REQUEST)
            except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                pass  # client went away
            except Exception as e:  # pragma: no cover - last-resort guard
                log.exception("Unhandled error on %s %s", self.command, self.path)
                try:
                    self._send_json({"error": f"Internal error: {type(e).__name__}: {e}"}, HTTPStatus.INTERNAL_SERVER_ERROR)
                except Exception:
                    pass

        def _serve_file_with_range(self, file_path: Path, content_type: Optional[str] = None, head_only: bool = False) -> None:
            if not file_path.is_file():
                self.send_error(HTTPStatus.NOT_FOUND, "File not found")
                return
            size = file_path.stat().st_size
            ctype = (
                content_type
                or STATIC_MIME.get(file_path.suffix.lower())
                or mimetypes.guess_type(str(file_path))[0]
                or "application/octet-stream"
            )
            range_hdr = self.headers.get("Range")

            if range_hdr and not head_only:
                m = RANGE_RE.match(range_hdr.strip())
                if m and (m.group(1) or m.group(2)):
                    if m.group(1):
                        start = int(m.group(1))
                        end = min(int(m.group(2)) if m.group(2) else size - 1, size - 1)
                    else:  # suffix range: bytes=-N (last N bytes)
                        start = max(0, size - int(m.group(2)))
                        end = size - 1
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
                    self.end_headers()
                    self.wfile.write(chunk)
                    return

            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", ctype)
            self.send_header("Accept-Ranges", "bytes")
            self.send_header("Content-Length", str(size))
            self.end_headers()
            if not head_only:
                with open(file_path, "rb") as f:
                    shutil.copyfileobj(f, self.wfile, 256 * 1024)

        def _resolve_static(self, path: str) -> Optional[tuple]:
            """Maps a URL path to (file, content_type), or None if it's not a static route."""
            if path in ("/", "/index.html"):
                return ctx.web_dir / "index.html", "text/html; charset=utf-8"
            if path == "/tiles/vietnam_tactical.pmtiles":
                return ctx.pmtiles_path, "application/vnd.pmtiles"
            if path.startswith("/vendor/") or path.startswith("/assets/"):
                target = (ctx.web_dir / urllib.parse.unquote(path.lstrip("/"))).resolve()
                if not target.is_relative_to(ctx.web_dir):
                    return ("FORBIDDEN", None)
                return target, None
            return None

        # ---------------------------------------------------------------- verbs
        def do_HEAD(self) -> None:
            def handle():
                path = urllib.parse.urlparse(self.path).path
                res = self._resolve_static(path)
                if res is None:
                    return self.send_error(HTTPStatus.NOT_FOUND)
                if res[0] == "FORBIDDEN":
                    return self.send_error(HTTPStatus.FORBIDDEN)
                self._serve_file_with_range(res[0], res[1], head_only=True)

            self._dispatch(handle)

        def do_GET(self) -> None:
            self._dispatch(self._handle_get)

        def do_POST(self) -> None:
            self._dispatch(self._handle_post)

        # ---------------------------------------------------------------- GET routes
        def _handle_get(self) -> None:
            parsed = urllib.parse.urlparse(self.path)
            path = parsed.path
            qs = urllib.parse.parse_qs(parsed.query)
            q = {k: v[0] for k, v in qs.items()}

            # --- Static & PMTiles ---
            res = self._resolve_static(path)
            if res is not None:
                if res[0] == "FORBIDDEN":
                    return self.send_error(HTTPStatus.FORBIDDEN)
                return self._serve_file_with_range(res[0], res[1])

            # --- Health & System Info ---
            if path == "/api/health":
                return self._send_json(
                    {
                        "status": "ok",
                        "version": APP_VERSION,
                        "dem_source": ctx.dem.source_label,
                        "pmtiles_ready": ctx.pmtiles_path.exists(),
                        "db": ctx.db.get_db_stats(),
                    }
                )

            # --- SRTM DEM ---
            if path == "/api/dem/elevation":
                lat = _f(q, "lat", "16.043")
                lng = _f(q, "lng", "108.199")
                elev = ctx.dem.get_elevation(lat, lng)
                return self._send_json({"lat": lat, "lng": lng, "elevation_m": round(elev, 1)})

            # --- OSM Roads & Bridges ---
            if path == "/api/roads/geojson":
                return self._send_json(ctx.router.to_geojson(weather_state=q.get("weather", "CLEAR")))

            if path == "/api/bridges":
                return self._send_json({"bridges": ctx.router.get_bridges_list(weather_state=q.get("weather", "CLEAR"))})

            # --- SQLite Personnel ---
            if path == "/api/db/stats":
                return self._send_json(ctx.db.get_db_stats())

            if path == "/api/soldiers":
                return self._send_json(
                    ctx.db.query_soldiers(
                        offset=_i(q, "offset", 0),
                        limit=_i(q, "limit", 60),
                        unit_name=q.get("unit", "ALL"),
                        role=q.get("role", "ALL"),
                        status=q.get("status", "ALL"),
                        fav_only=q.get("fav", "0") in ("1", "true", "True"),
                        search=q.get("q", "").strip(),
                    )
                )

            if path == "/api/soldiers/units":
                return self._send_json({"units": ctx.db.get_soldier_units()})

            if path == "/api/soldiers/summary":
                return self._send_json({"summary": ctx.db.get_soldier_summary()})

            if path == "/api/soldiers/regroup-pool":
                return self._send_json(ctx.db.get_regroup_pool())

            m = SOLDIER_RE.match(path)
            if m:
                s = ctx.db.get_soldier(int(m.group(1)))
                return self._send_json(s if s else {"error": "Not found"}, 200 if s else 404)

            # --- SQLite Saves & Battle Logs ---
            if path == "/api/saves":
                return self._send_json({"slots": ctx.db.list_save_slots()})

            m = SAVE_RE.match(path)
            if m:
                data = ctx.db.load_campaign_slot(int(m.group(1)))
                return self._send_json(data if data else {"error": "Empty slot"}, 200 if data else 404)

            if path == "/api/logs":
                return self._send_json({"logs": ctx.db.get_battle_logs(limit=_i(q, "limit", 120))})

            if path == "/api/promotions/history":
                return self._send_json({"history": ctx.db.list_promotion_history(limit=_i(q, "limit", 30))})

            self.send_error(HTTPStatus.NOT_FOUND, f"Unknown endpoint: {path}")

        # ---------------------------------------------------------------- POST routes
        def _handle_post(self) -> None:
            path = urllib.parse.urlparse(self.path).path
            body = self._read_json()

            # --- SRTM DEM ---
            if path == "/api/dem/los":
                return self._send_json(
                    ctx.dem.compute_los(
                        lat1=_f(body, "lat1"),
                        lng1=_f(body, "lng1"),
                        h1_agl=_f(body, "h1", 25.0),
                        lat2=_f(body, "lat2"),
                        lng2=_f(body, "lng2"),
                        h2_agl=_f(body, "h2", 25.0),
                        samples=_i(body, "samples", 64),
                        radio=bool(body.get("radio", True)),
                        h1_is_asl=bool(body.get("h1_asl", False)),
                        h2_is_asl=bool(body.get("h2_asl", False)),
                    )
                )

            if path == "/api/dem/batch-los":
                pairs = body.get("pairs", [])
                if not isinstance(pairs, list):
                    raise BadRequest("'pairs' must be a list")
                results = []
                for p in pairs[:500]:
                    r = ctx.dem.compute_los(
                        lat1=_f(p, "lat1"),
                        lng1=_f(p, "lng1"),
                        h1_agl=_f(p, "h1", 25.0),
                        lat2=_f(p, "lat2"),
                        lng2=_f(p, "lng2"),
                        h2_agl=_f(p, "h2", 25.0),
                        samples=28,
                        radio=True,
                        h1_is_asl=bool(p.get("h1_asl", False)),
                        h2_is_asl=bool(p.get("h2_asl", False)),
                        include_profile=False,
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
                return self._send_json(
                    ctx.dem.compute_radar_viewshed(
                        lat=_f(body, "lat"),
                        lng=_f(body, "lng"),
                        radius_km=_f(body, "radius_km"),
                        radar_agl_m=_f(body, "radar_agl_m", 25.0),
                        target_alt_m=_f(body, "target_alt_m", 250.0),
                        rays=_i(body, "rays", 72),
                    )
                )

            if path == "/api/dem/missile-profile":
                return self._send_json(
                    ctx.dem.compute_missile_terrain_profile(
                        lat1=_f(body, "lat1"),
                        lng1=_f(body, "lng1"),
                        lat2=_f(body, "lat2"),
                        lng2=_f(body, "lng2"),
                        weapon_label=str(body.get("weapon", "KALIBR")),
                        samples=_i(body, "samples", 28),
                    )
                )

            # --- OSM Routing & Bridges ---
            if path == "/api/route":
                return self._send_json(
                    ctx.router.compute_route(
                        start_lat=_f(body, "start_lat"),
                        start_lng=_f(body, "start_lng"),
                        end_lat=_f(body, "end_lat"),
                        end_lng=_f(body, "end_lng"),
                        weather_state=str(body.get("weather", "CLEAR")),
                    )
                )

            if path == "/api/bridges/status":
                bid = str(body.get("bridge_id", ""))
                st = str(body.get("status", "INTACT"))
                updated = ctx.router.set_bridge_status(bid, st)
                if not updated:
                    return self._send_json({"error": "Bridge not found"}, 404)
                ctx.db.set_bridge_state(bid, updated["status"])
                return self._send_json({"bridge": updated})

            if path == "/api/bridges/damage":
                bid = str(body.get("bridge_id", ""))
                updated = ctx.router.damage_bridge(bid, _i(body, "damage", 15))
                if not updated:
                    return self._send_json({"error": "Bridge not found"}, 404)
                ctx.db.set_bridge_state(bid, updated["status"])
                return self._send_json({"bridge": updated})

            # --- SQLite Personnel ---
            if path == "/api/soldiers/generate":
                seed = body.get("seed", None)
                actual = ctx.db.generate_soldiers(
                    _i(body, "count", 28000),
                    seed=int(seed) if seed not in (None, "") else None,
                    reset_promotions=bool(body.get("reset_promotions", False)),
                )
                return self._send_json({"count": actual, "db": ctx.db.get_db_stats()})

            m = SOLDIER_FAV_RE.match(path)
            if m:
                s = ctx.db.toggle_soldier_fav(int(m.group(1)))
                return self._send_json(s if s else {"error": "Not found"}, 200 if s else 404)

            if path == "/api/soldiers/casualty":
                return self._send_json(
                    ctx.db.record_casualties(
                        unit_id=str(body.get("unit_id", "")),
                        unit_name=str(body.get("unit_name", "")),
                        count=_i(body, "count", 2),
                        sim_time=str(body.get("sim_time", "")),
                        coords=str(body.get("coords", "")),
                        agent=str(body.get("agent", "Hỏa lực đối phương")),
                        biohazard=bool(body.get("biohazard", False)),
                        destroyed=bool(body.get("destroyed", False)),
                        domain=str(body.get("domain", "land")),
                        attacker_dist_km=_f(body, "attacker_dist_km", 50.0),
                        sub_deep=bool(body.get("sub_deep", False)),
                    )
                )

            if path == "/api/soldiers/regroup":
                return self._send_json(
                    ctx.db.regroup_veterans(
                        target_unit_id=str(body.get("target_unit_id", "")),
                        target_unit_name=str(body.get("target_unit_name", "Đơn vị tái biên chế")),
                        count=_i(body, "count", 30),
                        sim_time=str(body.get("sim_time", "")),
                    )
                )

            if path == "/api/soldiers/reset-casualties":
                ctx.db.reset_all_casualties()
                return self._send_json({"ok": True})

            if path == "/api/soldiers/reinforce":
                return self._send_json(
                    ctx.db.reinforce_unit_soldiers(
                        unit_id=str(body.get("unit_id", "")),
                        unit_name=str(body.get("unit_name", "Đơn vị tiền phương")),
                        role=str(body.get("role", "Bộ binh")),
                        vehicle=str(body.get("vehicle", "Khí tài biên chế bổ sung")),
                        count=_i(body, "count", 25),
                        source_region=str(body.get("source_region", "Dự bị động viên")),
                    )
                )

            # --- SQLite Campaign Saves & Battle Logs ---
            m = SAVE_RE.match(path)
            if m:
                slot = int(m.group(1))
                meta = body.get("meta") or {}
                return self._send_json(
                    ctx.db.save_campaign_slot(
                        slot_id=slot,
                        title=f"SAVE SLOT #{slot}" if slot > 0 else "AUTO-SAVE",
                        scenario_name=str(meta.get("scen", "Chiến dịch STRATCOM")),
                        sim_time=str(meta.get("time", "")),
                        payload=body,
                    )
                )

            if path == "/api/logs":
                lid = ctx.db.append_battle_log(
                    sim_time=str(body.get("sim_time", "")),
                    message=str(body.get("message", "")),
                    category=str(body.get("category", "C2")),
                )
                return self._send_json({"id": lid})

            # --- UI liveness (launcher watchdog) ---
            if path == "/api/heartbeat":
                ctx.last_heartbeat = time.monotonic()
                ctx.bye_at = None
                return self._send_json({"ok": True})

            if path == "/api/bye":
                ctx.bye_at = time.monotonic()
                return self._send_json({"ok": True})

            if path == "/api/logs/batch":
                entries = body.get("entries", [])
                if not isinstance(entries, list):
                    raise BadRequest("'entries' must be a list")
                n = ctx.db.append_battle_logs(entries)
                return self._send_json({"inserted": n})

            if path == "/api/promotions/nominate":
                ids = body.get("active_unit_ids")
                return self._send_json(
                    {
                        "proposals": ctx.db.nominate_promotions(
                            count=_i(body, "count", 3),
                            hq_integrity=_i(body, "hq_integrity", 75),
                            enemy_kia=_i(body, "enemy_kia", 0),
                            active_unit_ids=[str(x) for x in ids] if isinstance(ids, list) else None,
                        )
                    }
                )

            if path == "/api/promotions/decide":
                res = ctx.db.apply_promotion_decision(
                    stt=_i(body, "stt", 0),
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
    host = os.environ.get("STRATCOM_HOST", "127.0.0.1") or "127.0.0.1"
    server = ThreadingHTTPServer((host, port), make_handler(ctx))
    server.daemon_threads = True
    actual_port = server.server_address[1]
    return server, actual_port, ctx
