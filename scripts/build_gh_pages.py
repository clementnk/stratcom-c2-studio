"""
Builds the 100% static, zero-backend, PWA-ready GitHub Pages bundle in `docs/`.
- Exports real Vietnam SRTM DEM elevation grid (compact grid sampled from vietnam_srtm_dem.npz)
- Exports real Vietnam OSM road graph & 14 bridges from app/backend/osm_routing.py
- Injects `00-static-shim.js` that intercepts `/api/*` calls seamlessly in-browser
- Generates PWA manifest.json + apple-touch-icon.png (180x180 & 512x512) for iPhone 13 & Honor Play Home Screen
- Copies vietnam_tactical.pmtiles & rewrites all URLs to relative paths for GitHub Pages subpath hosting.
"""
import json
import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "app"))

from backend.dem_engine import SRTMDEMEngine
from backend.osm_routing import ROAD_NODES, ROAD_EDGES_DEF, DEFAULT_BRIDGES

WEB_SRC = ROOT / "app" / "web"
DATA_SRC = ROOT / "app" / "data"
DOCS = ROOT / "docs"


def make_pwa_icons(assets_dir: Path):
    for size in (180, 512):
        img = Image.new("RGBA", (size, size), (8, 9, 11, 255))
        draw = ImageDraw.Draw(img)
        cx, cy = size // 2, size // 2
        # Outer tactical radar rings
        for frac, col in ((0.44, (148, 185, 79, 220)), (0.31, (148, 185, 79, 130)), (0.18, (167, 209, 90, 180))):
            r = int(size * frac)
            draw.ellipse((cx - r, cy - r, cx + r, cy + r), outline=col, width=max(2, size // 64))
        # Crosshair lines
        pad = int(size * 0.08)
        draw.line((cx, pad, cx, size - pad), fill=(148, 185, 79, 140), width=max(2, size // 90))
        draw.line((pad, cy, size - pad, cy), fill=(148, 185, 79, 140), width=max(2, size // 90))
        # Radar sweep wedge
        r_sw = int(size * 0.43)
        draw.pieslice((cx - r_sw, cy - r_sw, cx + r_sw, cy + r_sw), start=220, end=270, fill=(148, 185, 79, 80))
        # Center bright tactical blip
        br = max(4, size // 22)
        draw.ellipse((cx - br, cy - br, cx + br, cy + br), fill=(167, 209, 90, 255))
        img.save(assets_dir / f"icon-{size}.png", format="PNG")


def sample_compact_dem():
    """Samples a compact 130x110 real SRTM elevation grid covering Vietnam (lat 8.0..23.5, lng 102.0..115.0)."""
    dem = SRTMDEMEngine(DATA_SRC)
    lat_min, lat_max = 8.0, 23.5
    lng_min, lng_max = 102.0, 115.0
    rows, cols = 130, 110
    grid = []
    for r in range(rows):
        lat = lat_min + (lat_max - lat_min) * (r / (rows - 1))
        row_vals = []
        for c in range(cols):
            lng = lng_min + (lng_max - lng_min) * (c / (cols - 1))
            row_vals.append(int(round(dem.get_elevation(lat, lng))))
        grid.append(row_vals)
    return {
        "latMin": lat_min, "latMax": lat_max,
        "lngMin": lng_min, "lngMax": lng_max,
        "rows": rows, "cols": cols,
        "grid": grid,
    }


STATIC_SHIM_TEMPLATE = r"""// STRATCOM C2 Studio — 00-static-shim.js
// Enables 100% standalone client-side operation on GitHub Pages (zero Python backend required).
// Intercepts /api/* requests with real client-side SRTM DEM, OSM A* Routing, and Persistent Personnel/Saves.
(function () {
  const DEM_DATA = __DEM_JSON__;
  const OSM_NODES = __OSM_NODES_JSON__;
  const OSM_EDGES_DEF = __OSM_EDGES_JSON__;
  const OSM_BRIDGES_INIT = __OSM_BRIDGES_JSON__;

  const EARTH_R = 6371000.0;
  const RADIO_R = EARTH_R * (4.0 / 3.0);

  function havKm(lat1, lng1, lat2, lng2) {
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
    return 6371.0 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  }

  // ==================== 1. CLIENT-SIDE SRTM DEM ENGINE ====================
  function getElevation(lat, lng) {
    const { latMin, latMax, lngMin, lngMax, rows, cols, grid } = DEM_DATA;
    if (lat < latMin || lat > latMax || lng < lngMin || lng > lngMax) return 0;
    const fy = ((lat - latMin) / (latMax - latMin)) * (rows - 1);
    const fx = ((lng - lngMin) / (lngMax - lngMin)) * (cols - 1);
    const r0 = Math.min(rows - 2, Math.max(0, Math.floor(fy)));
    const c0 = Math.min(cols - 2, Math.max(0, Math.floor(fx)));
    const ty = fy - r0, tx = fx - c0;
    const v00 = grid[r0][c0], v10 = grid[r0][c0 + 1];
    const v01 = grid[r0 + 1][c0], v11 = grid[r0 + 1][c0 + 1];
    const v = v00 * (1 - tx) * (1 - ty) + v10 * tx * (1 - ty) + v01 * (1 - tx) * ty + v11 * tx * ty;
    return Math.max(0, v);
  }

  function computeLos(lat1, lng1, h1, lat2, lng2, h2, samples = 48, radio = true) {
    const distKm = havKm(lat1, lng1, lat2, lng2);
    const distM = distKm * 1000;
    const rEff = radio ? RADIO_R : EARTH_R;
    const e1 = getElevation(lat1, lng1), e2 = getElevation(lat2, lng2);
    const z1 = e1 + h1, z2 = e2 + h2;
    if (distM < 10) {
      return { clear: true, distance_km: +distKm.toFixed(2), start_elev_m: +e1.toFixed(1), end_elev_m: +e2.toFixed(1), max_terrain_m: +Math.max(e1, e2).toFixed(1), max_obstruction_m: 0, obstruction_point: null, profile: [] };
    }
    const n = Math.max(8, Math.min(96, samples));
    const profile = [];
    let maxObstr = 0, maxTerr = Math.max(e1, e2), obstrPt = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const la = lat1 + (lat2 - lat1) * t;
      const lo = lng1 + (lng2 - lng1) * t;
      const dM = distM * t;
      const g = getElevation(la, lo);
      if (g > maxTerr) maxTerr = g;
      const bulge = (dM * (distM - dM)) / (2 * rEff);
      const ray = z1 + (z2 - z1) * t;
      if (i > 0 && i < n) {
        const diff = (g + bulge) - ray;
        if (diff > maxObstr) {
          maxObstr = diff;
          obstrPt = { lat: +la.toFixed(5), lng: +lo.toFixed(5), dist_km: +(dM / 1000).toFixed(2), ground_m: +g.toFixed(1), ray_m: +(ray - bulge).toFixed(1) };
        }
      }
      profile.push({ dist_km: +(dM / 1000).toFixed(2), ground_m: +g.toFixed(1), ray_m: +(ray - bulge).toFixed(1), lat: +la.toFixed(5), lng: +lo.toFixed(5) });
    }
    return {
      clear: maxObstr <= 0,
      distance_km: +distKm.toFixed(2),
      start_elev_m: +e1.toFixed(1),
      end_elev_m: +e2.toFixed(1),
      max_terrain_m: +maxTerr.toFixed(1),
      max_obstruction_m: +maxObstr.toFixed(1),
      obstruction_point: obstrPt,
      profile
    };
  }

  function computeViewshed(lat, lng, radiusKm, radarAgl = 25, targetAlt = 250, rays = 48) {
    const rGround = getElevation(lat, lng);
    const zR = rGround + radarAgl;
    const cosL = Math.cos(lat * Math.PI / 180);
    const ring = [];
    let ratioSum = 0;
    const steps = 18;
    for (let i = 0; i < rays; i++) {
      const az = (2 * Math.PI * i) / rays;
      const dLatKm = Math.cos(az) / 111.32;
      const dLngKm = Math.sin(az) / (111.32 * Math.max(0.1, cosL));
      let maxAng = -1e9, maxClear = 0;
      for (let s = 1; s <= steps; s++) {
        const dKm = (radiusKm * s) / steps;
        const dM = dKm * 1000;
        const g = getElevation(lat + dLatKm * dKm, lng + dLngKm * dKm);
        const drop = (dM * dM) / (2 * RADIO_R);
        const zT = Math.max(g + targetAlt, targetAlt) - drop;
        if ((zT - zR) / dM >= maxAng) maxClear = dKm;
        const tAng = (g - drop - zR) / dM;
        if (tAng > maxAng) maxAng = tAng;
      }
      const eff = Math.max(radiusKm * 0.12, maxClear);
      ratioSum += (eff / radiusKm) ** 2;
      ring.push([+(lng + dLngKm * eff).toFixed(5), +(lat + dLatKm * eff).toFixed(5)]);
    }
    if (ring.length) ring.push(ring[0]);
    return { coords: ring, shadow_pct: +Math.max(0, Math.min(100, (1 - ratioSum / rays) * 100)).toFixed(1), radar_elev_m: +rGround.toFixed(1) };
  }

  function computeMissileProfile(lat1, lng1, lat2, lng2, weapon = 'KALIBR', samples = 24) {
    const isCruise = ['KALIBR', 'KH-31A', 'ASM', 'MSL'].includes(weapon);
    const agl = weapon === 'KALIBR' ? 85 : (weapon === 'KH-31A' || weapon === 'ASM' ? 120 : 160);
    const peak = weapon === 'SAM-48N6' ? 18000 : (weapon === 'R-77' ? 12000 : 6500);
    const waypoints = [];
    let maxG = 0, masked = 0;
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const la = lat1 + (lat2 - lat1) * t, lo = lng1 + (lng2 - lng1) * t;
      const g = getElevation(la, lo);
      if (g > maxG) maxG = g;
      const asl = isCruise ? Math.max(g + agl, 35) : Math.max(g + 50, 4 * t * (1 - t) * peak);
      if (isCruise && g > 150) masked++;
      waypoints.push({ t: +t.toFixed(3), lat: +la.toFixed(5), lng: +lo.toFixed(5), ground_m: +g.toFixed(1), alt_asl_m: +asl.toFixed(1), alt_agl_m: +(asl - g).toFixed(1) });
    }
    return { weapon, mode: isCruise ? 'TERRAIN-FOLLOWING (TERCOM)' : 'BALLISTIC', distance_km: +havKm(lat1, lng1, lat2, lng2).toFixed(2), max_terrain_m: +maxG.toFixed(1), terrain_masking_pct: +((masked / (samples + 1)) * 100).toFixed(1), waypoints };
  }

  // ==================== 2. CLIENT-SIDE OSM ROAD ROUTING & BRIDGES ====================
  const BRIDGES = {};
  OSM_BRIDGES_INIT.forEach(b => { BRIDGES[b.id] = { ...b, hp: 100 }; });
  const ADJ = {};
  Object.keys(OSM_NODES).forEach(k => { ADJ[k] = []; });
  const EDGES = OSM_EDGES_DEF.map((e, idx) => {
    const [u, v, road, cls, speed_kmh, bridge_id, flood_prone] = e;
    const nu = OSM_NODES[u], nv = OSM_NODES[v];
    const obj = { id: `E-${idx}`, u, v, road, cls, speed_kmh, dist_km: +havKm(nu.lat, nu.lng, nv.lat, nv.lng).toFixed(2), bridge_id, flood_prone };
    ADJ[u].push({ ...obj, to: v });
    ADJ[v].push({ ...obj, to: u });
    return obj;
  });

  function isEdgeBlocked(ed, wx) {
    if (ed.bridge_id && BRIDGES[ed.bridge_id]) {
      const b = BRIDGES[ed.bridge_id];
      if (b.status === 'DESTROYED') return [true, `Cầu bị đánh sập: ${b.name}`];
      if (wx === 'FLASH_FLOOD' && b.flood_prone) return [true, `Ngập lũ quét chia cắt: ${b.name}`];
    }
    if (wx === 'FLASH_FLOOD' && ed.flood_prone) return [true, `Tuyến ${ed.road} ngập sâu do Lũ quét`];
    return [false, ''];
  }

  function nearestNode(lat, lng) {
    let best = '', bd = 1e9;
    for (const [id, n] of Object.entries(OSM_NODES)) {
      const d = havKm(lat, lng, n.lat, n.lng);
      if (d < bd) { bd = d; best = id; }
    }
    return [best, bd];
  }

  function computeRoute(sLat, sLng, eLat, eLng, wx = 'CLEAR') {
    const direct = havKm(sLat, sLng, eLat, eLng);
    if (direct < 2.2) return { routed: true, cut_off: false, distance_km: +direct.toFixed(2), waypoints: [[sLat, sLng], [eLat, eLng]], roads: ['Cơ động nội khu'], bridges_crossed: [], detour_reason: '' };
    const [sn, ds] = nearestNode(sLat, sLng);
    const [en, de] = nearestNode(eLat, eLng);
    if (sn === en) return { routed: true, cut_off: false, distance_km: +direct.toFixed(2), waypoints: [[sLat, sLng], [OSM_NODES[sn].lat, OSM_NODES[sn].lng], [eLat, eLng]], roads: [OSM_NODES[sn].name], bridges_crossed: [], detour_reason: '' };

    function astar(ignoreBlocks) {
      const gScore = { [sn]: 0 }, came = {}, closed = new Set();
      const open = [[0, sn]];
      const blockedReasons = [];
      while (open.length) {
        open.sort((a, b) => a[0] - b[0]);
        const [, cur] = open.shift();
        if (cur === en) {
          const pNodes = [cur], pEdges = [];
          let c = cur;
          while (came[c]) { pEdges.push(came[c].ed); pNodes.push(came[c].prev); c = came[c].prev; }
          pNodes.reverse(); pEdges.reverse();
          return { pNodes, pEdges, blockedReasons };
        }
        if (closed.has(cur)) continue;
        closed.add(cur);
        for (const ed of ADJ[cur]) {
          if (!ignoreBlocks) {
            const [blk, rsn] = isEdgeBlocked(ed, wx);
            if (blk) { if (rsn && !blockedReasons.includes(rsn)) blockedReasons.push(rsn); continue; }
          }
          const ng = gScore[cur] + ed.dist_km / Math.max(15, ed.speed_kmh);
          if (ng < (gScore[ed.to] ?? 1e12)) {
            gScore[ed.to] = ng;
            came[ed.to] = { prev: cur, ed };
            const h = havKm(OSM_NODES[ed.to].lat, OSM_NODES[ed.to].lng, OSM_NODES[en].lat, OSM_NODES[en].lng) / 100;
            open.push([ng + h, ed.to]);
          }
        }
      }
      return { pNodes: null, pEdges: null, blockedReasons };
    }

    const r = astar(false);
    if (!r.pNodes) {
      return { routed: false, cut_off: true, distance_km: +direct.toFixed(2), waypoints: [], roads: [], bridges_crossed: [], detour_reason: r.blockedReasons[0] || 'Tuyến đường bộ bị chia cắt hoàn toàn!' };
    }
    const waypoints = [[sLat, sLng], ...r.pNodes.map(id => [OSM_NODES[id].lat, OSM_NODES[id].lng]), [eLat, eLng]];
    const roads = [...new Set(r.pEdges.map(e => e.road))];
    const totalKm = ds + r.pEdges.reduce((a, e) => a + e.dist_km, 0) + de;
    return { routed: true, cut_off: false, distance_km: +totalKm.toFixed(2), waypoints, roads, bridges_crossed: [], detour_reason: r.blockedReasons.length ? `Đã chuyển hướng tránh: ${r.blockedReasons[0]}` : '' };
  }

  // ==================== 3. CLIENT-SIDE PERSONNEL, PROMOTIONS & SAVES (PERSISTENT LOCALSTORAGE) ====================
  const HO = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương', 'Lý'];
  const DEM_M = ['Văn', 'Hữu', 'Đức', 'Minh', 'Quốc', 'Anh', 'Tuấn', 'Hoàng', 'Thanh', 'Xuân', 'Công', 'Trọng', 'Nhật', 'Gia'];
  const DEM_F = ['Thị', 'Ngọc', 'Thanh', 'Thu', 'Phương', 'Minh', 'Hoài', 'Bảo'];
  const TEN_M = ['Hùng', 'Dũng', 'Nam', 'Quân', 'Hải', 'Sơn', 'Tuấn', 'Kiên', 'Long', 'Thành', 'Đạt', 'Phúc', 'Tâm', 'Thắng', 'Cường', 'Việt', 'Khoa', 'Bình', 'Trí', 'Lâm', 'Khánh', 'Huy'];
  const TEN_F = ['Lan', 'Hoa', 'Mai', 'Linh', 'Hương', 'Trang', 'Thảo', 'Ngân', 'Vy', 'Hà'];
  const PROVS = ['Hà Nội', 'Hải Phòng', 'Nghệ An', 'Thanh Hóa', 'Quảng Bình', 'Quảng Trị', 'Huế', 'Đà Nẵng', 'Quảng Nam', 'Quảng Ngãi', 'Bình Định', 'Khánh Hòa', 'Đắk Lắk', 'TP.HCM', 'Đồng Nai', 'Cần Thơ'];
  const UNITS_META = [
    ['u-hq305', 'BCH Sư đoàn Bộ binh 305 (HQ)', 'Bộ binh', 'Xe chỉ huy bọc thép BTR-60PU'],
    ['u-bb1',   'Tiểu đoàn Bộ binh 1 (Trung đoàn 1)', 'Bộ binh', 'Xe thiết giáp BMP-1 / AK-74M'],
    ['u-arm1',  'Tiểu đoàn Tăng Thiết giáp T-90S', 'Kíp xe tăng/TG', 'Xe tăng chiến đấu chủ lực T-90S'],
    ['u-art1',  'Tiểu đoàn Pháo 152mm (Lữ đoàn 368)', 'Pháo - Phòng không', 'Lựu pháo 152mm D-20'],
    ['u-sam1',  'Tiểu đoàn Tên lửa Phòng không S-300PMU1', 'Pháo - Phòng không', 'Tổ hợp Tên lửa S-300PMU1'],
    ['u-air1',  'Biên đội Tiêm kích Su-30MK2 (Trung đoàn 929)', 'Phi công', 'Tiêm kích đa năng Su-30MK2'],
    ['u-ffg1',  'Biên đội Khinh hạm Gepard 3.9 (HQ-011)', 'Thủy thủ', 'Khinh hạm 011 Đinh Tiên Hoàng'],
    ['u-ssk1',  'Tàu ngầm Kilo 636 (HQ-182 Hồ Chí Minh)', 'Thủy thủ', 'Tàu ngầm Kilo 636'],
    ['u-log1',  'Đại đội Vận tải Hậu cần Cơ động (LOG-01)', 'Quân y & Hậu cần', 'Xe tải Kamaz 6x6 / Quân y'],
    ['u-dq1',   'Đại đội Dân quân Tự vệ Đà Nẵng', 'Dân quân Tự vệ', 'Tổ tuần tra cơ động']
  ];
  const RANKS = ['Binh nhì', 'Binh nhất', 'Hạ sĩ', 'Trung sĩ', 'Thượng sĩ', 'Thiếu úy', 'Trung úy', 'Thượng úy', 'Đại úy', 'Thiếu tá', 'Trung tá', 'Thượng tá', 'Đại tá'];

  let SOLDIERS = [];
  let PROMO_HISTORY = JSON.parse(localStorage.getItem('stratcom_gh_promos') || '[]');
  let SAVES = JSON.parse(localStorage.getItem('stratcom_gh_saves') || '{}');

  function makeRoster(count = 28000, resetPromos = false) {
    const n = Math.max(100, Math.min(50000, count));
    let seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    SOLDIERS = new Array(n);
    for (let i = 0; i < n; i++) {
      const [uid, uname, role, veh] = UNITS_META[i % UNITS_META.length];
      const fem = (role === 'Quân y & Hậu cần' && rnd() < 0.35) || rnd() < 0.06;
      const ho = HO[Math.floor(rnd() * HO.length)];
      const dem = fem ? DEM_F[Math.floor(rnd() * DEM_F.length)] : DEM_M[Math.floor(rnd() * DEM_M.length)];
      const ten = fem ? TEN_F[Math.floor(rnd() * TEN_F.length)] : TEN_M[Math.floor(rnd() * TEN_M.length)];
      const by = 1986 + Math.floor(rnd() * 21);
      const prov = PROVS[Math.floor(rnd() * PROVS.length)];
      const stt = i + 1;
      const rank = stt % 40 === 0 ? 'Thiếu tá' : (stt % 18 === 0 ? 'Đại úy' : (stt % 9 === 0 ? 'Thượng úy' : (stt % 3 === 0 ? 'Trung sĩ' : 'Binh nhất')));
      SOLDIERS[i] = {
        stt, unitId: uid, unitName: uname, role, rank,
        fullName: `${ho} ${dem} ${ten}`, gender: fem ? 'Nữ' : 'Nam', birthYear: by,
        hometown: prov, residence: `Khu vực đóng quân — ${prov}`,
        familyStatus: (by <= 1998 && rnd() < 0.65) ? 'Đã kết hôn (1 con)' : 'Độc thân',
        vehicle: veh, joinReason: 'Nghĩa vụ quân sự / Phục vụ lâu dài',
        status: 'Sẵn sàng', emotion: 'Vững vàng', morale: 78 + Math.floor(rnd() * 22),
        diary: 'Trực chiến tuyến phòng thủ, sẵn sàng nhận mệnh lệnh.', fav: false, veteranXp: 0, medReport: null
      };
    }
    if (resetPromos) { PROMO_HISTORY = []; localStorage.setItem('stratcom_gh_promos', '[]'); }
    return n;
  }
  makeRoster(28000, false);

  function jsonResp(obj, status = 200) {
    return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });
  }

  // ==================== 4. INTERCEPT /api/* CALLS ====================
  const origFetch = window.fetch.bind(window);
  window.fetch = async function (input, init = {}) {
    const urlStr = typeof input === 'string' ? input : (input && input.url) || '';
    if (!urlStr.startsWith('/api/')) return origFetch(input, init);

    const u = new URL(urlStr, window.location.origin);
    const path = u.pathname;
    const method = (init.method || 'GET').toUpperCase();
    let body = {};
    if (init.body && typeof init.body === 'string') {
      try { body = JSON.parse(init.body); } catch (_) {}
    }

    if (path === '/api/health') {
      return jsonResp({ status: 'ok', version: 'v9.7-PWA', dem_source: 'SRTM DEM (Browser Static Engine)', pmtiles_ready: true, db: { size_kb: 0, soldiers: SOLDIERS.length, battle_logs: 0, save_slots: Object.keys(SAVES).length } });
    }
    if (path === '/api/heartbeat' || path === '/api/bye' || path === '/api/logs' || path === '/api/logs/batch') {
      return jsonResp({ ok: true });
    }
    if (path === '/api/db/stats') {
      return jsonResp({ db_path: 'Browser Storage (PWA)', size_kb: Math.round((JSON.stringify(SAVES).length) / 1024), soldiers: SOLDIERS.length, battle_logs: 0, save_slots: Object.keys(SAVES).length });
    }

    // SRTM DEM
    if (path === '/api/dem/elevation') {
      const lat = parseFloat(u.searchParams.get('lat') || '16.043');
      const lng = parseFloat(u.searchParams.get('lng') || '108.199');
      return jsonResp({ lat, lng, elevation_m: +getElevation(lat, lng).toFixed(1) });
    }
    if (path === '/api/dem/los') {
      return jsonResp(computeLos(+body.lat1, +body.lng1, +(body.h1 ?? 25), +body.lat2, +body.lng2, +(body.h2 ?? 25), +(body.samples ?? 48), body.radio !== false));
    }
    if (path === '/api/dem/batch-los') {
      const results = (body.pairs || []).map(p => {
        const r = computeLos(+p.lat1, +p.lng1, +(p.h1 ?? 25), +p.lat2, +p.lng2, +(p.h2 ?? 25), 24, true);
        return { id: p.id, clear: r.clear, max_obstruction_m: r.max_obstruction_m, max_terrain_m: r.max_terrain_m };
      });
      return jsonResp({ results });
    }
    if (path === '/api/dem/radar-viewshed') {
      return jsonResp(computeViewshed(+body.lat, +body.lng, +body.radius_km, +(body.radar_agl_m ?? 25), +(body.target_alt_m ?? 250), +(body.rays ?? 48)));
    }
    if (path === '/api/dem/missile-profile') {
      return jsonResp(computeMissileProfile(+body.lat1, +body.lng1, +body.lat2, +body.lng2, body.weapon || 'KALIBR'));
    }

    // OSM Roads & Bridges
    if (path === '/api/roads/geojson') {
      const wx = u.searchParams.get('weather') || 'CLEAR';
      const features = EDGES.map(ed => {
        const [blk, reason] = isEdgeBlocked(ed, wx);
        return { type: 'Feature', properties: { id: ed.id, road: ed.road, cls: ed.cls, blocked: blk, reason, bridge_id: ed.bridge_id || '' }, geometry: { type: 'LineString', coordinates: [[OSM_NODES[ed.u].lng, OSM_NODES[ed.u].lat], [OSM_NODES[ed.v].lng, OSM_NODES[ed.v].lat]] } };
      });
      return jsonResp({ type: 'FeatureCollection', features });
    }
    if (path === '/api/bridges') {
      const wx = u.searchParams.get('weather') || 'CLEAR';
      const list = Object.values(BRIDGES).map(b => ({ ...b, effective_status: (b.status === 'INTACT' && wx === 'FLASH_FLOOD' && b.flood_prone) ? 'FLOODED' : b.status }));
      return jsonResp({ bridges: list });
    }
    if (path === '/api/bridges/status') {
      const b = BRIDGES[body.bridge_id];
      if (!b) return jsonResp({ error: 'Not found' }, 404);
      b.status = body.status || 'INTACT';
      b.hp = b.status === 'DESTROYED' ? 0 : 100;
      return jsonResp({ bridge: b });
    }
    if (path === '/api/bridges/damage') {
      const b = BRIDGES[body.bridge_id];
      if (!b) return jsonResp({ error: 'Not found' }, 404);
      b.hp = Math.max(0, (b.hp ?? 100) - (+body.damage || 15));
      if (b.hp <= 0) b.status = 'DESTROYED';
      else if (b.hp < 65) b.status = 'DAMAGED';
      return jsonResp({ bridge: b });
    }
    if (path === '/api/route') {
      return jsonResp(computeRoute(+body.start_lat, +body.start_lng, +body.end_lat, +body.end_lng, body.weather || 'CLEAR'));
    }

    // Soldiers
    if (path === '/api/soldiers/generate') {
      const actual = makeRoster(+(body.count || 28000), !!body.reset_promotions);
      return jsonResp({ count: actual });
    }
    if (path === '/api/soldiers/units') {
      return jsonResp({ units: [...new Set(SOLDIERS.map(s => s.unitName))].sort() });
    }
    if (path === '/api/soldiers/summary') {
      const grp = {};
      for (const s of SOLDIERS) {
        if (!grp[s.unitName]) grp[s.unitName] = { unit_name: s.unitName, total: 0, male: 0, female: 0, married: 0, single: 0, cas: 0, mSum: 0 };
        const g = grp[s.unitName];
        g.total++; if (s.gender === 'Nam') g.male++; else g.female++;
        if (s.familyStatus.startsWith('Đã kết hôn')) g.married++; else g.single++;
        if (s.status !== 'Sẵn sàng') g.cas++;
        g.mSum += s.morale;
      }
      return jsonResp({ summary: Object.values(grp).map(g => ({ ...g, avg_morale: Math.round(g.mSum / Math.max(1, g.total)) })) });
    }
    if (path === '/api/soldiers/reset-casualties') {
      SOLDIERS.forEach(s => { s.status = 'Sẵn sàng'; s.medReport = null; });
      return jsonResp({ ok: true });
    }
    if (path === '/api/soldiers/casualty') {
      const cnt = Math.max(1, Math.min(120, +(body.count || 2)));
      let pool = SOLDIERS.filter(s => s.unitId === body.unit_id && s.status === 'Sẵn sàng');
      if (pool.length < cnt) pool = pool.concat(SOLDIERS.filter(s => s.status === 'Sẵn sàng' && s.unitId !== body.unit_id));
      const picked = pool.slice(0, cnt);
      let kia = 0, heavy = 0, light = 0, dispersed = 0, pow = 0, infected = 0;
      const destroyed = !!body.destroyed, dom = body.domain || 'land', dist = +(body.attacker_dist_km ?? 50), bio = !!body.biohazard;
      const pK = bio ? 0.35 : (destroyed ? (dom === 'sub' && body.sub_deep ? 0.78 : (dom === 'air' ? 0.35 : (dom === 'sea' ? 0.26 : (dist < 18 ? 0.22 : 0.18)))) : 0.22);
      const pH = bio ? 0.30 : 0.18, pL = bio ? 0.12 : 0.16;
      const pD = bio ? 0.23 : (destroyed ? (dom === 'land' && dist >= 18 ? 0.44 : 0.26) : 0.10);
      for (const s of picked) {
        const r = Math.random();
        if (r < pK) { s.status = 'Hy sinh'; kia++; if (bio) infected++; }
        else if (r < pK + pH) { s.status = 'Thương nặng'; heavy++; s.veteranXp = Math.min(100, s.veteranXp + 35); if (bio) infected++; }
        else if (r < pK + pH + pL) { s.status = 'Thương nhẹ'; light++; s.veteranXp = Math.min(100, s.veteranXp + 40); }
        else if (r < pK + pH + pL + pD) { s.status = 'Tan rã'; dispersed++; s.veteranXp = Math.min(100, s.veteranXp + 55); }
        else { s.status = 'Tù binh (POW)'; pow++; s.veteranXp = Math.min(100, s.veteranXp + 20); }
        s.medReport = { time: body.sim_time || '', coords: body.coords || '', agent: body.agent || '', diagnosis: `Trạng thái: ${s.status}`, conclusion: 'Đã cập nhật hồ sơ Quân y.' };
      }
      const total = picked.length;
      return jsonResp({ kia, heavy, light, dispersed, pow, infected, total, survival_pct: +(((total - kia) / Math.max(1, total)) * 100).toFixed(1) });
    }
    if (path === '/api/soldiers/reinforce') {
      const cnt = Math.max(1, Math.min(200, +(body.count || 25)));
      const start = SOLDIERS.length + 1;
      for (let i = 0; i < cnt; i++) {
        SOLDIERS.push({
          stt: start + i, unitId: body.unit_id, unitName: body.unit_name, role: body.role || 'Bộ binh',
          rank: 'Binh nhất', fullName: `${HO[i % HO.length]} ${DEM_M[i % DEM_M.length]} ${TEN_M[i % TEN_M.length]}`,
          gender: 'Nam', birthYear: 2002, hometown: body.source_region || 'Đà Nẵng', residence: 'Tăng viện tuyến sau',
          familyStatus: 'Độc thân', vehicle: body.vehicle || 'Khí tài bổ sung', joinReason: 'Bổ sung tân binh tuyến sau',
          status: 'Sẵn sàng', emotion: 'Hăng hái', morale: 90, diary: 'Tăng viện bổ sung tiền tuyến.', fav: false, veteranXp: 0, medReport: null
        });
      }
      return jsonResp({ ok: true, added: cnt, total_soldiers: SOLDIERS.length });
    }
    if (path === '/api/soldiers/regroup') {
      const cnt = Math.max(1, Math.min(200, +(body.count || 30)));
      const avail = SOLDIERS.filter(s => s.status === 'Tan rã' || s.status === 'Thương nhẹ' || s.status === 'Thương nặng').slice(0, cnt);
      if (!avail.length) return jsonResp({ ok: false, regrouped: 0, avg_xp: 0, message: 'Chưa có binh sĩ Tan rã / Thương binh hồi phục nào để gom!' });
      let xpSum = 0;
      avail.forEach(s => { s.status = 'Sẵn sàng'; s.unitId = body.target_unit_id; s.unitName = body.target_unit_name; s.veteranXp = Math.min(100, (s.veteranXp || 30) + 10); xpSum += s.veteranXp; });
      return jsonResp({ ok: true, regrouped: avail.length, avg_xp: Math.round(xpSum / avail.length) });
    }
    if (path === '/api/soldiers') {
      const offset = parseInt(u.searchParams.get('offset') || '0', 10);
      const limit = parseInt(u.searchParams.get('limit') || '60', 10);
      const unit = u.searchParams.get('unit') || 'ALL';
      const role = u.searchParams.get('role') || 'ALL';
      const status = u.searchParams.get('status') || 'ALL';
      const fav = u.searchParams.get('fav') === '1';
      const q = (u.searchParams.get('q') || '').trim().toLowerCase();
      const filtered = SOLDIERS.filter(s => {
        if (fav && !s.fav) return false;
        if (unit !== 'ALL' && s.unitName !== unit) return false;
        if (role !== 'ALL' && s.role !== role) return false;
        if (status === 'CASUALTY' && s.status === 'Sẵn sàng') return false;
        if (status !== 'ALL' && status !== 'CASUALTY' && s.status !== status) return false;
        if (q && !(s.fullName.toLowerCase().includes(q) || s.hometown.toLowerCase().includes(q) || s.vehicle.toLowerCase().includes(q))) return false;
        return true;
      });
      return jsonResp({ total: SOLDIERS.length, filtered: filtered.length, offset, limit, items: filtered.slice(offset, offset + limit) });
    }
    const mFav = path.match(/^\/api\/soldiers\/(\d+)\/fav$/);
    if (mFav) {
      const s = SOLDIERS.find(x => x.stt === +mFav[1]);
      if (s) { s.fav = !s.fav; return jsonResp(s); }
      return jsonResp({ error: 'Not found' }, 404);
    }
    const mSol = path.match(/^\/api\/soldiers\/(\d+)$/);
    if (mSol) {
      const s = SOLDIERS.find(x => x.stt === +mSol[1]);
      return jsonResp(s || { error: 'Not found' }, s ? 200 : 404);
    }

    // Promotions
    if (path === '/api/promotions/nominate') {
      const count = +(body.count || 3), hqInt = +(body.hq_integrity || 75);
      const meritP = Math.max(0.28, Math.min(0.85, hqInt / 115));
      const healthy = SOLDIERS.filter(s => s.status === 'Sẵn sàng');
      const proposals = [];
      for (let i = 0; i < count && healthy.length; i++) {
        const s = healthy[Math.floor(Math.random() * healthy.length)];
        const r = Math.random();
        const origin = r < meritP ? 'MERIT' : (r < meritP + (1 - meritP) * 0.55 ? 'NEPOTISM' : 'BRIBERY');
        const idx = RANKS.indexOf(s.rank);
        const newRank = RANKS[Math.min(RANKS.length - 1, idx >= 0 ? idx + 1 : 6)];
        const bribe = origin === 'BRIBERY' ? 40 : 0;
        proposals.push({
          id: `PRM-${Date.now()}-${i}-${s.stt}`, stt: s.stt, unitId: s.unitId, unitName: s.unitName,
          fullName: s.fullName, role: s.role, hometown: s.hometown, morale: s.morale,
          oldRank: s.rank, newRank,
          officialReason: origin === 'MERIT' ? 'Lập chiến công xuất sắc tại tuyến đầu.' : 'Hoàn thành công tác hậu phương và tham mưu báo cáo.',
          combatScore: origin === 'MERIT' ? 90 : 42, fieldHours: origin === 'MERIT' ? 96 : 6,
          clue: origin === 'MERIT' ? 'Đồng đội tín nhiệm cao.' : (origin === 'NEPOTISM' ? 'Có người thân công tác cấp trên.' : 'Phát hiện khoản tài trợ ngầm bất minh.'),
          intelReport: origin === 'MERIT' ? 'XÁC MINH THỰC LỰC: Xứng đáng thăng cấp!' : (origin === 'NEPOTISM' ? 'CẢNH BÁO QUEN BIẾT: Không tham chiến thực tế.' : `CẢNH BÁO ĐÚT LÓT (${bribe} Tỷ): Chạy quân hàm!`),
          trueOrigin: origin, bribeOfferB: bribe, investigated: false, status: 'PENDING'
        });
      }
      return jsonResp({ proposals });
    }
    if (path === '/api/promotions/decide') {
      const s = SOLDIERS.find(x => x.stt === +body.stt);
      if (!s) return jsonResp({ error: 'Not found' }, 404);
      const oldRank = s.rank;
      if (body.decision === 'APPROVE') s.rank = body.new_rank;
      PROMO_HISTORY.unshift({ soldier_stt: s.stt, full_name: s.fullName, old_rank: oldRank, new_rank: body.new_rank, true_origin: body.true_origin, decision: body.decision, sim_time: body.sim_time || '' });
      PROMO_HISTORY = PROMO_HISTORY.slice(0, 40);
      localStorage.setItem('stratcom_gh_promos', JSON.stringify(PROMO_HISTORY));
      return jsonResp({ ok: true, fullName: s.fullName, oldRank, newRank: s.rank, note: 'Đã lưu quyết định thăng quân hàm!' });
    }
    if (path === '/api/promotions/history') {
      return jsonResp({ history: PROMO_HISTORY });
    }

    // Save Slots (localStorage)
    if (path === '/api/saves') {
      const slots = Object.entries(SAVES).map(([k, v]) => ({ slot_id: +k, scenario_name: v.meta?.scen || 'Chiến dịch', sim_time: v.meta?.time || '', saved_at: v.saved_at || '' }));
      return jsonResp({ slots });
    }
    const mSave = path.match(/^\/api\/saves\/(\d+)$/);
    if (mSave) {
      const slot = mSave[1];
      if (method === 'POST') {
        SAVES[slot] = { ...body, saved_at: new Date().toLocaleString('vi-VN') };
        localStorage.setItem('stratcom_gh_saves', JSON.stringify(SAVES));
        return jsonResp({ slot_id: +slot, saved_at: SAVES[slot].saved_at });
      }
      return jsonResp(SAVES[slot] || { error: 'Empty' }, SAVES[slot] ? 200 : 404);
    }

    return jsonResp({ error: 'Unhandled static API: ' + path }, 404);
  };
})();
"""


def main():
    if DOCS.exists():
        shutil.rmtree(DOCS)
    DOCS.mkdir(parents=True, exist_ok=True)

    # 1. Copy web assets (100% Pure Vector Map — zero heavy raster PMTiles!)
    shutil.copytree(WEB_SRC / "vendor", DOCS / "vendor")
    shutil.copytree(WEB_SRC / "assets", DOCS / "assets")

    # 2. Generate PWA icons & manifest.json
    make_pwa_icons(DOCS / "assets")
    manifest = {
        "name": "STRATCOM LOGISTICS C2 — Tổng cục Hậu cần",
        "short_name": "STRATCOM LOG",
        "description": "Mô phỏng Tổng cục Hậu cần & Công nghiệp Quốc phòng — Bản đồ Vector GPU, Xưởng SX, Đặt mua & Vận tải 3 cấp",
        "start_url": "./index.html",
        "scope": "./",
        "display": "standalone",
        "orientation": "any",
        "background_color": "#08090B",
        "theme_color": "#08090B",
        "icons": [
            {"src": "./assets/icon-180.png", "sizes": "180x180", "type": "image/png"},
            {"src": "./assets/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"},
        ],
    }
    (DOCS / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    # 3. Build 00-static-shim.js with real SRTM DEM grid & OSM road graph
    dem_compact = sample_compact_dem()
    shim_js = (
        STATIC_SHIM_TEMPLATE
        .replace("__DEM_JSON__", json.dumps(dem_compact, separators=(",", ":")))
        .replace("__OSM_NODES_JSON__", json.dumps(ROAD_NODES, ensure_ascii=False, separators=(",", ":")))
        .replace("__OSM_EDGES_JSON__", json.dumps(ROAD_EDGES_DEF, ensure_ascii=False, separators=(",", ":")))
        .replace("__OSM_BRIDGES_JSON__", json.dumps(DEFAULT_BRIDGES, ensure_ascii=False, separators=(",", ":")))
    )
    (DOCS / "assets" / "js" / "00-static-shim.js").write_text(shim_js, encoding="utf-8")

    # 4. Patch docs/index.html for relative paths + PWA manifest + apple-touch-icon + 00-static-shim.js
    idx = (WEB_SRC / "index.html").read_text(encoding="utf-8")
    idx = idx.replace('href="/vendor/', 'href="./vendor/')
    idx = idx.replace('src="/vendor/', 'src="./vendor/')
    idx = idx.replace('href="/assets/', 'href="./assets/')
    idx = idx.replace('src="/assets/', 'src="./assets/')
    idx = idx.replace(
        '<meta name="theme-color" content="#08090B" />',
        '<meta name="theme-color" content="#08090B" />\n'
        '  <meta name="apple-mobile-web-app-title" content="STRATCOM C2" />\n'
        '  <link rel="manifest" href="./manifest.json" />\n'
        '  <link rel="apple-touch-icon" sizes="180x180" href="./assets/icon-180.png" />',
    )
    idx = idx.replace(
        '<script src="./assets/js/01-state.js"></script>',
        '<script src="./assets/js/00-static-shim.js"></script>\n  <script src="./assets/js/01-state.js"></script>',
    )
    # Cache-bust JS & CSS so iPhone Safari / Android Chrome always load the latest release immediately
    idx = idx.replace('.js"></script>', '.js?v=16"></script>').replace('app.css" />', 'app.css?v=16" />')
    (DOCS / "index.html").write_text(idx, encoding="utf-8")

    # 5. Patch docs/assets/js/02-map.js so PMTiles URL resolves relative to GitHub Pages subpath!
    map_js_path = DOCS / "assets" / "js" / "02-map.js"
    map_js = map_js_path.read_text(encoding="utf-8")
    map_js = map_js.replace(
        "const pmtilesUrl = `pmtiles://${window.location.origin}/tiles/vietnam_tactical.pmtiles`;",
        "const pmtilesUrl = `pmtiles://${new URL('./tiles/vietnam_tactical.pmtiles', window.location.href).href}`;",
    )
    map_js_path.write_text(map_js, encoding="utf-8")

    # 6. Add .nojekyll so GitHub Pages serves everything cleanly without Jekyll processing
    (DOCS / ".nojekyll").write_text("", encoding="utf-8")

    total_kb = sum(p.stat().st_size for p in DOCS.rglob("*") if p.is_file()) / 1024
    print(f"[OK] Built GitHub Pages bundle in docs/ ({total_kb:.1f} KB total)")


if __name__ == "__main__":
    main()
