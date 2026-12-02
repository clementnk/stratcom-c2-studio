"""
Transforms stratcom_c2_studio_v8_8_theater_redeploy_hold_pos_point_defense.html
into the 100% offline, MapLibre GL + PMTiles + SRTM DEM + OSM Routing + SQLite
desktop application frontend at app/web/index.html.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC_HTML = ROOT / "stratcom_c2_studio_v8_8_theater_redeploy_hold_pos_point_defense.html"
OUT_HTML = ROOT / "app" / "web" / "index.html"


def replace_once(text: str, old: str, new: str, label: str) -> str:
    if old not in text:
        raise RuntimeError(f"Pattern not found for [{label}]")
    return text.replace(old, new, 1)


def replace_between(text: str, start_marker: str, end_marker: str, replacement: str, label: str) -> str:
    i1 = text.find(start_marker)
    if i1 == -1:
        raise RuntimeError(f"Start marker not found for [{label}]: {start_marker[:60]}")
    i2 = text.find(end_marker, i1)
    if i2 == -1:
        raise RuntimeError(f"End marker not found for [{label}]: {end_marker[:60]}")
    return text[:i1] + replacement + text[i2:]


def main():
    html = SRC_HTML.read_text(encoding="utf-8")

    # 1. Offline Head + MapLibre GL + PMTiles + Tailwind (Zero CDN)
    html = replace_between(
        html,
        "  <title>STRATCOM C2 STUDIO v8.8",
        "  <style>",
        """  <title>STRATCOM C2 STUDIO v9.0 — Offline Desktop (MapLibre GL + PMTiles + SRTM DEM + OSM + SQLite)</title>

  <!-- 100% Offline Local Assets (Zero Internet Required) -->
  <script src="/vendor/tailwindcss.js"></script>
  <link rel="stylesheet" href="/vendor/maplibre-gl.css" />
  <script src="/vendor/maplibre-gl.js"></script>
  <script src="/vendor/pmtiles.js"></script>

""",
        "head_assets",
    )

    # 2. CSS updates for MapLibre GL, IR/Topo filters, LOS Elevation Profile HUD, Bridge markers
    html = replace_between(
        html,
        "    /* Dark Tactical Map & IR Filter */",
        "    /* HUD Reticle & Overlay */",
        """    /* Dark Tactical Map (MapLibre GL WebGL) & IR/Topo Filter */
    #map { width: 100%; height: 100%; background: #090C10; }
    #map.map-ir-mode .maplibregl-canvas {
      filter: contrast(1.18) brightness(0.92) saturate(0.95);
    }
    #map.map-topo-dark .maplibregl-canvas {
      filter: hue-rotate(-18deg) contrast(1.28) brightness(1.06) saturate(1.15);
    }
    .maplibregl-ctrl-group {
      background: #14171C !important;
      border: 1px solid #2B313B !important;
    }
    .maplibregl-ctrl-group button {
      background: #14171C !important;
      color: #D1D5DB !important;
      border-bottom-color: #2B313B !important;
    }
    .maplibregl-ctrl-group button:hover { background: #20252D !important; }
    .maplibregl-ctrl-icon { filter: invert(0.85); }
    .maplibregl-ctrl-attrib {
      background: rgba(10, 12, 15, 0.72) !important;
      color: #6B7280 !important;
      font-size: 9px !important;
    }
    .maplibregl-ctrl-attrib a { color: #94B94F !important; }
    .maplibregl-popup-content {
      background: #111419 !important;
      color: #E5E7EB !important;
      border: 1px solid #343A46 !important;
      border-radius: 3px !important;
      padding: 6px 9px !important;
      font-family: 'Consolas', 'IBM Plex Mono', monospace !important;
      font-size: 10px !important;
      box-shadow: 0 8px 20px rgba(0,0,0,0.75) !important;
    }
    .maplibregl-popup-tip { border-top-color: #111419 !important; }
    .mono { font-family: 'Cascadia Mono', 'Consolas', 'IBM Plex Mono', monospace; }

    /* Bridge Tactical Marker */
    .bridge-marker {
      display: flex; align-items: center; gap: 3px;
      padding: 1px 5px; border-radius: 2px;
      font-family: 'Consolas', monospace; font-size: 8.5px; font-weight: 700;
      cursor: pointer; white-space: nowrap;
      background: rgba(10, 13, 18, 0.88);
      border: 1px solid #38BDF8; color: #38BDF8;
      box-shadow: 0 2px 6px rgba(0,0,0,0.65);
    }
    .bridge-marker.brg-flooded { border-color: #FB923C; color: #FDBA74; background: rgba(67, 20, 7, 0.9); }
    .bridge-marker.brg-destroyed { border-color: #EF4444; color: #FCA5A5; background: rgba(69, 10, 10, 0.92); text-decoration: line-through; }

    /* SRTM LOS Elevation Profile Overlay */
    #los-profile-panel {
      display: none;
      position: absolute;
      bottom: 34px;
      left: 12px;
      width: 390px;
      max-width: calc(100% - 24px);
      background: rgba(11, 14, 18, 0.94);
      border: 1px solid #343A46;
      border-radius: 4px;
      z-index: 1600;
      pointer-events: auto;
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.8);
    }
    #los-profile-panel.open { display: block; }

    /* Zombie / Biohazard Tactical Theme */
    .atc-zombie { color: #C084FC; }
    .atc-zombie .atc-icon-box {
      background: rgba(59, 7, 100, 0.88);
      border-color: #C084FC;
      box-shadow: 0 0 12px rgba(192, 132, 252, 0.55);
    }
    .r-chip.bio {
      background: rgba(168, 85, 247, 0.16);
      color: #D8B4FE;
      border-color: rgba(168, 85, 247, 0.6);
    }
    .r-chip.bio:hover { background: rgba(168, 85, 247, 0.30); color: #F5F3FF; }
    .r-chip.bio.active {
      background: rgba(168, 85, 247, 0.36);
      color: #FFFFFF;
      border-color: #C084FC;
      box-shadow: 0 0 10px rgba(168, 85, 247, 0.45);
    }
    #wx-map-overlay.wx-biohazard {
      box-shadow: inset 0 0 58px rgba(147, 51, 234, 0.38);
      background: radial-gradient(circle at 50% 50%, rgba(168, 85, 247, 0.04), rgba(88, 28, 135, 0.16));
    }

""",
        "maplibre_css",
    )

    # 3. Header version badge -> v9.5 OFFLINE + BIO/ZOMBIE + HQ-CMD + PROMO buttons + Loss Strip BIO-Z cell
    html = replace_once(
        html,
        '<span class="mono text-[9px] text-[#94B94F] hidden sm:inline">v8.8</span>',
        '<span class="mono text-[9px] text-[#94B94F] hidden sm:inline">v9.5 • OFFLINE EXE</span>',
        "header_version",
    )
    html = replace_once(
        html,
        '<button onclick="openScenarioModal()" class="r-chip">SCEN</button>',
        '<button onclick="openScenarioModal()" class="r-chip">SCEN</button>\n        <button onclick="openZombieModal()" id="btn-zombie-mode" class="r-chip bio" title="Chế độ Đại dịch Zombie / Sinh học">☣ ZOMBIE</button>\n        <button onclick="openHQCommanderModal()" id="btn-hq-cmd" class="r-chip active" title="Năng lực Tư lệnh HQ & Lập phương án tác chiến tự động">TƯ LỆNH</button>\n        <button onclick="openPromotionModal()" id="btn-promo-council" class="r-chip warn" title="Hội đồng Thăng Quân hàm & Thẩm định thực lực">QUÂN HÀM [<span id="promo-badge-cnt">0</span>]</button>',
        "header_zombie_btn",
    )
    html = replace_once(
        html,
        '<div id="loss-cell-wx" class="loss-cell"',
        """<div id="loss-cell-bio" class="loss-cell hidden" onclick="openZombieModal()" title="Trạng thái Đại dịch Zombie & Tỷ lệ Lây nhiễm">
      <span class="mono text-[9px] uppercase text-purple-400 font-bold">☣ ZOMBIE</span>
      <span class="mono text-[11px] font-bold text-[#C084FC]" id="ls-bio-inf">0%</span>
      <span class="mono text-[9px] text-purple-300/80 hidden lg:inline" id="ls-bio-sub">(0 Ổ • 0 Bầy)</span>
    </div>
    <div id="loss-cell-wx" class="loss-cell" """,
        "loss_strip_bio",
    )

    # 4. Add SRTM LOS Elevation Profile HUD box inside the map container
    html = replace_once(
        html,
        '        <!-- WEATHER VISUAL LAYER -->',
        """        <!-- SRTM DEM LOS ELEVATION PROFILE HUD -->
        <div id="los-profile-panel">
          <div class="px-2.5 py-1.5 bg-[#0D1015] border-b border-[#23272F] flex items-center justify-between mono text-[9.5px]">
            <span class="font-bold text-[#A7D15A]" id="los-prof-title">SRTM DEM — MẶT CẮT ĐỊA HÌNH / LOS</span>
            <button onclick="closeLosProfile()" class="text-slate-400 hover:text-white font-bold px-1">✕</button>
          </div>
          <div class="p-2 space-y-1.5">
            <div id="los-prof-summary" class="mono text-[9.5px] text-slate-300 flex flex-wrap justify-between gap-1"></div>
            <svg id="los-prof-svg" viewBox="0 0 360 95" class="w-full h-24 bg-[#07090C] border border-[#1E232C] rounded-[2px]"></svg>
          </div>
        </div>

        <!-- WEATHER VISUAL LAYER -->""",
        "los_profile_html",
    )

    # 5. Add ROADS toggle button to Layers deck
    html = replace_once(
        html,
        """          <div class="grid grid-cols-2 gap-1">
            <button id="btn-layer-radar" class="r-chip active" onclick="toggleLayer('radar')">RADAR</button>
            <button id="btn-layer-zones" class="r-chip active" onclick="toggleLayer('zones')">ZONES</button>
            <button id="btn-layer-alife" class="r-chip active" onclick="toggleLayer('alife')">A-LIFE</button>
            <button id="btn-layer-fow" class="r-chip active" onclick="toggleLayer('fow')">FOW</button>
          </div>""",
        """          <div class="grid grid-cols-3 gap-1">
            <button id="btn-layer-radar" class="r-chip active px-1" onclick="toggleLayer('radar')" title="Vùng phủ Radar che khuất địa hình SRTM">RADAR</button>
            <button id="btn-layer-roads" class="r-chip active px-1" onclick="toggleLayer('roads')" title="Mạng đường bộ OSM & Cầu chiến lược">ROADS</button>
            <button id="btn-layer-zones" class="r-chip active px-1" onclick="toggleLayer('zones')">ZONES</button>
            <button id="btn-layer-alife" class="r-chip active px-1" onclick="toggleLayer('alife')">A-LIFE</button>
            <button id="btn-layer-fow" class="r-chip active px-1 col-span-2" onclick="toggleLayer('fow')">FOG OF WAR</button>
          </div>""",
        "layers_deck",
    )

    # 6. Personnel scale select: default 28,000 + add 50,000 Army Group (SQLite!)
    html = replace_once(
        html,
        """        <select id="per-scale-select" class="office-select font-semibold" onchange="changeDivisionScale(this.value)">
          <option value="2200">Quy mô: Trung đoàn (2.200 quân nhân)</option>
          <option value="9500" selected>Quy mô: Sư đoàn Bộ binh (9.500 quân nhân)</option>
          <option value="28000">Quy mô: Quân đoàn (28.000 quân nhân)</option>
        </select>""",
        """        <select id="per-scale-select" class="office-select font-semibold" onchange="changeDivisionScale(this.value)">
          <option value="2200">Quy mô: Trung đoàn (2.200 • SQLite)</option>
          <option value="9500">Quy mô: Sư đoàn (9.500 • SQLite)</option>
          <option value="28000" selected>Quy mô: Quân đoàn (28.000 • SQLite)</option>
          <option value="50000">Quy mô: Cụm Tập đoàn quân (50.000 • SQLite)</option>
        </select>""",
        "per_scale_select",
    )

    # 7. SIM.layers -> include roads: true
    html = replace_once(
        html,
        "layers: { radar: true, zones: true, alife: true, fow: true },",
        "layers: { radar: true, roads: true, zones: true, alife: true, fow: true },",
        "sim_layers",
    )

    # 8. Hook setWeatherState to refresh OSM roads & bridges + reroute affected land units
    html = replace_once(
        html,
        """      updateWeatherUI();
      renderWeatherZoneOnMap();
      renderAllUnitsOnMap();""",
        """      updateWeatherUI();
      renderWeatherZoneOnMap();
      refreshRoadsAndBridges().then(() => {
        if (prev !== stateKey && (stateKey === 'FLASH_FLOOD' || prev === 'FLASH_FLOOD')) {
          rerouteMovingLandUnits();
        }
      });
      renderAllUnitsOnMap();""",
        "weather_roads_hook",
    )

    # 9. Replace renderWeatherZoneOnMap (Leaflet circle -> MapLibre GeoJSON polygon)
    html = replace_between(
        html,
        "    function renderWeatherZoneOnMap() {",
        "    function runWeatherEngine(dtSec) {",
        """    function renderWeatherZoneOnMap() {
      if (!map || !mapLoaded) return;
      const src = map.getSource('weather-zone');
      if (!src) return;
      const sc = SIM.weather.stormCenter;
      const wx = getCurrentWeather();
      if (!sc || wx.severity !== 'DISASTER') {
        src.setData({ type: 'FeatureCollection', features: [] });
        return;
      }
      src.setData({
        type: 'FeatureCollection',
        features: [{
          type: 'Feature',
          properties: { color: wx.color },
          geometry: { type: 'Polygon', coordinates: [makeGeoCircleRing(sc.lat, sc.lng, sc.radiusKm, 48)] }
        }]
      });
    }

""",
        "render_weather_zone",
    )

    # 10. Replace in-memory generateSoldiers with SQLite state helpers
    html = replace_between(
        html,
        "    // ==================== DỮ LIỆU QUẢN LÝ NHÂN SỰ (CUỘN ẢO) ====================",
        "    // ==================== BẢN ĐỒ LEAFLET 2D & KÝ HIỆU ATC ====================",
        """    // ==================== DỮ LIỆU QUẢN LÝ NHÂN SỰ (SQLITE BACKEND) ====================
    let SQLITE_TOTAL_SOLDIERS = 28000;
    let SQLITE_FILTERED_SOLDIERS = 28000;
    let SOLDIER_PAGE_CACHE = {};
    let SELECTED_SOLDIER_ID = 1;
    let SELECTED_SOLDIER_OBJ = null;
    let FAV_ONLY = false;
    let CURRENT_SHEET = 'roster';

    async function generateSoldiers(totalCount) {
      try {
        const res = await fetch('/api/soldiers/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ count: totalCount })
        });
        const data = await res.json();
        SQLITE_TOTAL_SOLDIERS = data.count || totalCount;
        SOLDIER_PAGE_CACHE = {};
        await populateUnitFilterDropdown();
        await applyPersonnelFilters();
        if (CURRENT_SHEET === 'summary') renderSummarySheet();
      } catch (e) {
        console.error('SQLite generateSoldiers failed:', e);
      }
    }

""",
        "sqlite_soldiers_init",
    )

    # 11. Replace ENTIRE Leaflet Map + Projectiles + Context Menu + LOS section with MapLibre GL + PMTiles + SRTM DEM + OSM Bridges + TERCOM Missiles
    maplibre_block = r"""    // ==================== BẢN ĐỒ OFFLINE MAPLIBRE GL + PMTILES + SRTM DEM + OSM ====================
    let map = null;
    let mapLoaded = false;
    const unitMarkers = {};
    const bridgeMarkers = {};
    const baseMarkers = [];
    const radarViewshedCache = {};
    let currentBridges = [];
    let currentRoadsGeoJSON = { type: 'FeatureCollection', features: [] };
    let ctxLatLng = null;
    let ctxBridge = null;
    let lastElevFetchMs = 0;
    let lastCursorElevM = null;

    function makeGeoCircleRing(lat, lng, radiusKm, steps = 48) {
      const ring = [];
      const cosLat = Math.cos(lat * Math.PI / 180);
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * 2 * Math.PI;
        const dLat = (radiusKm * Math.cos(a)) / 111.32;
        const dLng = (radiusKm * Math.sin(a)) / (111.32 * Math.max(0.1, cosLat));
        ring.push([lng + dLng, lat + dLat]);
      }
      return ring;
    }

    function panMapTo(lat, lng) {
      if (map) map.easeTo({ center: [lng, lat], duration: 450 });
    }

    function flyMapTo(lat, lng, zoom) {
      if (map) map.flyTo({ center: [lng, lat], zoom: Math.max(4, zoom - 0.5), duration: 750 });
    }

    function initMapLibreMap() {
      const protocol = new pmtiles.Protocol();
      maplibregl.addProtocol('pmtiles', protocol.tile);

      const pmtilesUrl = `pmtiles://${window.location.origin}/tiles/vietnam_tactical.pmtiles`;

      map = new maplibregl.Map({
        container: 'map',
        center: [108.42, 16.12],
        zoom: 8.4,
        minZoom: 4,
        maxZoom: 13.5,
        attributionControl: true,
        style: {
          version: 8,
          sources: {
            'vn-pmtiles': {
              type: 'raster',
              url: pmtilesUrl,
              tileSize: 256
            }
          },
          layers: [
            { id: 'bg-sea', type: 'background', paint: { 'background-color': '#0A1018' } },
            { id: 'vn-terrain', type: 'raster', source: 'vn-pmtiles', paint: { 'raster-fade-duration': 0 } }
          ]
        }
      });

      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left');

      map.on('load', async () => {
        mapLoaded = true;

        // GPU-accelerated GeoJSON vector sources
        map.addSource('osm-roads', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        map.addSource('control-zones', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        map.addSource('alife-zones', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        map.addSource('weather-zone', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        map.addSource('radar-viewsheds', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        map.addSource('ew-jamming', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        map.addSource('unit-paths', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        map.addSource('los-line', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        map.addSource('proj-trails', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        map.addSource('proj-heads', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        map.addSource('impact-flashes', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });

        // 1. Control Zones
        map.addLayer({
          id: 'control-zones-fill', type: 'fill', source: 'control-zones',
          paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.09 }
        });
        map.addLayer({
          id: 'control-zones-line', type: 'line', source: 'control-zones',
          paint: { 'line-color': ['get', 'color'], 'line-width': 1.3, 'line-dasharray': [4, 4] }
        });

        // 2. A-Life Zones
        map.addLayer({
          id: 'alife-zones-fill', type: 'fill', source: 'alife-zones',
          paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.06 }
        });
        map.addLayer({
          id: 'alife-zones-line', type: 'line', source: 'alife-zones',
          paint: { 'line-color': ['get', 'color'], 'line-width': 1, 'line-dasharray': [2, 5] }
        });

        // 3. Weather Disaster Zone
        map.addLayer({
          id: 'weather-zone-fill', type: 'fill', source: 'weather-zone',
          paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.12 }
        });
        map.addLayer({
          id: 'weather-zone-line', type: 'line', source: 'weather-zone',
          paint: { 'line-color': ['get', 'color'], 'line-width': 1.8, 'line-dasharray': [5, 5] }
        });

        // 4. OSM Road Network (Expressways / National Highways / Blocked-Flooded segments)
        map.addLayer({
          id: 'osm-roads-normal', type: 'line', source: 'osm-roads',
          filter: ['==', ['get', 'blocked'], false],
          paint: {
            'line-color': [
              'match', ['get', 'cls'],
              'expressway', '#38BDF8',
              'national', '#D4A74A',
              'mountain_pass', '#A78BFA',
              '#64748B'
            ],
            'line-width': ['match', ['get', 'cls'], 'expressway', 2.4, 'national', 1.8, 1.2],
            'line-opacity': 0.72
          }
        });
        map.addLayer({
          id: 'osm-roads-blocked', type: 'line', source: 'osm-roads',
          filter: ['==', ['get', 'blocked'], true],
          paint: {
            'line-color': '#EF4444',
            'line-width': 2.6,
            'line-dasharray': [3, 3],
            'line-opacity': 0.92
          }
        });

        // 5. Real SRTM Terrain-Masked Radar Viewsheds
        map.addLayer({
          id: 'radar-viewshed-fill', type: 'fill', source: 'radar-viewsheds',
          paint: { 'fill-color': ['get', 'color'], 'fill-opacity': ['get', 'fillOpacity'] }
        });
        map.addLayer({
          id: 'radar-viewshed-line', type: 'line', source: 'radar-viewsheds',
          paint: {
            'line-color': ['get', 'color'],
            'line-width': ['get', 'weight'],
            'line-dasharray': [4, 4],
            'line-opacity': 0.82
          }
        });

        // 5b. Electronic Warfare (EW / Jamming) Zones
        map.addLayer({
          id: 'ew-jamming-fill', type: 'fill', source: 'ew-jamming',
          paint: { 'fill-color': '#E879F9', 'fill-opacity': 0.08 }
        });
        map.addLayer({
          id: 'ew-jamming-line', type: 'line', source: 'ew-jamming',
          paint: { 'line-color': '#E879F9', 'line-width': 1.5, 'line-dasharray': [2, 3], 'line-opacity': 0.85 }
        });

        // 6. Unit OSM Road Routes & Flight Vectors
        map.addLayer({
          id: 'unit-paths-line', type: 'line', source: 'unit-paths',
          paint: {
            'line-color': ['get', 'color'],
            'line-width': 1.8,
            'line-dasharray': [4, 4],
            'line-opacity': 0.85
          }
        });

        // 7. SRTM Measure / LOS Line & Peak Obstruction Point
        map.addLayer({
          id: 'los-line-stroke', type: 'line', source: 'los-line',
          filter: ['==', ['geometry-type'], 'LineString'],
          paint: { 'line-color': ['get', 'color'], 'line-width': 2.4, 'line-dasharray': [5, 3] }
        });
        map.addLayer({
          id: 'los-peak-point', type: 'circle', source: 'los-line',
          filter: ['==', ['geometry-type'], 'Point'],
          paint: {
            'circle-radius': 6,
            'circle-color': '#EF4444',
            'circle-stroke-width': 2,
            'circle-stroke-color': '#FFFFFF'
          }
        });

        // 8. GPU-Accelerated Missile Trails, Heads & Intercept Flashes (60 FPS for 100s of missiles)
        map.addLayer({
          id: 'proj-trails-line', type: 'line', source: 'proj-trails',
          paint: {
            'line-color': ['get', 'color'],
            'line-width': ['coalesce', ['get', 'width'], 1.6],
            'line-dasharray': [3, 3],
            'line-opacity': 0.8
          }
        });
        map.addLayer({
          id: 'proj-heads-circle', type: 'circle', source: 'proj-heads',
          paint: {
            'circle-radius': 4.5,
            'circle-color': ['get', 'color'],
            'circle-stroke-width': 1.4,
            'circle-stroke-color': '#090B0E'
          }
        });
        map.addLayer({
          id: 'impact-flashes-circle', type: 'circle', source: 'impact-flashes',
          paint: {
            'circle-radius': ['get', 'radius'],
            'circle-color': ['get', 'color'],
            'circle-opacity': 0.45,
            'circle-stroke-width': 2,
            'circle-stroke-color': ['get', 'color']
          }
        });

        renderStrategicBases();
        renderControlZones();
        renderALifeZones();
        await refreshRoadsAndBridges();
        renderAllUnitsOnMap();
      });

      map.on('mousemove', (e) => {
        const lat = e.lngLat.lat, lng = e.lngLat.lng;
        const el = document.getElementById('cursor-coords');
        const elevStr = lastCursorElevM !== null ? ` | ELEV: ${Math.round(lastCursorElevM)}m` : '';
        if (el) el.textContent = `${lat.toFixed(4)} N   ${lng.toFixed(4)} E${elevStr}   | Z:${map.getZoom().toFixed(1)}`;

        const now = performance.now();
        if (now - lastElevFetchMs > 180) {
          lastElevFetchMs = now;
          fetch(`/api/dem/elevation?lat=${lat.toFixed(4)}&lng=${lng.toFixed(4)}`)
            .then(r => r.json())
            .then(d => {
              lastCursorElevM = d.elevation_m;
              if (el) el.textContent = `${lat.toFixed(4)} N   ${lng.toFixed(4)} E | ELEV: ${Math.round(d.elevation_m)}m ASL | Z:${map.getZoom().toFixed(1)}`;
            })
            .catch(() => {});
        }
      });

      map.on('move', () => layoutATCLabels());
      map.on('zoomend', () => layoutATCLabels());

      map.on('click', (e) => {
        hideContextMenu();
        if (SIM.losMode) {
          handleLosClick({ lat: e.lngLat.lat, lng: e.lngLat.lng });
        }
      });

      map.on('contextmenu', (e) => {
        e.preventDefault();
        openMapContextMenu(e.originalEvent.clientX, e.originalEvent.clientY, { lat: e.lngLat.lat, lng: e.lngLat.lng }, null, null);
      });
    }

    function toggleMapVisualMode() {
      const mapEl = document.getElementById('map');
      const btn = document.getElementById('btn-map-style');
      if (SIM.mapVisualMode === 'ir') {
        SIM.mapVisualMode = 'topo';
        mapEl.classList.remove('map-ir-mode');
        mapEl.classList.add('map-topo-dark');
        if (btn) btn.textContent = 'TOPO DARK';
      } else {
        SIM.mapVisualMode = 'ir';
        mapEl.classList.remove('map-topo-dark');
        mapEl.classList.add('map-ir-mode');
        if (btn) btn.textContent = 'IR MODE';
      }
    }

    async function refreshRoadsAndBridges() {
      if (!map || !mapLoaded) return;
      try {
        const wx = SIM.weather.state || 'CLEAR';
        const [rGeo, rBrg] = await Promise.all([
          fetch(`/api/roads/geojson?weather=${wx}`).then(r => r.json()),
          fetch(`/api/bridges?weather=${wx}`).then(r => r.json())
        ]);
        currentRoadsGeoJSON = rGeo;
        currentBridges = rBrg.bridges || [];
        const src = map.getSource('osm-roads');
        if (src) {
          src.setData(SIM.layers.roads ? currentRoadsGeoJSON : { type: 'FeatureCollection', features: [] });
        }
        renderBridgeMarkers();
      } catch (e) {
        console.error('Failed to refresh roads/bridges:', e);
      }
    }

    function renderBridgeMarkers() {
      Object.values(bridgeMarkers).forEach(m => m.remove());
      Object.keys(bridgeMarkers).forEach(k => delete bridgeMarkers[k]);
      if (!map || !SIM.layers.roads) return;

      currentBridges.forEach(b => {
        const eff = b.effective_status || b.status;
        const hp = typeof b.hp === 'number' ? b.hp : 100;
        const cls = eff === 'DESTROYED' ? 'brg-destroyed' : (eff === 'FLOODED' || eff === 'DAMAGED' ? 'brg-flooded' : '');
        const sym = eff === 'DESTROYED' ? '✕' : (eff === 'FLOODED' ? '≈' : (eff === 'DAMAGED' ? '⚠' : '🌉'));
        const hpTag = (eff === 'DAMAGED' && hp < 100) ? ` ${hp}%` : '';
        const el = document.createElement('div');
        el.className = `bridge-marker ${cls}`;
        el.title = `${b.name} (${b.road}) — HP ${hp}% • Trạng thái: ${eff} (Nhấp để Đánh sập / Sửa chữa)`;
        el.innerHTML = `<span>${sym}</span><span>${b.id.replace('BRG-', '')}${hpTag}</span>`;
        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          openMapContextMenu(ev.clientX, ev.clientY, { lat: b.lat, lng: b.lng }, null, b);
        });
        el.addEventListener('contextmenu', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          openMapContextMenu(ev.clientX, ev.clientY, { lat: b.lat, lng: b.lng }, null, b);
        });
        bridgeMarkers[b.id] = new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat([b.lng, b.lat])
          .addTo(map);
      });
    }

    async function setBridgeStatusAction(bridgeId, status) {
      hideContextMenu();
      try {
        const res = await fetch('/api/bridges/status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ bridge_id: bridgeId, status })
        }).then(r => r.json());
        if (res.bridge) {
          if (status === 'DESTROYED') {
            spawnImpactFlash(res.bridge.lat, res.bridge.lng, '#EF4444');
            SFX.alert();
            addC2Log(`[CÔNG BINH / HỎA LỰC] ${res.bridge.name} (${res.bridge.road}) ĐÃ BỊ ĐÁNH SẬP! Giao thông cơ giới qua cầu bị cắt đứt.`);
            showToast(`ĐÃ ĐÁNH SẬP: ${res.bridge.name}!`);
          } else {
            SFX.ping();
            addC2Log(`[CÔNG BINH] Đã bắc cầu phao & khôi phục thông xe qua ${res.bridge.name}.`);
            showToast(`Đã khôi phục lưu thông: ${res.bridge.name}`);
          }
          await refreshRoadsAndBridges();
          rerouteMovingLandUnits();
        }
      } catch (e) {
        showToast('Lỗi cập nhật trạng thái cầu: ' + e.message);
      }
    }

    async function assignLandRoute(u, destLat, destLng) {
      if (!u || u.domain !== 'land') {
        u.target = { lat: destLat, lng: destLng };
        u.routeWaypoints = null;
        return true;
      }
      try {
        const res = await fetch('/api/route', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            start_lat: u.lat, start_lng: u.lng,
            end_lat: destLat, end_lng: destLng,
            weather: SIM.weather.state || 'CLEAR'
          })
        }).then(r => r.json());

        if (res.cut_off) {
          u.target = null;
          u.routeWaypoints = null;
          u.status = 'BỊ CHIA CẮT GIAO THÔNG';
          addC2Log(`[CHIA CẮT ĐƯỜNG BỘ] ${u.callsign} KHÔNG THỂ cơ động tới đích — ${res.detour_reason}`);
          showToast(`${u.callsign} bị chia cắt đường bộ: ${res.detour_reason}`);
          renderAllUnitsOnMap();
          return false;
        }

        u.routeWaypoints = (res.waypoints || []).slice(1);
        u.routeRoads = res.roads || [];
        u.target = u.routeWaypoints.length > 0
          ? { lat: u.routeWaypoints[0][0], lng: u.routeWaypoints[0][1] }
          : { lat: destLat, lng: destLng };
        u.finalDest = { lat: destLat, lng: destLng };

        const roadInfo = u.routeRoads.length ? ` qua ${u.routeRoads.slice(0, 3).join(' → ')} (${res.distance_km} km)` : '';
        if (res.detour_reason) {
          addC2Log(`[DẪN ĐƯỜNG OSM] ${u.callsign} cơ động${roadInfo} — ${res.detour_reason}.`);
        } else {
          addC2Log(`[DẪN ĐƯỜNG OSM] ${u.callsign} bám tuyến đường bộ${roadInfo}.`);
        }
        renderAllUnitsOnMap();
        return true;
      } catch (e) {
        u.target = { lat: destLat, lng: destLng };
        u.routeWaypoints = null;
        return true;
      }
    }

    function rerouteMovingLandUnits() {
      UNITS.forEach(u => {
        if (u.hp > 0 && u.domain === 'land' && u.target) {
          const dest = u.finalDest || u.target;
          assignLandRoute(u, dest.lat, dest.lng);
        }
      });
    }

    function renderStrategicBases() {
      baseMarkers.forEach(m => m.remove());
      baseMarkers.length = 0;
      if (!map) return;
      STRATEGIC_BASES.forEach(b => {
        if (typeof b.hp !== 'number') b.hp = 100;
        const isDest = b.hp <= 0;
        const isDmg = !isDest && b.hp < 65;
        const sym = isDest ? '✕' : (b.type === 'air' ? '✈' : (b.type === 'sea' ? '⚓' : (b.type === 'depot' ? '📦' : '★')));
        const el = document.createElement('div');
        el.className = 'base-marker-wrap';
        el.style.cursor = 'pointer';
        el.title = `${b.code} — ${b.name} | HP: ${b.hp}% (${isDest ? 'TÊ LIỆT' : (isDmg ? 'HƯ HẠI' : 'HOẠT ĐỘNG')}) — Nhấp để kiểm tra / sửa chữa`;
        const bdr = isDest ? '#EF4444' : (isDmg ? '#F59E0B' : '');
        const txtCol = isDest ? '#FCA5A5' : (isDmg ? '#FCD34D' : '');
        const hpStr = b.hp < 100 ? ` ${b.hp}%` : '';
        el.innerHTML = `
          <div class="base-marker-icon" style="${bdr ? `border-color:${bdr};color:${txtCol};` : ''}">${sym}</div>
          <div class="base-marker-lbl" style="${txtCol ? `color:${txtCol};border-color:${bdr};` : ''}">${b.code}${hpStr}</div>
        `;
        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          openBaseContextMenu(ev.clientX, ev.clientY, b);
        });
        el.addEventListener('contextmenu', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          openBaseContextMenu(ev.clientX, ev.clientY, b);
        });
        const m = new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat([b.lng, b.lat])
          .addTo(map);
        baseMarkers.push(m);
      });
    }

    function renderControlZones() {
      if (!map || !mapLoaded) return;
      const src = map.getSource('control-zones');
      if (!src) return;
      if (!SIM.layers.zones) {
        src.setData({ type: 'FeatureCollection', features: [] });
        return;
      }
      const features = CONTROL_ZONES.map(cz => {
        const col = cz.controlPct >= 65 ? '#94B94F' : (cz.controlPct >= 35 ? '#D4A74A' : '#DC4C4C');
        const ring = cz.coords.map(p => [p[1], p[0]]);
        if (ring.length > 0 && (ring[0][0] !== ring[ring.length - 1][0] || ring[0][1] !== ring[ring.length - 1][1])) {
          ring.push(ring[0]);
        }
        return {
          type: 'Feature',
          properties: { name: cz.name, controlPct: Math.round(cz.controlPct), color: col },
          geometry: { type: 'Polygon', coordinates: [ring] }
        };
      });
      src.setData({ type: 'FeatureCollection', features });
    }

    function renderALifeZones() {
      if (!map || !mapLoaded) return;
      const src = map.getSource('alife-zones');
      if (!src) return;
      if (!SIM.layers.alife) {
        src.setData({ type: 'FeatureCollection', features: [] });
        return;
      }
      const features = ALIFE_ZONES.map(az => ({
        type: 'Feature',
        properties: { color: az.mobilized ? '#2DD4BF' : '#64748B', name: az.name },
        geometry: { type: 'Polygon', coordinates: [makeGeoCircleRing(az.lat, az.lng, az.radiusKm, 36)] }
      }));
      src.setData({ type: 'FeatureCollection', features });
    }

    // ==================== ICON SVG TƯỢNG TRƯNG TỪNG BINH CHỦNG ====================
    function getUnitIconSVG(u, headingDeg) {
      if (u.isZombie) {
        if (u.code === 'Z-HIVE') {
          return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="3" fill="currentColor"/>
            <path d="M12 2a5 5 0 0 1 4.3 7.5M20.7 17a5 5 0 0 1-8.7 0M3.3 17a5 5 0 0 1 4.4-7.5"/>
            <circle cx="12" cy="12" r="9" stroke-dasharray="3 2" opacity="0.65"/>
          </svg>`;
        }
        if (u.code === 'Z-BRT') {
          return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M5 10a7 7 0 0 1 14 0v4l-2 5H7l-2-5v-4z" fill="currentColor" fill-opacity="0.3"/>
            <circle cx="9.5" cy="11" r="1.4" fill="currentColor"/><circle cx="14.5" cy="11" r="1.4" fill="currentColor"/>
            <path d="M9 16h6M4 7l3 2M20 7l-3 2"/>
          </svg>`;
        }
        return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="10" r="6" fill="currentColor" fill-opacity="0.25"/>
          <circle cx="9.8" cy="9.5" r="1.2" fill="currentColor"/><circle cx="14.2" cy="9.5" r="1.2" fill="currentColor"/>
          <path d="M9 16v3m3-3v3m3-3v3M8 14.5h8"/>
        </svg>`;
      }
      if (u.code === 'SUP') {
        return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <rect x="2" y="7" width="13" height="9" rx="1"/>
          <path d="M15 10h4l3 3v3h-7z"/>
          <circle cx="6.5" cy="18" r="2"/><circle cx="18.5" cy="18" r="2"/>
        </svg>`;
      }
      if (u.domain === 'air') {
        return `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" style="transform:rotate(${headingDeg}deg)">
          <path d="M12 2L14 9L21 13V15L14 13.5V19L17 21V22L12 20.5L7 22V21L10 19V13.5L3 15V13L10 9L12 2Z"/>
        </svg>`;
      }
      if (u.domain === 'sea') {
        return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <path d="M3 16l2 3h14l2-3H3z" fill="currentColor" fill-opacity="0.3"/>
          <path d="M7 16v-4h6v4M10 12V8h2v4M15 16l2-3"/>
        </svg>`;
      }
      if (u.domain === 'sub') {
        return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <ellipse cx="12" cy="14" rx="8" ry="3.2" fill="currentColor" fill-opacity="0.3"/>
          <path d="M10 11V8h3v3M12 8V6h2"/>
        </svg>`;
      }
      if (u.code === 'ARM' || u.code === 'ART' || u.code === 'SAM') {
        return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <rect x="4" y="13" width="16" height="5" rx="2.5" fill="currentColor" fill-opacity="0.25"/>
          <path d="M8 13l1.5-4h5L16 13M14 10h7"/>
        </svg>`;
      }
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="12" cy="6.5" r="2.8" fill="currentColor" fill-opacity="0.35"/>
        <path d="M7 20v-6a5 5 0 0 1 10 0v6M12 11v5"/>
      </svg>`;
    }

    function computeHeadingDeg(u) {
      let dest = u.target;
      if (!dest && u.attackTargetId) {
        const tgt = UNITS.find(x => x.id === u.attackTargetId && x.hp > 0);
        if (tgt) dest = { lat: tgt.lat, lng: tgt.lng };
      }
      if (!dest) return u.side === 'hostile' ? 245 : 65;
      const dy = dest.lat - u.lat;
      const dx = (dest.lng - u.lng) * Math.cos(u.lat * Math.PI / 180);
      return (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360;
    }

    function requestRadarViewshed(u, effRadKm) {
      const key = `${u.id}:${u.lat.toFixed(2)},${u.lng.toFixed(2)}:${Math.round(effRadKm)}`;
      if (radarViewshedCache[key]) return radarViewshedCache[key];
      // Mark pending with fallback circle until SRTM viewshed returns (~8ms)
      const fallback = makeGeoCircleRing(u.lat, u.lng, effRadKm, 36);
      radarViewshedCache[key] = { coords: fallback, pending: true, shadow_pct: 0 };

      const targetAlt = u.code === 'SAM' ? 800.0 : (u.domain === 'air' ? 500.0 : 180.0);
      const radarAgl = u.domain === 'air' ? 6000.0 : (u.code === 'SAM' ? 35.0 : 20.0);

      fetch('/api/dem/radar-viewshed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lat: u.lat, lng: u.lng, radius_km: effRadKm,
          radar_agl_m: radarAgl, target_alt_m: targetAlt, rays: 60
        })
      })
        .then(r => r.json())
        .then(d => {
          if (d && Array.isArray(d.coords) && d.coords.length > 3) {
            radarViewshedCache[key] = { coords: d.coords, pending: false, shadow_pct: d.shadow_pct || 0 };
            u._radarShadowPct = d.shadow_pct || 0;
            updateRadarAndPathsGeoJSON();
          }
        })
        .catch(() => {});

      return radarViewshedCache[key];
    }

    function updateRadarAndPathsGeoJSON() {
      if (!map || !mapLoaded) return;
      const wx = getCurrentWeather();
      const radarFeatures = [];
      const pathFeatures = [];

      UNITS.forEach(u => {
        if (u.hp <= 0) return;
        const hiddenByFow = (u.side === 'hostile' && SIM.layers.fow && !u.detected);
        if (hiddenByFow) return;

        const isSel = u.id === SIM.selectedUnitId;
        const effRadKm = (u.emcon === 'PASSIVE' ? u.radarKm * 0.45 : u.radarKm) * wx.radarMult;
        const showRad = SIM.layers.radar && (u.side !== 'hostile' || isSel) && effRadKm > 0;
        if (showRad) {
          const radColor = u.side === 'hostile' ? '#EF4444' : (u.side === 'militia' ? '#2DD4BF' : '#94B94F');
          const vs = requestRadarViewshed(u, effRadKm);
          radarFeatures.push({
            type: 'Feature',
            properties: {
              color: radColor,
              weight: isSel ? 1.5 : 0.85,
              fillOpacity: isSel ? 0.08 : 0.025
            },
            geometry: { type: 'Polygon', coordinates: [vs.coords] }
          });
        }

        // OSM Road Route polyline or direct air/sea path
        let pathColor = u.side === 'hostile' ? '#EF4444' : (u.code === 'SUP' ? '#38BDF8' : '#A7D15A');
        if (u.attackTargetId) {
          const tgt = UNITS.find(x => x.id === u.attackTargetId && x.hp > 0);
          if (tgt) {
            pathFeatures.push({
              type: 'Feature',
              properties: { color: '#EF4444' },
              geometry: { type: 'LineString', coordinates: [[u.lng, u.lat], [tgt.lng, tgt.lat]] }
            });
            return;
          }
        }
        if (u.target) {
          const coords = [[u.lng, u.lat]];
          if (Array.isArray(u.routeWaypoints) && u.routeWaypoints.length > 0) {
            u.routeWaypoints.forEach(wp => coords.push([wp[1], wp[0]]));
          } else {
            coords.push([u.target.lng, u.target.lat]);
          }
          pathFeatures.push({
            type: 'Feature',
            properties: { color: pathColor },
            geometry: { type: 'LineString', coordinates: coords }
          });
        }
      });

      const rSrc = map.getSource('radar-viewsheds');
      if (rSrc) rSrc.setData({ type: 'FeatureCollection', features: radarFeatures });
      const ewFeatures = UNITS.filter(u => u.hp > 0 && u.ewJamming).map(u => ({
        type: 'Feature',
        properties: { callsign: u.callsign },
        geometry: { type: 'Polygon', coordinates: [makeGeoCircleRing(u.lat, u.lng, 65, 40)] }
      }));
      const ewSrc = map.getSource('ew-jamming');
      if (ewSrc) ewSrc.setData({ type: 'FeatureCollection', features: ewFeatures });
      const pSrc = map.getSource('unit-paths');
      if (pSrc) pSrc.setData({ type: 'FeatureCollection', features: pathFeatures });
    }

    function renderAllUnitsOnMap() {
      if (!map) return;

      Object.keys(unitMarkers).forEach(id => {
        const exists = UNITS.find(u => u.id === id && u.hp > 0);
        if (!exists) {
          unitMarkers[id].remove();
          delete unitMarkers[id];
        }
      });

      const anyLockedSet = new Set(UNITS.filter(u => u.hp > 0 && u.attackTargetId).map(u => u.attackTargetId));

      UNITS.forEach(u => {
        if (u.hp <= 0) return;
        const hiddenByFow = (u.side === 'hostile' && SIM.layers.fow && !u.detected);
        if (hiddenByFow) {
          if (unitMarkers[u.id]) { unitMarkers[u.id].remove(); delete unitMarkers[u.id]; }
          return;
        }

        const isSel = u.id === SIM.selectedUnitId;
        const isLocked = anyLockedSet.has(u.id);
        const hdg = Math.round(computeHeadingDeg(u));
        const clsSide = u.isZombie ? 'atc-zombie'
          : (u.side === 'hostile' ? 'atc-hostile'
          : (u.side === 'militia' ? 'atc-militia' : (u.code === 'SUP' ? 'atc-logistics' : 'atc-friendly')));

        const altStr = u.altText ? u.altText : (u.domain === 'land' ? 'GND' : 'SURF');
        const line2 = `${altStr} • ${u.speedKmh}K • ${String(hdg).padStart(3, '0')}°`;
        let line3 = `HP ${u.hp}% • AMMO ${Math.round(u.ammoPct)}%`;
        if (u.prepRemSec > 0) line3 = `<span class="atc-tag-warn">PREP ${formatDuration(u.prepRemSec)}</span>`;
        else if (u.orderDelaySec > 0) line3 = `<span class="atc-tag-warn">DELAY ${Math.ceil(u.orderDelaySec)}s</span>`;
        else if (isLocked) line3 = `<span class="atc-tag-lock">LOCKED TARGET</span>`;

        const html = `
          <div class="atc-wrap ${clsSide} ${isSel ? 'atc-selected' : ''} ${isLocked ? 'atc-locked' : ''}" data-uid="${u.id}">
            <svg class="atc-leader-svg" viewBox="-220 -220 440 440">
              <polyline class="atc-leader-line" points="0,0 16,-14 24,-14" fill="none" stroke="currentColor" stroke-width="1" stroke-opacity="0.75" />
            </svg>
            <div class="atc-icon-box">${getUnitIconSVG(u, hdg)}</div>
            <div class="atc-block">
              <div class="atc-line1">${u.callsign} <span style="opacity:0.65">${u.code}</span></div>
              <div class="atc-line2">${line2}</div>
              <div class="atc-line3">${line3}</div>
            </div>
          </div>
        `;

        if (!unitMarkers[u.id]) {
          const container = document.createElement('div');
          container.innerHTML = html;
          container.addEventListener('click', (ev) => {
            ev.stopPropagation();
            if (SIM.targetingMode && u.side === 'hostile') {
              assignAttackTarget(SIM.selectedUnitId, u.id);
              toggleTargetMode(false);
              return;
            }
            selectUnit(u.id);
          });
          container.addEventListener('contextmenu', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            openMapContextMenu(ev.clientX, ev.clientY, { lat: u.lat, lng: u.lng }, u, null);
          });
          const m = new maplibregl.Marker({ element: container, anchor: 'center' })
            .setLngLat([u.lng, u.lat])
            .addTo(map);
          m.getElement().style.zIndex = isSel ? '100' : (u.side === 'hostile' ? '40' : '20');
          unitMarkers[u.id] = m;
        } else {
          unitMarkers[u.id].setLngLat([u.lng, u.lat]);
          unitMarkers[u.id].getElement().innerHTML = html;
          unitMarkers[u.id].getElement().style.zIndex = isSel ? '100' : (u.side === 'hostile' ? '40' : '20');
        }
      });

      updateRadarAndPathsGeoJSON();

      const fCnt = UNITS.filter(u => u.side === 'friendly' && u.hp > 0).length;
      const mCnt = UNITS.filter(u => u.side === 'militia' && u.hp > 0).length;
      const hCnt = UNITS.filter(u => u.side === 'hostile' && u.hp > 0 && (!SIM.layers.fow || u.detected)).length;
      const sumEl = document.getElementById('orbat-summary-cnt');
      if (sumEl) sumEl.textContent = `${fCnt}F • ${mCnt}M • ${hCnt}H`;

      renderOrbatTree();
      renderUnitInspector();
      renderLeftObjectives();
      layoutATCLabels();
    }

    function layoutATCLabels() {
      if (!map) return;
      const placed = [];
      const iconZones = [];

      const activeUnits = UNITS.filter(u => u.hp > 0 && unitMarkers[u.id]);
      activeUnits.forEach(u => {
        const pt = map.project([u.lng, u.lat]);
        iconZones.push({ x1: pt.x - 16, y1: pt.y - 16, x2: pt.x + 16, y2: pt.y + 16 });
      });

      const sorted = [...activeUnits].sort((a, b) => (b.id === SIM.selectedUnitId ? 1 : 0) - (a.id === SIM.selectedUnitId ? 1 : 0));
      const angles = [-35, 35, -145, 145, -75, 75, -110, 110, 0, 180];
      const radii = [32, 56, 84, 116];
      const overlaps = (r1, r2) => !(r1.x2 < r2.x1 || r1.x1 > r2.x2 || r1.y2 < r2.y1 || r1.y1 > r2.y2);

      sorted.forEach(u => {
        const m = unitMarkers[u.id];
        const el = m && m.getElement();
        if (!el) return;
        const block = el.querySelector('.atc-block');
        const line = el.querySelector('.atc-leader-line');
        if (!block || !line) return;

        const pt = map.project([u.lng, u.lat]);
        const bw = block.offsetWidth || 108;
        const bh = block.offsetHeight || 34;

        let chosen = null;
        for (let ri = 0; ri < radii.length && !chosen; ri++) {
          const rad = radii[ri];
          for (let ai = 0; ai < angles.length && !chosen; ai++) {
            const a = angles[ai] * Math.PI / 180;
            const lx = Math.round(Math.cos(a) * rad);
            const ly = Math.round(Math.sin(a) * rad);
            const isLeft = lx < 0;
            const bx = isLeft ? lx - bw : lx;
            const by = ly - Math.round(bh / 2);

            const rect = { x1: pt.x + bx - 3, y1: pt.y + by - 3, x2: pt.x + bx + bw + 3, y2: pt.y + by + bh + 3 };
            const hit = placed.some(p => overlaps(rect, p)) || iconZones.some(z => overlaps(rect, z));
            if (!hit) chosen = { lx, ly, bx, by, isLeft, rect };
          }
        }
        if (!chosen) {
          const lx = 34, ly = -24, bx = lx, by = ly - Math.round(bh / 2);
          chosen = { lx, ly, bx, by, isLeft: false, rect: { x1: pt.x + bx, y1: pt.y + by, x2: pt.x + bx + bw, y2: pt.y + by + bh } };
        }

        placed.push(chosen.rect);
        block.style.left = chosen.bx + 'px';
        block.style.top = chosen.by + 'px';
        block.classList.toggle('align-right', chosen.isLeft);
        const elbowX = chosen.isLeft ? chosen.lx + 8 : chosen.lx - 8;
        line.setAttribute('points', `0,0 ${elbowX},${chosen.ly} ${chosen.lx},${chosen.ly}`);
      });
    }

    // ==================== TÊN LỬA BÁM ĐỊA HÌNH (SRTM TERCOM) & GPU WEBGL RENDER ====================
    const WEAPON_PROFILES = {
      'SAM-48N6': { speedKmh: 7200, mach: 'M5.8' },
      'R-77':     { speedKmh: 4900, mach: 'M4.0' },
      'KH-31A':   { speedKmh: 3600, mach: 'M3.0' },
      'ASM':      { speedKmh: 3200, mach: 'M2.6' },
      'KALIBR':   { speedKmh: 1050, mach: 'M0.85'},
      'ART-152':  { speedKmh: 2200, mach: 'M1.8' },
      'MSL':      { speedKmh: 1800, mach: 'M1.5' },
      'ASW-TORP': { speedKmh: 95,   mach: '51KT' },
      'TEST-71':  { speedKmh: 85,   mach: '46KT' }
    };

    const ACTIVE_PROJECTILES = [];
    const ACTIVE_FLASHES = [];
    const ACTIVE_BEAMS = [];

    function clearAllProjectiles() {
      while (ACTIVE_PROJECTILES.length > 0) {
        const p = ACTIVE_PROJECTILES.pop();
        if (p.marker) p.marker.remove();
      }
      syncProjectilesGPU();
    }

    function getWeaponLabelForUnit(u, target) {
      if (target && target.domain === 'sub') {
        return u.domain === 'sub' ? 'TEST-71' : 'ASW-TORP';
      }
      if (u.code === 'SAM') return 'SAM-48N6';
      if (u.code === 'ART') return 'ART-152';
      if (u.domain === 'sub') {
        return (u.depthLayer === 'DEEP') ? 'TEST-71' : 'KALIBR';
      }
      if (u.domain === 'air') return target.domain === 'air' ? 'R-77' : 'KH-31A';
      if (u.domain === 'sea') return u.side === 'hostile' ? 'ASM' : 'KH-31A';
      return 'MSL';
    }

    function spawnImpactFlash(lat, lng, color) {
      const id = Date.now() + Math.random();
      ACTIVE_FLASHES.push({ id, lat, lng, color, radius: 11 });
      syncProjectilesGPU();
      setTimeout(() => {
        const idx = ACTIVE_FLASHES.findIndex(x => x.id === id);
        if (idx >= 0) ACTIVE_FLASHES.splice(idx, 1);
        syncProjectilesGPU();
      }, 550);
    }

    function spawnInterceptBeam(fromLat, fromLng, toLat, toLng) {
      const id = Date.now() + Math.random();
      ACTIVE_BEAMS.push({ id, fromLat, fromLng, toLat, toLng });
      syncProjectilesGPU();
      setTimeout(() => {
        const idx = ACTIVE_BEAMS.findIndex(x => x.id === id);
        if (idx >= 0) ACTIVE_BEAMS.splice(idx, 1);
        syncProjectilesGPU();
      }, 420);
    }

    function syncProjectilesGPU() {
      if (!map || !mapLoaded) return;
      const trailFeatures = ACTIVE_PROJECTILES.map(p => ({
        type: 'Feature',
        properties: { color: p.color, width: 1.5 },
        geometry: { type: 'LineString', coordinates: [[p.startLng, p.startLat], [p.lng, p.lat]] }
      }));
      ACTIVE_BEAMS.forEach(b => {
        trailFeatures.push({
          type: 'Feature',
          properties: { color: '#38BDF8', width: 2.2 },
          geometry: { type: 'LineString', coordinates: [[b.fromLng, b.fromLat], [b.toLng, b.toLat]] }
        });
      });
      const headFeatures = ACTIVE_PROJECTILES.map(p => ({
        type: 'Feature',
        properties: { color: p.color },
        geometry: { type: 'Point', coordinates: [p.lng, p.lat] }
      }));
      const flashFeatures = ACTIVE_FLASHES.map(f => ({
        type: 'Feature',
        properties: { color: f.color, radius: f.radius },
        geometry: { type: 'Point', coordinates: [f.lng, f.lat] }
      }));

      const sT = map.getSource('proj-trails'); if (sT) sT.setData({ type: 'FeatureCollection', features: trailFeatures });
      const sH = map.getSource('proj-heads'); if (sH) sH.setData({ type: 'FeatureCollection', features: headFeatures });
      const sF = map.getSource('impact-flashes'); if (sF) sF.setData({ type: 'FeatureCollection', features: flashFeatures });
    }

    function launchProjectile(attacker, target, opts = {}) {
      if (!map || !attacker || !target) return;
      const label = opts.label || getWeaponLabelForUnit(attacker, target);
      const wp = WEAPON_PROFILES[label] || WEAPON_PROFILES.MSL;
      const isFriendly = attacker.side !== 'hostile';
      const color = isFriendly ? '#A7D15A' : '#F87171';

      const distKm = haversineKm(attacker.lat, attacker.lng, target.lat, target.lng);
      const etaSec = Math.max(1, Math.round((distKm / wp.speedKmh) * 3600));
      const dy = target.lat - attacker.lat;
      const dx = (target.lng - attacker.lng) * Math.cos(attacker.lat * Math.PI / 180);
      const deg = (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360;

      // Use DOM label only when total projectiles <= 30 (GPU circles handle 100s at 60 FPS)
      let marker = null;
      const makeHtml = (rotDeg, remKm, aglStr) => `<div class="missile-wrap" style="color:${color}">
        <svg class="missile-svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" style="transform:translate(-50%,-50%) rotate(${rotDeg}deg)">
          <path d="M12 2L15 9V17L18 20V22L12 19.5L6 22V20L9 17V9L12 2Z"/>
        </svg>
        <div class="missile-atc">${label} ${wp.mach}${aglStr} • ${remKm.toFixed(1)}km</div>
      </div>`;

      if (ACTIVE_PROJECTILES.length < 30) {
        const el = document.createElement('div');
        el.innerHTML = makeHtml(deg, distKm, '');
        marker = new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat([attacker.lng, attacker.lat])
          .addTo(map);
      }

      const proj = {
        id: 'PRJ-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
        attackerId: attacker.id,
        attackerCallsign: attacker.callsign,
        targetId: target.id,
        targetCallsign: target.callsign,
        startLat: attacker.lat,
        startLng: attacker.lng,
        lat: attacker.lat,
        lng: attacker.lng,
        totalDistKm: Math.max(0.5, distKm),
        lastTgtLat: target.lat,
        lastTgtLng: target.lng,
        speedKmh: wp.speedKmh,
        mach: wp.mach,
        label,
        isFriendly,
        color,
        willHit: opts.willHit !== undefined ? opts.willHit : true,
        dmg: opts.dmg || 25,
        weatherName: opts.weatherName || '',
        infraTarget: opts.infraTarget || null,
        terrainProfile: null,
        marker,
        makeHtml
      };

      // Fetch real SRTM Terrain-Following (TERCOM) / Ballistic altitude profile from backend
      fetch('/api/dem/missile-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lat1: attacker.lat, lng1: attacker.lng,
          lat2: target.lat, lng2: target.lng,
          weapon: label
        })
      })
        .then(r => r.json())
        .then(prof => { proj.terrainProfile = prof; })
        .catch(() => {});

      ACTIVE_PROJECTILES.push(proj);
      syncProjectilesGPU();

      SFX.launch();
      addC2Log(`[PHÓNG ĐẠN] ${attacker.callsign} phóng ${label} (${wp.mach}) về phía ${target.callsign} — Cự ly ${distKm.toFixed(1)} km (ETA ${formatDuration(etaSec)}).`);
    }

    function updateProjectiles(dtSec) {
      UNITS.forEach(u => {
        if (u.pdCooldownSec > 0) u.pdCooldownSec = Math.max(0, u.pdCooldownSec - dtSec);
      });

      if (ACTIVE_PROJECTILES.length === 0) return;
      const dtHrs = dtSec / 3600;
      const wx = getCurrentWeather();

      for (let i = ACTIVE_PROJECTILES.length - 1; i >= 0; i--) {
        const p = ACTIVE_PROJECTILES[i];
        const isInfra = !!p.infraTarget;
        const tgt = isInfra ? p.infraTarget : UNITS.find(u => u.id === p.targetId && u.hp > 0);

        if (!tgt) {
          if (p.marker) p.marker.remove();
          ACTIVE_PROJECTILES.splice(i, 1);
          continue;
        }

        // Point Defense (SAM-300 & Gepard)
        if (!p.isFriendly && p.label !== 'ART-152') {
          const defenders = UNITS.filter(u =>
            u.side === 'friendly' && u.hp > 0 && u.prepRemSec === 0 &&
            u.roe !== 'HOLD' && u.ammoPct >= 2 && (u.pdCooldownSec || 0) <= 0 &&
            (u.code === 'SAM' || u.code === 'FFG')
          );
          let shotDown = false;
          for (const def of defenders) {
            const pdRangeKm = def.code === 'SAM' ? 58 : 26;
            const dKm = haversineKm(def.lat, def.lng, p.lat, p.lng);
            if (dKm <= pdRangeKm) {
              def.pdCooldownSec = def.code === 'SAM' ? 16 : 12;
              def.ammoPct = Math.max(0, +(def.ammoPct - 2).toFixed(1));
              spawnInterceptBeam(def.lat, def.lng, p.lat, p.lng);
              // Terrain-following cruise missiles over mountains have slight radar-masking evasion bonus
              const tercomBonus = (p.terrainProfile && p.terrainProfile.terrain_masking_pct > 15) ? 0.85 : 1.0;
              const basePok = (def.code === 'SAM' ? 0.72 : 0.58) * tercomBonus;
              if (Math.random() <= basePok * wx.accMult) {
                spawnImpactFlash(p.lat, p.lng, '#38BDF8');
                if (p.marker) p.marker.remove();
                ACTIVE_PROJECTILES.splice(i, 1);
                SFX.ping();
                addC2Log(`[ĐÁNH CHẶN] ${def.callsign} bắn hạ thành công ${p.label} của ${p.attackerCallsign} trên không (cự ly ${dKm.toFixed(1)} km)!`);
                shotDown = true;
              } else {
                addC2Log(`[PHÒNG THỦ ĐIỂM] ${def.callsign} phóng đạn đánh chặn ${p.label} ở ${dKm.toFixed(1)} km nhưng trượt mục tiêu!`);
              }
              break;
            }
          }
          if (shotDown) continue;
        }

        p.lastTgtLat = tgt.lat;
        p.lastTgtLng = tgt.lng;

        const distKm = haversineKm(p.lat, p.lng, tgt.lat, tgt.lng);
        const stepKm = p.speedKmh * dtHrs;

        if (distKm <= Math.max(0.25, stepKm)) {
          if (p.marker) p.marker.remove();
          ACTIVE_PROJECTILES.splice(i, 1);

          const atk = UNITS.find(u => u.id === p.attackerId) || { id: p.attackerId, callsign: p.attackerCallsign, side: p.isFriendly ? 'friendly' : 'hostile', domain: 'land' };

          if (!p.willHit) {
            spawnImpactFlash(tgt.lat, tgt.lng, '#94A3B8');
            addC2Log(`[TRƯỢT MỤC TIÊU] ${p.label} từ ${p.attackerCallsign} đánh trượt ${tgt.callsign || tgt.name}${p.weatherName ? ' do ' + p.weatherName : ''}.`);
          } else if (isInfra) {
            resolveInfrastructureImpact(p, tgt);
          } else {
            spawnImpactFlash(tgt.lat, tgt.lng, p.color);
            tgt.hp = Math.max(0, tgt.hp - p.dmg);
            const destroyed = tgt.hp <= 0;
            recordCombatCasualties(atk, tgt, destroyed);
            addC2Log(`[TRÚNG ĐÍCH] ${p.label} từ ${p.attackerCallsign} đánh trúng ${tgt.callsign} (-${p.dmg}% HP${destroyed ? ' • TIÊU DIỆT!' : ''}).`);
            updateLossStripUI();
            renderAllUnitsOnMap();
            evaluateCampaignObjectives();
          }
        } else {
          const ratio = stepKm / distKm;
          p.lat += (tgt.lat - p.lat) * ratio;
          p.lng += (tgt.lng - p.lng) * ratio;

          if (p.marker) {
            const dy = tgt.lat - p.lat;
            const dx = (tgt.lng - p.lng) * Math.cos(p.lat * Math.PI / 180);
            const deg = (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360;
            let aglStr = '';
            if (p.terrainProfile && p.terrainProfile.waypoints && p.terrainProfile.waypoints.length > 0) {
              const prog = Math.max(0, Math.min(1, 1 - (distKm / p.totalDistKm)));
              const idx = Math.min(p.terrainProfile.waypoints.length - 1, Math.round(prog * (p.terrainProfile.waypoints.length - 1)));
              const wp = p.terrainProfile.waypoints[idx];
              aglStr = ` • AGL ${Math.round(wp.alt_agl_m)}m (ASL ${Math.round(wp.alt_asl_m)}m)`;
            }
            p.marker.setLngLat([p.lng, p.lat]);
            p.marker.getElement().innerHTML = p.makeHtml(deg, distKm - stepKm, aglStr);
          }
        }
      }
      syncProjectilesGPU();
    }

    // ==================== CHỈ HUY CO2, CONTEXT MENU (ĐƠN VỊ + CẦU OSM) & KHÓA MỤC TIÊU ====================
    function openMapContextMenu(x, y, latlng, clickedUnit, clickedBridge = null) {
      ctxLatLng = latlng;
      ctxBridge = clickedBridge;
      const menu = document.getElementById('ctx-menu');
      const title = document.getElementById('ctx-title');
      const box = document.getElementById('ctx-items-box');
      const sel = UNITS.find(u => u.id === SIM.selectedUnitId && u.hp > 0);

      if (clickedBridge) {
        const eff = clickedBridge.effective_status || clickedBridge.status;
        title.textContent = `CẦU CHIẾN LƯỢC: ${clickedBridge.name}`;
        box.innerHTML = `
          <div class="px-2.5 py-1 text-[9.5px] mono text-slate-400 border-b border-[#23272F]">
            Tuyến: ${clickedBridge.road} • Trạng thái: <strong class="${eff === 'INTACT' ? 'text-[#A7D15A]' : 'text-red-400'}">${eff}</strong>
          </div>
          ${clickedBridge.status !== 'DESTROYED' ? `
            <button class="ctx-item text-red-400 font-bold" onclick="setBridgeStatusAction('${clickedBridge.id}', 'DESTROYED')">
              <span>Đánh sập cầu (Cắt đứt giao thông địch)</span><span>BOOM</span>
            </button>
          ` : `
            <button class="ctx-item text-[#A7D15A] font-bold" onclick="setBridgeStatusAction('${clickedBridge.id}', 'INTACT')">
              <span>Công binh bắc cầu phao / Khôi phục</span><span>FIX</span>
            </button>
          `}
          <button class="ctx-item" onclick="hideContextMenu()"><span>Đóng</span><span>ESC</span></button>
        `;
      } else if (clickedUnit && clickedUnit.side === 'hostile') {
        title.textContent = `MỤC TIÊU ĐỊCH: ${clickedUnit.callsign}`;
        box.innerHTML = `
          <button class="ctx-item text-red-400 font-bold" onclick="assignAttackTarget('${sel ? sel.id : 'u-sam1'}', '${clickedUnit.id}'); hideContextMenu()">
            <span>Khóa & Tấn công bằng ${sel && sel.side !== 'hostile' ? sel.callsign : 'SAM-300'}</span><span>FIRE</span>
          </button>
          <button class="ctx-item text-[#FCD34D]" onclick="ctxAllFocusTarget('${clickedUnit.id}')">
            <span>Tập trung hỏa lực toàn mặt trận</span><span>ALL</span>
          </button>
        `;
      } else if (sel && sel.side !== 'hostile') {
        title.textContent = `LỆNH CO2 CHO ${sel.callsign}`;
        box.innerHTML = `
          <button class="ctx-item text-[#A7D15A] font-bold" onclick="ctxIssueCO2('ATTACK')">
            <span>Tiến công / Cơ động tới điểm này${sel.domain === 'land' ? ' (Bám đường OSM)' : ''}</span><span>ATK</span>
          </button>
          <button class="ctx-item text-sky-300" onclick="ctxIssueCO2('DEFEND')">
            <span>Phòng thủ / Chốt chặn khu vực</span><span>DEF</span>
          </button>
          <button class="ctx-item text-[#FCD34D]" onclick="ctxIssueCO2('RETREAT')">
            <span>Rút lui chiến thuật về vị trí này</span><span>RET</span>
          </button>
          <button class="ctx-item text-red-300" onclick="holdUnitPosition('${sel.id}'); hideContextMenu()">
            <span>Dừng khẩn cấp / Hủy lộ trình</span><span>HOLD</span>
          </button>
        `;
      } else {
        title.textContent = 'CHỌN ĐƠN VỊ QUÂN TA ĐỂ RA LỆNH';
        box.innerHTML = `<button class="ctx-item" onclick="hideContextMenu()"><span>Đóng</span><span>ESC</span></button>`;
      }

      menu.style.left = Math.min(window.innerWidth - 285, x) + 'px';
      menu.style.top = Math.min(window.innerHeight - 175, y) + 'px';
      menu.style.display = 'block';
    }

    function hideContextMenu() {
      document.getElementById('ctx-menu').style.display = 'none';
    }

    async function ctxIssueCO2(orderType) {
      hideContextMenu();
      const u = UNITS.find(x => x.id === SIM.selectedUnitId && x.side !== 'hostile' && x.hp > 0);
      if (!u || !ctxLatLng) return;

      const atSea = isPointAtSea(ctxLatLng.lat, ctxLatLng.lng);
      if (u.domain === 'land' && atSea) {
        showToast(`Lệnh bị hủy: ${u.callsign} là đơn vị Lục quân, không thể cơ động ra ngoài biển!`);
        return;
      }
      if ((u.domain === 'sea' || u.domain === 'sub') && !atSea) {
        showToast(`Lệnh bị hủy: ${u.callsign} là đơn vị Hải quân, không thể di chuyển lên đất liền!`);
        return;
      }

      const labels = { ATTACK: 'Tiến công', DEFEND: 'Phòng thủ', RETREAT: 'Rút lui' };
      const wx = getCurrentWeather();
      if (u.domain === 'air' && wx.airHazard) {
        showToast(`Cấm xuất kích: ${u.callsign} không thể cất cánh trong điều kiện ${wx.name}!`);
        return;
      }

      const routedOk = await assignLandRoute(u, ctxLatLng.lat, ctxLatLng.lng);
      if (!routedOk) return;

      u.attackTargetId = null;
      const cmdMod = getCommanderOrderModifiers(u);
      u.orderDelaySec = Math.max(4, Math.round(18 * cmdMod.delayMult));
      u.prepTotalSec = Math.max(60, Math.round((u.domain === 'air' ? 360 : 600) * wx.prepMult * cmdMod.prepMult));
      u.prepRemSec = u.prepTotalSec;
      u.prepStage = `Triển khai kế hoạch ${labels[orderType]} (${cmdMod.tag})`;
      u.order = `${labels[orderType]} tới ${ctxLatLng.lat.toFixed(2)}N, ${ctxLatLng.lng.toFixed(2)}E`;
      u.status = 'Đang nhận lệnh & chuẩn bị';

      if (u.id === 'u-hq305') {
        const hq = getActiveHQCommander();
        const subs = UNITS.filter(x => x.side === 'friendly' && x.domain === 'land' && x.id !== 'u-hq305' && x.code !== 'SUP' && x.code !== 'SAM' && x.hp > 0);
        // Tư lệnh HQ giỏi & sáng tạo sẽ bố trí đội hình Gọng kìm / Bọc sườn theo binh chủng; Tư lệnh yếu dàn hàng ngang chính diện
        const isFlankDoctrine = hq.tacticalIQ >= 78 && hq.creativity >= 75;
        subs.forEach((s, idx) => {
          const sMod = getCommanderOrderModifiers(s);
          let offLat, offLng, roleTag;
          if (isFlankDoctrine) {
            // Pháo lùi tuyến sau yểm trợ, Tăng bọc sườn cánh phải, Bộ binh áp sát cánh trái
            if (s.code === 'ART') { offLat = -0.05; offLng = -0.06; roleTag = 'Yểm trợ hỏa lực chiều sâu'; }
            else if (s.code === 'ARM') { offLat = 0.055; offLng = -0.02; roleTag = 'Mũi thọc sườn thiết giáp'; }
            else { offLat = -0.045; offLng = 0.015; roleTag = 'Gọng kìm bao vây bộ binh'; }
          } else {
            offLat = (idx % 2 === 0 ? 0.03 : -0.03);
            offLng = -0.03 * (idx + 1);
            roleTag = `Tiến công chính diện cánh ${idx + 1}`;
          }
          const tLat = ctxLatLng.lat + offLat;
          const tLng = ctxLatLng.lng + offLng;
          if (!isPointAtSea(tLat, tLng)) {
            assignLandRoute(s, tLat, tLng);
            const hqDelayMult = hq.tacticalIQ >= 80 ? 0.72 : (hq.tacticalIQ < 55 ? 1.45 : 1.0);
            s.orderDelaySec = Math.max(6, Math.round((25 + idx * 8) * hqDelayMult * sMod.delayMult));
            s.prepTotalSec = Math.max(90, Math.round(480 * hqDelayMult * sMod.prepMult));
            s.prepRemSec = s.prepTotalSec;
            s.order = `[HQ ${hq.shortName}] ${roleTag}`;
            s.status = `Nhận phân nhiệm (${sMod.tag})`;
          }
        });
        addC2Log(`[HQ-AI • ${hq.rank} ${hq.name}] Ban hành phương án ${isFlankDoctrine ? 'HIỆP ĐỒNG GỌNG KÌM & BỌC SƯỜN' : 'TIẾN CÔNG CHÍNH DIỆN'} cho ${subs.length} đơn vị (IQ ${hq.tacticalIQ} • Sáng tạo ${hq.creativity}).`);
      } else {
        const cName = u.commander ? `${u.commander.rank} ${u.commander.name}` : u.callsign;
        addC2Log(`[CO2 • ${cmdMod.tag}] ${u.callsign} (${cName}) nhận lệnh ${labels[orderType]} — Delay ${u.orderDelaySec}s • Prep ${formatDuration(u.prepTotalSec)}.`);
      }

      SFX.ping();
      renderAllUnitsOnMap();
    }

    function toggleTargetMode(forceState) {
      SIM.targetingMode = typeof forceState === 'boolean' ? forceState : !SIM.targetingMode;
      document.getElementById('map-mode-banner').classList.toggle('hidden', !SIM.targetingMode);
      document.getElementById('btn-target-mode').classList.toggle('danger', SIM.targetingMode);
      document.getElementById('hud-mode-label').textContent = SIM.targetingMode ? 'TARGET LOCK' : 'TRACK';
    }

    function assignAttackTarget(attackerId, targetId) {
      const atk = UNITS.find(u => u.id === attackerId && u.hp > 0);
      const tgt = UNITS.find(u => u.id === targetId && u.hp > 0);
      if (!atk || !tgt) return;
      if (atk.code === 'SUP') {
        showToast(`${atk.callsign} là đơn vị Hậu cần không có vũ khí tấn công!`);
        return;
      }
      if (!canUnitEngage(atk, tgt)) {
        showToast(`${atk.callsign} (${atk.code}) không thể đánh mục tiêu ${tgt.callsign} (${tgt.domain.toUpperCase()})!`);
        return;
      }
      const wx = getCurrentWeather();
      if (atk.domain === 'air' && wx.airHazard) {
        showToast(`Cấm xuất kích: ${atk.callsign} không thể cất cánh trong điều kiện ${wx.name}!`);
        return;
      }
      atk.attackTargetId = tgt.id;
      atk.target = null;
      atk.order = `Khóa & Tiêu diệt ${tgt.callsign}`;
      atk.status = 'Đang khóa mục tiêu (FIRE)';
      SFX.ping();
      addC2Log(`[KHÓA MỤC TIÊU] ${atk.callsign} đã khóa mục tiêu ${tgt.callsign} (Cự ly ${haversineKm(atk.lat, atk.lng, tgt.lat, tgt.lng).toFixed(1)} km).`);
      renderAllUnitsOnMap();
    }

    function clearAttackTarget(unitId) {
      const u = UNITS.find(x => x.id === unitId);
      if (!u) return;
      u.attackTargetId = null;
      u.order = 'Trực chiến theo ROE hiện tại';
      u.status = 'Đã hủy khóa mục tiêu';
      renderAllUnitsOnMap();
    }

    function holdUnitPosition(unitId) {
      const u = UNITS.find(x => x.id === unitId && x.hp > 0);
      if (!u) return;
      u.target = null;
      u.routeWaypoints = null;
      u.finalDest = null;
      u.attackTargetId = null;
      u.orderDelaySec = 0;
      u.prepRemSec = 0;
      u.prepTotalSec = 0;
      u.prepStage = '';
      u.status = 'Dừng tại chỗ / Chốt giữ vị trí (HOLD POS)';
      u.order = 'Giữ nguyên vị trí hiện tại';
      SFX.ping();
      addC2Log(`[HOLD POS] ${u.callsign} đã dừng khẩn cấp và chốt giữ tại vị trí hiện tại.`);
      showToast(`${u.callsign}: Đã dừng khẩn cấp (HOLD POS)!`);
      renderAllUnitsOnMap();
    }

    function ctxAllFocusTarget(targetId) {
      hideContextMenu();
      const tgt = UNITS.find(u => u.id === targetId && u.hp > 0);
      if (!tgt) return;
      let count = 0;
      UNITS.forEach(u => {
        if (u.side !== 'hostile' && u.hp > 0 && canUnitEngage(u, tgt)) {
          u.attackTargetId = tgt.id;
          u.status = `Tập trung hỏa lực vào ${tgt.callsign}`;
          count++;
        }
      });
      SFX.alert();
      addC2Log(`[TẬP TRUNG HỎA LỰC] ${count} đơn vị Quân Ta đồng loạt khóa mục tiêu ${tgt.callsign}!`);
      showToast(`Đã lệnh ${count} đơn vị tập trung hỏa lực vào ${tgt.callsign}!`);
      renderAllUnitsOnMap();
    }

    // ==================== ĐO CỰ LY / LOS THỰC TẾ THEO SRTM DEM ====================
    function toggleLosTool() {
      SIM.losMode = !SIM.losMode;
      SIM.losFirstPoint = null;
      if (!SIM.losMode) closeLosProfile();
      document.getElementById('btn-los-tool').classList.toggle('active', SIM.losMode);
      showToast(SIM.losMode ? 'Chế độ Đo cự ly / SRTM LOS: Nhấp 2 điểm trên bản đồ.' : 'Đã tắt công cụ Đo cự ly / LOS.');
    }

    function closeLosProfile() {
      document.getElementById('los-profile-panel').classList.remove('open');
      if (map && mapLoaded && map.getSource('los-line')) {
        map.getSource('los-line').setData({ type: 'FeatureCollection', features: [] });
      }
    }

    async function handleLosClick(latlng) {
      if (!SIM.losFirstPoint) {
        SIM.losFirstPoint = latlng;
        showToast('Đã chọn điểm đầu — nhấp điểm thứ hai để tính mặt cắt SRTM DEM & LOS.');
        return;
      }
      const p1 = SIM.losFirstPoint;
      const p2 = latlng;
      SIM.losFirstPoint = null;
      SIM.losMode = false;
      document.getElementById('btn-los-tool').classList.remove('active');

      try {
        const res = await fetch('/api/dem/los', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lat1: p1.lat, lng1: p1.lng, h1: 25, lat2: p2.lat, lng2: p2.lng, h2: 25, radio: true, samples: 64 })
        }).then(r => r.json());

        const color = res.clear ? '#A7D15A' : '#EF4444';
        const features = [{
          type: 'Feature',
          properties: { color },
          geometry: { type: 'LineString', coordinates: [[p1.lng, p1.lat], [p2.lng, p2.lat]] }
        }];
        if (!res.clear && res.obstruction_point) {
          features.push({
            type: 'Feature',
            properties: { color: '#EF4444' },
            geometry: { type: 'Point', coordinates: [res.obstruction_point.lng, res.obstruction_point.lat] }
          });
        }
        if (map && mapLoaded && map.getSource('los-line')) {
          map.getSource('los-line').setData({ type: 'FeatureCollection', features });
        }

        renderLosProfileHUD(res);
        addC2Log(`[SRTM LOS] Cự ly ${res.distance_km} km • Đỉnh cao nhất ${res.max_terrain_m}m • Kết quả: ${res.clear ? 'THÔNG THOÁNG' : `BỊ NÚI CHE KHUẤT (+${res.max_obstruction_m}m tại ${res.obstruction_point.dist_km} km)`}.`);
      } catch (e) {
        showToast('Lỗi tính toán SRTM LOS: ' + e.message);
      }
    }

    function renderLosProfileHUD(res) {
      const panel = document.getElementById('los-profile-panel');
      const sum = document.getElementById('los-prof-summary');
      const svg = document.getElementById('los-prof-svg');
      const statusBadge = res.clear
        ? '<span class="text-[#A7D15A] font-bold">● LOS THÔNG THOÁNG</span>'
        : `<span class="text-red-400 font-bold">✕ BỊ CHE KHUẤT (+${res.max_obstruction_m}m)</span>`;
      sum.innerHTML = `
        <span>CỰ LY: <strong class="text-white">${res.distance_km} km</strong></span>
        <span>ĐỈNH CAO: <strong class="text-amber-300">${res.max_terrain_m}m</strong></span>
        ${statusBadge}
      `;

      const prof = res.profile || [];
      if (prof.length < 2) { panel.classList.add('open'); return; }
      const W = 360, H = 95, padL = 6, padR = 6, padT = 10, padB = 12;
      const maxH = Math.max(200, ...prof.map(p => Math.max(p.ground_m, p.ray_m))) * 1.12;
      const maxD = Math.max(0.1, res.distance_km);
      const sx = d => padL + (d / maxD) * (W - padL - padR);
      const sy = h => H - padB - (Math.max(0, h) / maxH) * (H - padT - padB);

      const groundPts = prof.map(p => `${sx(p.dist_km).toFixed(1)},${sy(p.ground_m).toFixed(1)}`).join(' ');
      const areaPts = `${sx(0).toFixed(1)},${H - padB} ${groundPts} ${sx(maxD).toFixed(1)},${H - padB}`;
      const rayPts = prof.map(p => `${sx(p.dist_km).toFixed(1)},${sy(p.ray_m).toFixed(1)}`).join(' ');
      const rayColor = res.clear ? '#A7D15A' : '#F87171';

      let peakMark = '';
      if (!res.clear && res.obstruction_point) {
        const ox = sx(res.obstruction_point.dist_km).toFixed(1);
        const oy = sy(res.obstruction_point.ground_m).toFixed(1);
        peakMark = `<circle cx="${ox}" cy="${oy}" r="3.5" fill="#EF4444" stroke="#FFF" stroke-width="1"/>`;
      }

      svg.innerHTML = `
        <line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" stroke="#23272F" stroke-width="1"/>
        <polygon points="${areaPts}" fill="rgba(148,185,79,0.22)" stroke="#94B94F" stroke-width="1.2"/>
        <polyline points="${rayPts}" fill="none" stroke="${rayColor}" stroke-width="1.5" stroke-dasharray="4 2"/>
        ${peakMark}
        <text x="8" y="12" fill="#94A3B8" font-size="8" font-family="monospace">MAX ${Math.round(maxH)}m</text>
        <text x="${W - 48}" y="${H - 2}" fill="#94A3B8" font-size="8" font-family="monospace">${res.distance_km}km</text>
      `;
      panel.classList.add('open');
    }

    function toggleLayer(name) {
      SIM.layers[name] = !SIM.layers[name];
      const btn = document.getElementById('btn-layer-' + name);
      if (btn) btn.classList.toggle('active', SIM.layers[name]);
      if (name === 'zones') renderControlZones();
      if (name === 'alife') renderALifeZones();
      if (name === 'roads') refreshRoadsAndBridges();
      renderAllUnitsOnMap();
    }

    function flyToTheater(th) {
      const views = {
        north:   [21.25, 106.55, 8],
        central: [16.12, 108.42, 9],
        south:   [10.82, 106.65, 8],
        sea:     [12.20, 110.20, 7]
      };
      if (views[th]) flyMapTo(views[th][0], views[th][1], views[th][2]);
    }

"""

    html = replace_between(
        html,
        "    // ==================== BẢN ĐỒ LEAFLET 2D & KÝ HIỆU ATC ====================",
        "    // ==================== ĐỘNG CƠ MÔ PHỎNG THỜI GIAN THỰC 1:1 ====================",
        maplibre_block,
        "maplibre_engine_block",
    )

    # 12. Upgrade Land Unit waypoint movement (follows OSM roadWaypoints!) & LOG-01 return route
    html = replace_once(
        html,
        """          if (distKm <= Math.max(0.15, stepKm)) {
            u.lat = u.target.lat;
            u.lng = u.target.lng;
            u.target = null;""",
        """          if (distKm <= Math.max(0.15, stepKm)) {
            u.lat = u.target.lat;
            u.lng = u.target.lng;
            if (Array.isArray(u.routeWaypoints) && u.routeWaypoints.length > 1) {
              u.routeWaypoints.shift();
              u.target = { lat: u.routeWaypoints[0][0], lng: u.routeWaypoints[0][1] };
              needsRefresh = true;
              return;
            }
            u.routeWaypoints = null;
            u.finalDest = null;
            u.target = null;""",
        "waypoint_advancement",
    )

    # LOG-01 return to home depot also uses OSM routing!
    html = replace_once(
        html,
        """                u.supplyMission.stage = 'RETURN';
                u.target = { lat: u.homeLat, lng: u.homeLng };""",
        """                u.supplyMission.stage = 'RETURN';
                assignLandRoute(u, u.homeLat, u.homeLng);""",
        "log_return_osm",
    )

    # 13. Upgrade runSensorAndCombatEngine to check REAL SRTM DEM Radar Line-of-Sight!
    html = replace_once(
        html,
        """      // 1. Cảm biến phát hiện mục tiêu (FoW chịu ảnh hưởng thời tiết)
      hostiles.forEach(h => {
        if (h.detected) return;
        for (const f of friendlies) {
          const effRad = (f.emcon === 'PASSIVE' ? f.radarKm * 0.45 : f.radarKm) * wx.radarMult;
          if (haversineKm(f.lat, f.lng, h.lat, h.lng) <= effRad) {
            h.detected = true;
            SFX.ping();
            addC2Log(`[RADAR] ${f.callsign} phát hiện mục tiêu địch ${h.callsign} (${h.code})!`);
            break;
          }
        }
      });""",
        """      // 1. Cảm biến phát hiện mục tiêu (FoW chịu ảnh hưởng thời tiết + CHE KHUẤT ĐỊA HÌNH SRTM DEM)
      const losPairs = [];
      hostiles.forEach(h => {
        if (h.detected) return;
        for (const f of friendlies) {
          const effRad = (f.emcon === 'PASSIVE' ? f.radarKm * 0.45 : f.radarKm) * wx.radarMult;
          if (haversineKm(f.lat, f.lng, h.lat, h.lng) <= effRad) {
            losPairs.push({
              id: `${f.id}|${h.id}`,
              f, h,
              lat1: f.lat, lng1: f.lng, h1: f.domain === 'air' ? 5000 : 30,
              lat2: h.lat, lng2: h.lng, h2: h.domain === 'air' ? 1200 : 15
            });
            break;
          }
        }
      });
      if (losPairs.length > 0 && !SIM._losCheckBusy) {
        SIM._losCheckBusy = true;
        fetch('/api/dem/batch-los', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pairs: losPairs.map(p => ({ id: p.id, lat1: p.lat1, lng1: p.lng1, h1: p.h1, lat2: p.lat2, lng2: p.lng2, h2: p.h2 }))
          })
        })
          .then(r => r.json())
          .then(d => {
            (d.results || []).forEach(r => {
              const pair = losPairs.find(p => p.id === r.id);
              if (!pair || pair.h.detected) return;
              if (r.clear) {
                pair.h.detected = true;
                SFX.ping();
                addC2Log(`[RADAR SRTM] ${pair.f.callsign} phát hiện mục tiêu địch ${pair.h.callsign} (${pair.h.code}) — LOS thông thoáng!`);
                renderAllUnitsOnMap();
              } else if (!pair.h._maskedLogged) {
                pair.h._maskedLogged = true;
                addC2Log(`[CHE KHUẤT ĐỊA HÌNH] Sóng Radar ${pair.f.callsign} bị dãy núi cao ${Math.round(r.max_terrain_m)}m che khuất mục tiêu ẩn nấp!`);
              }
            });
          })
          .catch(() => {})
          .finally(() => { SIM._losCheckBusy = false; });
      }""",
        "radar_srtm_los_combat",
    )

    # 14. Persist friendly casualties directly to SQLite in recordCombatCasualties
    html = replace_once(
        html,
        """        // Ánh xạ thương vong chính xác theo đơn vị Quân Ta bị trúng hỏa lực
        const unitHealthy = ALL_SOLDIERS.filter(s => s.unitId === victim.id && s.status === 'Sẵn sàng');
        const pool = unitHealthy.length > 0 ? unitHealthy : ALL_SOLDIERS.filter(s => s.status === 'Sẵn sàng');
        const casCount = Math.min(pool.length, destroyed ? 5 : 2);
        for (let i = 0; i < casCount; i++) {
          const s = pool[i];
          const r = Math.random();
          const sev = r < 0.25 ? 'Hy sinh' : (r < 0.6 ? 'Thương nặng' : 'Thương nhẹ');
          s.status = sev;
          s.medReport = makeMedicalReport(victim, sev);
          if (sev === 'Hy sinh') SIM.losses.milKia++;
          else if (sev === 'Thương nặng') SIM.losses.milHeavy++;
          else SIM.losses.milLight++;
        }""",
        """        // Ánh xạ & lưu bền vững thương vong vào CSDL SQLite
        const casCount = destroyed ? 5 : 2;
        fetch('/api/soldiers/casualty', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            unit_id: victim.id,
            unit_name: victim.name,
            count: casCount,
            sim_time: formatSimTime(SIM.timeMs),
            coords: `${victim.lat.toFixed(3)}N, ${victim.lng.toFixed(3)}E`,
            agent: `Hỏa lực từ ${attacker.callsign}`
          })
        })
          .then(r => r.json())
          .then(res => {
            SIM.losses.milKia += (res.kia || 0);
            SIM.losses.milHeavy += (res.heavy || 0);
            SIM.losses.milLight += (res.light || 0);
            SOLDIER_PAGE_CACHE = {};
            updateLossStripUI();
          })
          .catch(() => {});""",
        "sqlite_casualties",
    )

    # 15. Fix A-Life militia mobilization & FORGEN & Scenario reset (remove ALL_SOLDIERS array mutations)
    html = replace_between(
        html,
        "          const startStt = ALL_SOLDIERS.length + 1;",
        "          renderALifeZones();",
        """          // Quân số DQTV được quản lý bền vững trong SQLite
          renderALifeZones();""",
        "alife_soldiers_cleanup",
    )

    # Fix map.panTo in renderOrbatTree
    html = replace_once(
        html,
        "onclick=\"selectUnit('${u.id}'); map.panTo([${u.lat}, ${u.lng}])\"",
        "onclick=\"selectUnit('${u.id}'); panMapTo(${u.lat}, ${u.lng})\"",
        "orbat_panto",
    )

    # Wire resupplyUnitNow to OSM Routing for LOG-01!
    html = replace_once(
        html,
        """        logUnit.supplyMission = { targetUnitId: u.id, stage: 'TO_UNIT' };
        logUnit.target = { lat: u.lat, lng: u.lng };""",
        """        logUnit.supplyMission = { targetUnitId: u.id, stage: 'TO_UNIT' };
        assignLandRoute(logUnit, u.lat, u.lng);""",
        "resupply_land_osm",
    )
    html = replace_once(
        html,
        """        logUnit.supplyMission = { targetUnitId: u.id, stage: 'TO_UNIT' };
        logUnit.target = base ? { lat: base.lat, lng: base.lng } : { lat: u.homeLat, lng: u.homeLng };""",
        """        logUnit.supplyMission = { targetUnitId: u.id, stage: 'TO_UNIT' };
        const dstBase = base ? { lat: base.lat, lng: base.lng } : { lat: u.homeLat, lng: u.homeLng };
        assignLandRoute(logUnit, dstBase.lat, dstBase.lng);""",
        "resupply_base_osm",
    )

    # 16. Replace Personnel Excel 2-Sheet logic with SQLite Server-Side Virtual Scroll & Summary
    sqlite_per_block = r"""    // ==================== PHÂN HỆ [PER] QUẢN LÝ NHÂN SỰ EXCEL 2 SHEET (SQLITE BACKEND) ====================
    async function changeDivisionScale(val) {
      const n = parseInt(val, 10);
      showToast(`Đang khởi tạo ${n.toLocaleString('vi-VN')} hồ sơ chiến sĩ trong SQLite...`);
      await generateSoldiers(n);
      showToast(`Đã lưu ${n.toLocaleString('vi-VN')} hồ sơ quân nhân vào CSDL SQLite!`);
    }

    async function populateUnitFilterDropdown() {
      const sel = document.getElementById('per-unit-filter');
      if (!sel) return;
      const cur = sel.value;
      try {
        const data = await fetch('/api/soldiers/units').then(r => r.json());
        const names = data.units || [];
        sel.innerHTML = `<option value="ALL">Tất cả Đơn vị trực thuộc (${names.length})</option>` +
          names.map(n => `<option value="${n}">${n}</option>`).join('');
        if (names.includes(cur)) sel.value = cur;
      } catch (e) {}
    }

    function toggleFavFilter() {
      FAV_ONLY = !FAV_ONLY;
      document.getElementById('btn-per-fav').classList.toggle('active', FAV_ONLY);
      applyPersonnelFilters();
    }

    function getPersonnelQueryParams(offset = 0, limit = 60) {
      const unit = document.getElementById('per-unit-filter')?.value || 'ALL';
      const role = document.getElementById('per-role-filter')?.value || 'ALL';
      const status = document.getElementById('per-status-filter')?.value || 'ALL';
      const q = (document.getElementById('per-search-input')?.value || '').trim();
      const params = new URLSearchParams({
        offset: String(offset),
        limit: String(limit),
        unit, role, status,
        fav: FAV_ONLY ? '1' : '0',
        q
      });
      return params.toString();
    }

    async function applyPersonnelFilters() {
      SOLDIER_PAGE_CACHE = {};
      const container = document.getElementById('sheet-roster');
      if (container) container.scrollTop = 0;
      await fetchAndRenderSoldierWindow(0);
    }

    let virtualScrollTimer = null;
    function renderVirtualRows() {
      clearTimeout(virtualScrollTimer);
      virtualScrollTimer = setTimeout(() => {
        const container = document.getElementById('sheet-roster');
        if (!container) return;
        const startIdx = Math.max(0, Math.floor(container.scrollTop / 28) - 4);
        fetchAndRenderSoldierWindow(startIdx);
      }, 25);
    }

    async function fetchAndRenderSoldierWindow(startIdx) {
      const container = document.getElementById('sheet-roster');
      const rowsBox = document.getElementById('virtual-rows');
      if (!container || !rowsBox) return;

      const rowH = 28;
      const limit = Math.max(40, Math.ceil((container.clientHeight || 520) / rowH) + 14);
      const qs = getPersonnelQueryParams(startIdx, limit);

      try {
        const data = await fetch('/api/soldiers?' + qs).then(r => r.json());
        SQLITE_TOTAL_SOLDIERS = data.total || 0;
        SQLITE_FILTERED_SOLDIERS = data.filtered || 0;

        document.getElementById('per-filtered-cnt').textContent = SQLITE_FILTERED_SOLDIERS.toLocaleString('vi-VN');
        document.getElementById('per-total-cnt').textContent = SQLITE_TOTAL_SOLDIERS.toLocaleString('vi-VN');
        document.getElementById('virtual-spacer').style.height = (SQLITE_FILTERED_SOLDIERS * rowH) + 'px';

        const items = data.items || [];
        items.forEach(s => { SOLDIER_PAGE_CACHE[s.stt] = s; });

        if (!SELECTED_SOLDIER_OBJ && items.length > 0) {
          SELECTED_SOLDIER_ID = items[0].stt;
          SELECTED_SOLDIER_OBJ = items[0];
          renderSoldierDetail();
        }

        rowsBox.style.transform = `translateY(${startIdx * rowH}px)`;
        rowsBox.innerHTML = items.map(s => {
          const rowCls = s.status === 'Hy sinh' ? 'row-kia' : (s.status !== 'Sẵn sàng' ? 'row-wia' : '');
          const selCls = s.stt === SELECTED_SOLDIER_ID ? 'selected' : '';
          const stColor = s.status === 'Sẵn sàng' ? 'text-[#A7D15A]' : (s.status === 'Hy sinh' ? 'text-slate-500 font-bold' : 'text-red-400 font-bold');
          return `
            <div class="excel-row ${rowCls} ${selCls}" onclick="selectSoldier(${s.stt})">
              <div class="text-center font-bold ${s.fav ? 'text-[#D4A74A]' : 'text-slate-600'}" onclick="event.stopPropagation(); toggleSoldierFav(${s.stt})">★</div>
              <div class="mono text-slate-500">${s.stt}</div>
              <div>${s.unitName}</div>
              <div class="text-slate-300">${s.role}</div>
              <div class="font-semibold text-slate-100">${s.fullName}</div>
              <div>${s.gender}</div>
              <div class="mono">${s.birthYear}</div>
              <div>${s.hometown}</div>
              <div class="mono text-[10px] text-slate-400">${s.vehicle}</div>
              <div class="${stColor}">${s.status}</div>
              <div class="text-slate-400">${s.emotion}</div>
            </div>
          `;
        }).join('');
      } catch (e) {
        console.error('SQLite soldiers query error:', e);
      }
    }

    async function selectSoldier(stt) {
      SELECTED_SOLDIER_ID = stt;
      if (SOLDIER_PAGE_CACHE[stt]) {
        SELECTED_SOLDIER_OBJ = SOLDIER_PAGE_CACHE[stt];
      } else {
        try {
          SELECTED_SOLDIER_OBJ = await fetch(`/api/soldiers/${stt}`).then(r => r.json());
        } catch (e) {}
      }
      renderSoldierDetail();
      renderVirtualRows();
    }

    async function toggleSoldierFav(stt) {
      try {
        const updated = await fetch(`/api/soldiers/${stt}/fav`, { method: 'POST' }).then(r => r.json());
        if (updated && updated.stt) {
          SOLDIER_PAGE_CACHE[stt] = updated;
          if (SELECTED_SOLDIER_ID === stt) SELECTED_SOLDIER_OBJ = updated;
          renderSoldierDetail();
          renderVirtualRows();
        }
      } catch (e) {}
    }

    function renderSoldierDetail() {
      const box = document.getElementById('soldier-detail-panel');
      const s = SELECTED_SOLDIER_OBJ;
      if (!s) {
        box.innerHTML = '<div class="text-slate-500 mono text-xs">NO RECORD FOUND</div>';
        return;
      }
      box.innerHTML = `
        <div class="border border-[#23272F] bg-[#14171D] p-2.5 rounded-[3px]">
          <div class="flex justify-between items-center">
            <span class="mono text-[10px] text-slate-500">SQLITE ID #${s.stt.toString().padStart(5, '0')}</span>
            <button onclick="toggleSoldierFav(${s.stt})" class="r-chip text-[9.5px] ${s.fav ? 'warn' : ''}">${s.fav ? '★ TRACKED' : '☆ TRACK'}</button>
          </div>
          <div class="text-sm font-bold text-white mt-1">${s.fullName}</div>
          <div class="text-[11px] font-semibold text-[#A7D15A]">${s.rank}</div>
          <div class="text-[10.5px] text-slate-400">${s.unitName}</div>
        </div>
        <div class="border border-[#23272F] bg-[#0F1216] p-2.5 rounded-[3px] space-y-1 text-[11px] text-slate-300">
          <div class="mono font-bold uppercase text-[9.5px] text-slate-500 border-b border-[#23272F] pb-1">Lý lịch Nhân thân & Gia đình</div>
          <div><span class="text-slate-500">Năm sinh / Giới:</span> ${s.birthYear} (${s.gender})</div>
          <div><span class="text-slate-500">Quê quán:</span> ${s.hometown}</div>
          <div><span class="text-slate-500">Thường trú:</span> ${s.residence}</div>
          <div><span class="text-slate-500">Gia đình:</span> ${s.familyStatus}</div>
          <div><span class="text-slate-500">Khí tài:</span> <span class="mono text-[#A7D15A]">${s.vehicle}</span></div>
          <div><span class="text-slate-500">Nhập ngũ:</span> ${s.joinReason}</div>
        </div>
        <div class="border border-[#23272F] bg-[#0F1216] p-2.5 rounded-[3px] space-y-1 text-[11px]">
          <div class="mono font-bold uppercase text-[9.5px] text-slate-500 border-b border-[#23272F] pb-1">Tâm lý & Nhật ký Gần nhất</div>
          <div class="text-slate-300"><span class="text-slate-500">Tâm lý:</span> ${s.emotion} (Sĩ khí ${s.morale}%)</div>
          <div class="p-2 bg-[#161A15] border-l-2 border-[#94B94F] italic text-slate-300">"${s.diary}"</div>
        </div>
        ${s.medReport ? `
          <div class="border border-red-500/70 bg-red-950/35 p-2.5 rounded-[3px] space-y-1 text-[11px] text-red-100">
            <div class="mono font-bold uppercase text-[10px] text-red-400 border-b border-red-500/40 pb-1">
              PHIẾU BÁO CÁO QUÂN Y (${s.status.toUpperCase()})
            </div>
            <div><strong class="text-red-300">Thời gian & Tọa độ:</strong> <span class="mono">${s.medReport.time} | ${s.medReport.coords}</span></div>
            <div><strong class="text-red-300">Tác nhân:</strong> ${s.medReport.agent}</div>
            <div><strong class="text-red-300">Chẩn đoán:</strong> ${s.medReport.diagnosis}</div>
            <div><strong class="text-red-300">Xử trí / Kết luận:</strong> <strong>${s.medReport.conclusion}</strong></div>
          </div>
        ` : ''}
      `;
    }

    async function renderSummarySheet() {
      const tbody = document.getElementById('summary-tbody');
      if (!tbody) return;
      try {
        const data = await fetch('/api/soldiers/summary').then(r => r.json());
        const rows = data.summary || [];
        tbody.innerHTML = rows.map((g, idx) => `
          <tr class="hover:bg-[#171B22]">
            <td class="p-2 border-r border-[#1E232C] text-slate-500">${idx + 1}</td>
            <td class="p-2 border-r border-[#1E232C] font-sans font-semibold text-slate-200">${g.unit_name}</td>
            <td class="p-2 border-r border-[#1E232C] text-right font-bold text-white">${g.total.toLocaleString('vi-VN')}</td>
            <td class="p-2 border-r border-[#1E232C] text-right">${g.male.toLocaleString('vi-VN')}</td>
            <td class="p-2 border-r border-[#1E232C] text-right">${g.female.toLocaleString('vi-VN')}</td>
            <td class="p-2 border-r border-[#1E232C] text-right">${g.married.toLocaleString('vi-VN')}</td>
            <td class="p-2 border-r border-[#1E232C] text-right">${g.single.toLocaleString('vi-VN')}</td>
            <td class="p-2 border-r border-[#1E232C] text-right font-bold ${g.cas > 0 ? 'text-red-400' : 'text-slate-600'}">${g.cas}</td>
            <td class="p-2 text-right font-bold text-[#A7D15A]">${Math.round(g.avg_morale || 88)}%</td>
          </tr>
        `).join('');
      } catch (e) {}
    }

    function switchExcelSheet(sheet) {
      CURRENT_SHEET = sheet;
      const isRoster = sheet === 'roster';
      document.getElementById('sheet-roster').classList.toggle('hidden', !isRoster);
      document.getElementById('sheet-summary').classList.toggle('hidden', isRoster);

      const tabR = document.getElementById('tab-sheet-roster');
      const tabS = document.getElementById('tab-sheet-summary');
      tabR.className = isRoster
        ? 'px-3 h-6 bg-[#171B22] border-t-2 border-[#94B94F] text-[#A7D15A] mono font-bold text-[10.5px]'
        : 'px-3 h-6 bg-[#0F1216] text-slate-400 mono font-semibold text-[10.5px] hover:text-white';
      tabS.className = !isRoster
        ? 'px-3 h-6 bg-[#171B22] border-t-2 border-[#94B94F] text-[#A7D15A] mono font-bold text-[10.5px]'
        : 'px-3 h-6 bg-[#0F1216] text-slate-400 mono font-semibold text-[10.5px] hover:text-white';

      if (!isRoster) renderSummarySheet();
    }

    function jumpToCasualtiesSheet() {
      switchView('personnel');
      switchExcelSheet('roster');
      document.getElementById('per-status-filter').value = 'CASUALTY';
      applyPersonnelFilters();
    }

"""
    html = replace_between(
        html,
        "    // ==================== PHÂN HỆ [PER] QUẢN LÝ NHÂN SỰ EXCEL 2 SHEET ====================",
        "    function flashLossCell(id) {",
        sqlite_per_block,
        "sqlite_personnel_section",
    )

    # 17. Cleanup FORGEN ALL_SOLDIERS push & Scenario reset ALL_SOLDIERS + flyTo
    html = replace_between(
        html,
        "      const startStt = ALL_SOLDIERS.length + 1;",
        "      UNITS.push({",
        """      // Quân số mới được đồng bộ vào CSDL SQLite
      """,
        "forgen_soldiers_cleanup",
    )
    html = replace_once(
        html,
        "ALL_SOLDIERS.forEach(s => { s.status = 'Sẵn sàng'; s.medReport = null; });",
        "regenerateCampaignCast('SCENARIO');",
        "scenario_reset_sqlite_casualties",
    )
    html = replace_once(
        html,
        "map.flyTo(tp.center, tp.zoom, { duration: 0.9 });",
        "flyMapTo(tp.center[0], tp.center[1], tp.zoom);",
        "scenario_flyto",
    )

    # 18. Replace Save/Load localStorage with Persistent SQLite Save Slots (5 slots + DB stats)
    sqlite_save_block = r"""    // ==================== LƯU / TẢI BỀN VỮNG SQLITE & XUẤT JSON ====================
    async function openSaveModal() {
      const box = document.getElementById('save-slots-body');
      let slotsMap = {};
      let dbStats = null;
      try {
        const [sRes, dRes] = await Promise.all([
          fetch('/api/saves').then(r => r.json()),
          fetch('/api/db/stats').then(r => r.json())
        ]);
        (sRes.slots || []).forEach(s => { slotsMap[s.slot_id] = s; });
        dbStats = dRes;
      } catch (e) {}

      const statsBar = dbStats ? `
        <div class="p-2 bg-[#0C0E12] border border-[#23272F] rounded-[3px] mono text-[10px] text-slate-400 flex flex-wrap justify-between gap-2">
          <span>SQLITE DB: <strong class="text-[#A7D15A]">${dbStats.size_kb} KB</strong></span>
          <span>QUÂN NHÂN: <strong class="text-white">${dbStats.soldiers.toLocaleString('vi-VN')}</strong></span>
          <span>NHẬT KÝ: <strong class="text-sky-300">${dbStats.battle_logs.toLocaleString('vi-VN')}</strong></span>
        </div>
      ` : '';

      box.innerHTML = statsBar + [1, 2, 3, 4, 5].map(slot => {
        const meta = slotsMap[slot];
        const info = meta ? `${meta.scenario_name} • ${meta.sim_time} (Lưu: ${meta.saved_at})` : 'Ô lưu SQLite trống';
        return `
          <div class="border border-[#23272F] bg-[#14171D] p-2.5 rounded-[3px] flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="mono text-[10px] font-bold text-[#A7D15A]">SQLITE SLOT #${slot}</div>
              <div class="text-[11px] text-slate-300 truncate">${info}</div>
            </div>
            <div class="flex gap-1.5 shrink-0">
              <button onclick="saveToSlot(${slot})" class="r-chip active">LƯU DB</button>
              ${meta ? `<button onclick="loadFromSlot(${slot})" class="r-chip warn">TẢI DB</button>` : ''}
            </div>
          </div>
        `;
      }).join('');
      document.getElementById('modal-save').classList.add('open');
    }

    async function saveToSlot(slot) {
      const payload = {
        meta: { scen: SIM.scenarioName, time: formatSimTime(SIM.timeMs) },
        sim: {
          timeMs: SIM.timeMs, startMs: SIM.startMs, durationDays: SIM.durationDays,
          budgetB: SIM.budgetB, scenarioName: SIM.scenarioName, enemyNation: SIM.enemyNation,
          campaignEnded: SIM.campaignEnded, campaignResult: SIM.campaignResult, defeatReason: SIM.defeatReason,
          rules: SIM.rules, weather: SIM.weather, losses: SIM.losses, lootItems: SIM.lootItems
        },
        units: UNITS,
        zones: CONTROL_ZONES,
        alifeStates: ALIFE_ZONES.map(az => ({ id: az.id, mobilized: az.mobilized, pop: az.pop, evacPct: az.evacPct })),
        warehouse: WAREHOUSE
      };
      try {
        await fetch(`/api/saves/${slot}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        await openSaveModal();
        showToast(`Đã lưu bền vững chiến dịch vào SQLite Slot #${slot}`);
      } catch (e) {
        showToast('Lỗi lưu SQLite: ' + e.message);
      }
    }

    async function loadFromSlot(slot) {
      try {
        const res = await fetch(`/api/saves/${slot}`);
        if (!res.ok) return;
        const data = await res.json();
        applyLoadedSnapshotData(data);
        closeModal('modal-save');
        showToast(`Đã khôi phục chiến dịch từ SQLite Slot #${slot}`);
      } catch (e) {
        showToast('Lỗi tải SQLite: ' + e.message);
      }
    }

"""
    html = replace_between(
        html,
        "    // ==================== LƯU / TẢI & XUẤT ANTIGRAVITY JSON ====================",
        "    function applyLoadedSnapshotData(data) {",
        sqlite_save_block,
        "sqlite_save_slots",
    )

    # 19. Export JSON personnelCount + map.resize() + persist addC2Log to SQLite + window.onload
    html = replace_once(
        html,
        "personnelCount: ALL_SOLDIERS.length",
        "personnelCount: SQLITE_TOTAL_SOLDIERS",
        "export_personnel_count",
    )
    html = replace_once(
        html,
        "setTimeout(() => { map.invalidateSize(); layoutATCLabels(); }, 80);",
        "setTimeout(() => { map.resize(); layoutATCLabels(); }, 80);",
        "map_resize",
    )
    html = replace_once(
        html,
        """    function addC2Log(msg) {
      const box = document.getElementById('c2-log-list');
      if (!box) return;
      const d = new Date(SIM.timeMs);
      const ts = d.toTimeString().slice(0, 8);
      const row = document.createElement('div');
      row.innerHTML = `<span class="text-slate-500">[${ts}]</span> ${msg}`;
      box.prepend(row);
      while (box.children.length > 60) box.removeChild(box.lastChild);
    }""",
        """    function addC2Log(msg, skipPersist = false) {
      const box = document.getElementById('c2-log-list');
      if (!box) return;
      const d = new Date(SIM.timeMs);
      const ts = d.toTimeString().slice(0, 8);
      const row = document.createElement('div');
      row.innerHTML = `<span class="text-slate-500">[${ts}]</span> ${msg}`;
      box.prepend(row);
      while (box.children.length > 80) box.removeChild(box.lastChild);
      if (!skipPersist) {
        fetch('/api/logs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sim_time: formatSimTime(SIM.timeMs), message: msg })
        }).catch(() => {});
      }
    }""",
        "persist_c2_log",
    )
    html = replace_between(
        html,
        "    window.onload = function () {",
        "  </script>",
        """    window.onload = async function () {
      initMapLibreMap();
      await populateUnitFilterDropdown();
      await applyPersonnelFilters();
      updateWeatherUI();
      updateLossStripUI();
      renderLeftObjectives();
      try {
        const h = await fetch('/api/health').then(r => r.json());
        addC2Log(`[SYSTEM v9.0 OFFLINE] Khởi động bản .EXE — MapLibre GL + PMTiles (${h.pmtiles_ready ? 'OK' : 'N/A'}) • ${h.dem_source} • SQLite (${h.db.soldiers.toLocaleString('vi-VN')} chiến sĩ).`, true);
      } catch (e) {
        addC2Log('[SYSTEM v9.0 OFFLINE] Khởi động STRATCOM C2 STUDIO Desktop.', true);
      }
      addC2Log('[OSM ROUTING] Nhấp chuột vào Cầu chiến lược trên bản đồ để Đánh sập / Bắc cầu phao; Lũ quét tự động cắt đường trũng.', true);
      addC2Log('[SRTM DEM] Vùng phủ Radar & công cụ Measure/LOS tính toán che khuất địa hình thực tế + Tên lửa bám địa hình TERCOM.', true);
      requestAnimationFrame(simLoop);
    };
""",
        "window_onload",
    )

    # 20. ZOMBIE / BIOHAZARD OUTBREAK MODE (MODAL + ENGINE + OSM BRIDGE CONTAINMENT + SQLITE BIO CASUALTIES)
    zombie_modal_html = """
  <!-- MODAL: [BIO] CHẾ ĐỘ ĐẠI DỊCH ZOMBIE (BIOHAZARD OUTBREAK) -->
  <div id="modal-zombie" class="modal-backdrop">
    <div class="modal-card w-full max-w-xl" style="border-color: rgba(168, 85, 247, 0.55);">
      <div class="px-3.5 py-2.5 bg-[#120A1A] border-b border-purple-500/35 flex justify-between items-center">
        <span class="mono font-bold text-[11px] uppercase tracking-wider text-[#D8B4FE]">☣ [BIO] CHẾ ĐỘ ĐẠI DỊCH ZOMBIE — PHÒNG THỦ SINH HỌC</span>
        <button onclick="closeModal('modal-zombie')" class="text-slate-400 hover:text-white font-bold">✕</button>
      </div>
      <div class="p-4 space-y-3 overflow-y-auto">
        <div id="zombie-status-banner" class="p-2.5 bg-[#0C0E12] border border-purple-500/35 rounded-[3px] text-[11px] text-slate-300">
          Chế độ Zombie đang <strong class="text-slate-400">TẮT</strong>. Kích hoạt để chuyển chiến trường sang kịch bản Đại dịch Sinh học (Xác sống hành quân theo đường bộ OSM, lây nhiễm khu dân cư A-Life và bị chặn khi ta đánh sập cầu).
        </div>

        <div class="grid grid-cols-2 gap-2.5">
          <div>
            <label class="block text-[10px] mono font-bold text-purple-300 mb-1 uppercase">1. Tâm dịch Bùng phát</label>
            <select id="zmb-theater" class="office-select w-full h-8">
              <option value="central" selected>Miền Trung (Đà Nẵng - Quảng Nam)</option>
              <option value="north">Miền Bắc (Hà Nội - Hải Phòng)</option>
              <option value="south">Miền Nam (TP.HCM - Biên Hòa)</option>
              <option value="all">Toàn quốc (Đa ổ dịch 3 miền)</option>
            </select>
          </div>
          <div>
            <label class="block text-[10px] mono font-bold text-purple-300 mb-1 uppercase">2. Cấp độ Đại dịch</label>
            <select id="zmb-level" class="office-select w-full h-8">
              <option value="1">Cấp 1 — Ổ dịch Cục bộ (1 Ổ • 3 Bầy)</option>
              <option value="2" selected>Cấp 2 — Đại dịch Lây lan (2 Ổ • 5 Bầy)</option>
              <option value="3">Cấp 3 — Tận thế Siêu đột biến (3 Ổ • 8 Bầy + Brute)</option>
            </select>
          </div>
        </div>

        <div class="p-2.5 bg-[#0C0E12] border border-[#23272F] rounded-[3px] space-y-1.5 text-[10.5px] text-slate-300 leading-relaxed">
          <div class="mono text-[9.5px] font-bold text-[#C084FC] uppercase">Cơ chế Tác chiến Sinh học (Tích hợp OSM + SRTM + SQLite)</div>
          <div>• <strong class="text-purple-300">Ổ dịch (Z-HIVE)</strong>: Liên tục sinh thêm bầy xác sống (<span class="mono">Z-WALK / Z-RUN / Z-BRT</span>) cho đến khi bị Pháo binh, Tăng hoặc Su-30MK2 san phẳng.</div>
          <div>• <strong class="text-sky-300">Cắt cầu Cách ly (OSM)</strong>: Bầy xác sống di chuyển bám Quốc lộ — nhấp vào biểu tượng <strong>Cầu</strong> trên bản đồ để <strong>Đánh sập cầu</strong> chặn đứng đà lây lan qua sông!</div>
          <div>• <strong class="text-amber-300">Lây nhiễm A-Life & Quân y SQLite</strong>: Xác sống tràn vào khu dân cư sẽ đẩy nhanh tỷ lệ nhiễm; đơn vị ta bị cắn sẽ ghi nhận hồ sơ phơi nhiễm Z-Virus trong SQLite.</div>
          <div>• <strong class="text-[#A7D15A]">Thắng / Thua</strong>: Tiêu diệt 100% Ổ dịch & Bầy xác sống trước khi tỷ lệ nhiễm toàn chiến trường chạm ngưỡng <strong>75%</strong>.</div>
        </div>

        <div id="zombie-active-actions" class="hidden grid grid-cols-2 gap-2 pt-1">
          <button onclick="deployBioDecontamination()" class="r-chip active h-8">🧪 KHỬ KHUẨN & VẮC-XIN (-100 TỶ)</button>
          <button onclick="exitZombieMode()" class="r-chip danger h-8">✕ THOÁT CHẾ ĐỘ ZOMBIE</button>
        </div>
      </div>
      <div class="px-3.5 py-2.5 bg-[#120A1A] border-t border-purple-500/35 flex justify-end gap-2">
        <button onclick="closeModal('modal-zombie')" class="r-chip">ĐÓNG</button>
        <button onclick="startZombieOutbreak()" class="r-chip bio active">☣ KHỞI ĐỘNG ĐẠI DỊCH ZOMBIE</button>
      </div>
    </div>
  </div>

  <!-- Toast Thông báo -->"""

    html = replace_once(html, "  <!-- Toast Thông báo -->", zombie_modal_html, "zombie_modal_html")

    # Add SIM.zombieMode state
    html = replace_once(
        html,
        "sfxMuted: false,",
        "sfxMuted: false,\n      zombieMode: false,\n      zombieStats: { level: 2, theater: 'central', avgInfectionPct: 0, totalKilled: 0, hivesDestroyed: 0, spawnTimerSec: 0 },",
        "sim_zombie_state",
    )

    # Prevent zombies from launching missiles in runSensorAndCombatEngine (they use melee in runZombieEngine)
    html = replace_once(
        html,
        "if (u.hp <= 0 || u.prepRemSec > 0 || u.ammoPct <= 1 || u.roe === 'HOLD' || u.code === 'SUP') return;",
        "if (u.hp <= 0 || u.isZombie || u.prepRemSec > 0 || u.ammoPct <= 1 || u.roe === 'HOLD' || u.code === 'SUP') return;",
        "zombie_skip_missile_fire",
    )

    # Hook runZombieEngine(dtSec) into simLoop
    html = replace_once(
        html,
        "          runZoneControlEngine();",
        "          runZoneControlEngine();\n          if (SIM.zombieMode) runZombieEngine(dtSec);",
        "simloop_zombie_hook",
    )

    # Hook Zombie Victory/Defeat check into evaluateCampaignObjectives
    html = replace_once(
        html,
        "      const avgControl = Math.round(CONTROL_ZONES.reduce((a, b) => a + b.controlPct, 0) / Math.max(1, CONTROL_ZONES.length));",
        """      if (SIM.zombieMode) {
        const zAlive = UNITS.filter(u => u.isZombie && u.hp > 0).length;
        const coreFriendly = UNITS.filter(u => u.side === 'friendly' && u.code !== 'SUP' && u.hp > 0).length;
        const avgInf = SIM.zombieStats.avgInfectionPct || 0;
        if (coreFriendly === 0 || avgInf >= 75) {
          SIM.campaignEnded = true;
          SIM.campaignResult = 'DEFEAT';
          SIM.defeatReason = avgInf >= 75
            ? `Tỷ lệ lây nhiễm Z-Virus toàn chiến trường đã vượt ngưỡng thảm họa (${avgInf.toFixed(1)}% >= 75%).`
            : 'Toàn bộ lực lượng phòng thủ sinh học đã bị xóa sổ trước đại dịch Zombie.';
          SIM.speed = 0; setSpeed(0); SFX.alert();
          addC2Log(`[☣ THẤT BẠI PHÒNG THỦ SINH HỌC] ${SIM.defeatReason}`);
          openObjectivesModal('DEFEAT');
          return;
        }
        if (zAlive === 0) {
          SIM.campaignEnded = true;
          SIM.campaignResult = 'VICTORY';
          SIM.defeatReason = '';
          SIM.speed = 0; setSpeed(0); SFX.ping();
          addC2Log(`[☣ CHIẾN THẮNG ĐẠI DỊCH] Đã thanh tẩy 100% Ổ dịch & Bầy xác sống! Tỷ lệ nhiễm được khống chế ở mức ${avgInf.toFixed(1)}%.`);
          openObjectivesModal('VICTORY');
          return;
        }
        return;
      }
      const avgControl = Math.round(CONTROL_ZONES.reduce((a, b) => a + b.controlPct, 0) / Math.max(1, CONTROL_ZONES.length));""",
        "zombie_objectives_eval",
    )

    # Inject full Zombie Mode JS Engine right before window.onload
    zombie_js_engine = r"""
    // ==================== HỆ THỐNG CHẾ ĐỘ ZOMBIE / BIOHAZARD OUTBREAK ====================
    const ZOMBIE_SPAWN_PRESETS = {
      central: {
        center: [16.04, 108.20], zoom: 9.5,
        name: 'ĐẠI DỊCH ZOMBIE — PHONG TỎA ĐÀ NẴNG - QUẢNG NAM',
        hives: [
          { lat: 15.880, lng: 108.338, label: 'Ổ dịch Hội An' },
          { lat: 16.074, lng: 108.238, label: 'Ổ dịch Sơn Trà' },
          { lat: 15.892, lng: 108.248, label: 'Ổ dịch Điện Bàn' }
        ],
        hordes: [
          { lat: 16.005, lng: 108.258 }, { lat: 15.862, lng: 108.258 },
          { lat: 15.985, lng: 108.145 }, { lat: 16.142, lng: 108.128 },
          { lat: 15.885, lng: 108.095 }, { lat: 15.573, lng: 108.474 },
          { lat: 16.265, lng: 107.885 }, { lat: 16.058, lng: 108.152 }
        ]
      },
      north: {
        center: [21.02, 106.15], zoom: 8.5,
        name: 'ĐẠI DỊCH ZOMBIE — PHÒNG TUYẾN SÔNG HỒNG - HÀ NỘI',
        hives: [
          { lat: 20.844, lng: 106.688, label: 'Ổ dịch Cảng Hải Phòng' },
          { lat: 21.186, lng: 106.076, label: 'Ổ dịch Bắc Ninh' },
          { lat: 20.937, lng: 106.315, label: 'Ổ dịch Hải Dương' }
        ],
        hordes: [
          { lat: 21.105, lng: 105.825 }, { lat: 21.273, lng: 106.195 },
          { lat: 20.959, lng: 107.044 }, { lat: 20.250, lng: 105.975 },
          { lat: 21.322, lng: 105.402 }, { lat: 20.813, lng: 105.338 },
          { lat: 21.397, lng: 106.266 }, { lat: 21.594, lng: 105.848 }
        ]
      },
      south: {
        center: [10.85, 106.68], zoom: 9.0,
        name: 'ĐẠI DỊCH ZOMBIE — CÁCH LY TP.HCM - ĐÔNG NAM BỘ',
        hives: [
          { lat: 10.957, lng: 106.842, label: 'Ổ dịch Biên Hòa' },
          { lat: 10.973, lng: 106.493, label: 'Ổ dịch Củ Chi' },
          { lat: 10.360, lng: 106.360, label: 'Ổ dịch Mỹ Tho' }
        ],
        hordes: [
          { lat: 10.903, lng: 106.837 }, { lat: 10.946, lng: 107.136 },
          { lat: 10.346, lng: 107.084 }, { lat: 11.310, lng: 106.098 },
          { lat: 10.292, lng: 105.915 }, { lat: 11.535, lng: 106.883 },
          { lat: 10.253, lng: 105.972 }, { lat: 10.036, lng: 105.786 }
        ]
      },
      all: {
        center: [16.04, 107.80], zoom: 6.0,
        name: 'ĐẠI DỊCH ZOMBIE TOÀN QUỐC — BÁO ĐỘNG ĐỎ BIO-4',
        hives: [
          { lat: 20.844, lng: 106.688, label: 'Ổ dịch Miền Bắc (Hải Phòng)' },
          { lat: 15.880, lng: 108.338, label: 'Ổ dịch Miền Trung (Hội An)' },
          { lat: 10.957, lng: 106.842, label: 'Ổ dịch Miền Nam (Biên Hòa)' }
        ],
        hordes: [
          { lat: 21.186, lng: 106.076 }, { lat: 20.937, lng: 106.315 },
          { lat: 16.005, lng: 108.258 }, { lat: 15.892, lng: 108.248 },
          { lat: 16.469, lng: 107.588 }, { lat: 10.973, lng: 106.493 },
          { lat: 10.360, lng: 106.360 }, { lat: 12.245, lng: 109.194 }
        ]
      }
    };

    function openZombieModal() {
      const banner = document.getElementById('zombie-status-banner');
      const actions = document.getElementById('zombie-active-actions');
      if (SIM.zombieMode) {
        const hives = UNITS.filter(u => u.isZombie && u.code === 'Z-HIVE' && u.hp > 0).length;
        const hordes = UNITS.filter(u => u.isZombie && u.code !== 'Z-HIVE' && u.hp > 0).length;
        banner.innerHTML = `
          <div class="flex items-center justify-between">
            <span class="text-[#D8B4FE] font-bold mono">☣ CHẾ ĐỘ ZOMBIE ĐANG HOẠT ĐỘNG (CẤP ${SIM.zombieStats.level})</span>
            <span class="mono text-xs font-bold text-red-400">LÂY NHIỄM: ${SIM.zombieStats.avgInfectionPct.toFixed(1)}% / 75%</span>
          </div>
          <div class="text-[10.5px] text-slate-300 mt-1">
            Ổ dịch còn lại: <strong class="text-purple-300">${hives}</strong> • Bầy xác sống: <strong class="text-red-300">${hordes}</strong> • Đã tiêu diệt: <strong class="text-[#A7D15A]">${SIM.zombieStats.totalKilled}</strong> cụm.
          </div>
        `;
        actions.classList.remove('hidden');
      } else {
        banner.innerHTML = 'Chế độ Zombie đang <strong class="text-slate-400">TẮT</strong>. Kích hoạt để chuyển chiến trường sang kịch bản Đại dịch Sinh học (Xác sống hành quân theo đường bộ OSM, lây nhiễm khu dân cư A-Life và bị chặn khi ta đánh sập cầu).';
        actions.classList.add('hidden');
      }
      document.getElementById('modal-zombie').classList.add('open');
    }

    function createZombieUnit(kind, lat, lng, idx, customName = '') {
      const profiles = {
        'Z-HIVE': { name: customName || `Ổ dịch Mẫu Bio-Hive #${idx}`, callsign: `HIVE-${idx}`, speedKmh: 0, hp: 100, range: 4.5, desc: 'Tổ sinh học liên tục nhân bản xác sống' },
        'Z-WALK': { name: `Bầy Xác sống Bộ hành #${idx}`, callsign: `ZMB-W${idx}`, speedKmh: 11, hp: 80, range: 4.5, desc: 'Bầy xác sống đông đảo di chuyển theo Quốc lộ OSM' },
        'Z-RUN':  { name: `Bầy Biến thể Tốc độ (Runner) #${idx}`, callsign: `ZMB-R${idx}`, speedKmh: 30, hp: 65, range: 4.5, desc: 'Xác sống chạy nhanh áp sát tuyến phòng thủ' },
        'Z-BRT':  { name: `Quái thú Đột biến (Brute) #${idx}`, callsign: `BRUTE-${idx}`, speedKmh: 16, hp: 100, range: 5.5, desc: 'Biến thể khổng lồ giáp dày, cần Pháo 152mm / Tăng / Không kích' }
      };
      const pr = profiles[kind] || profiles['Z-WALK'];
      return {
        id: `u-zmb-${Date.now()}-${idx}-${Math.floor(Math.random() * 999)}`,
        name: pr.name,
        callsign: pr.callsign,
        side: 'hostile',
        isZombie: true,
        domain: 'land',
        code: kind,
        lat, lng, homeLat: lat, homeLng: lng,
        speedKmh: pr.speedKmh,
        altText: kind === 'Z-HIVE' ? '[BIO-HIVE]' : '[BIO]',
        radarKm: 45,
        weaponRangeKm: pr.range,
        roe: 'FREE', emcon: 'PASSIVE',
        hp: pr.hp,
        fireCooldownSec: 0,
        meleeCooldownSec: 0,
        detected: true,
        status: kind === 'Z-HIVE' ? 'Đang phát tán bào tử Z-Virus' : 'Đang tràn theo đường bộ OSM',
        order: pr.desc,
        target: null, attackTargetId: null,
        orderDelaySec: 0, prepTotalSec: 0, prepRemSec: 0, prepStage: '',
        ammoPct: 100, fuelPct: 100, foodPct: 100, medPct: 0, burnRate: 'BIO',
        equipment: ['Tác nhân sinh học Z-Virus cấp 4', 'Cận chiến lây nhiễm trực tiếp']
      };
    }

    function startZombieOutbreak() {
      const theater = document.getElementById('zmb-theater').value;
      const level = parseInt(document.getElementById('zmb-level').value, 10) || 2;
      const preset = ZOMBIE_SPAWN_PRESETS[theater] || ZOMBIE_SPAWN_PRESETS.central;

      clearAllProjectiles();
      SIM.zombieMode = true;
      SIM.campaignEnded = false;
      SIM.campaignResult = null;
      SIM.defeatReason = '';
      SIM.scenarioName = preset.name;
      SIM.enemyNation = 'Đại dịch Sinh học Z-Virus (Biohazard Outbreak)';
      SIM.zombieStats = { level, theater, avgInfectionPct: 8, totalKilled: 0, hivesDestroyed: 0, spawnTimerSec: 0 };

      // Reset losses & A-Life infection
      SIM.losses = {
        civDead: 0, civInjured: 0, civLogs: [],
        milKia: 0, milHeavy: 0, milLight: 0,
        vehLand: 0, vehAir: 0, vehSea: 0, vehLogs: [],
        enemyKia: 0, enemyWia: 0, enemyVeh: 0, enemyLogs: []
      };
      ALIFE_ZONES.forEach(az => { az.infectedPct = 5; az.mobilized = false; });

      // Remove old hostiles and keep friendly forces
      UNITS = UNITS.filter(u => u.side !== 'hostile');
      // Position friendly ground units near the outbreak theater if not central
      if (theater === 'north') {
        const coords = [[21.028, 105.835], [21.105, 105.825], [20.99, 105.92], [21.05, 105.78], [21.397, 106.266], [21.01, 105.86]];
        UNITS.filter(u => u.domain === 'land' || u.domain === 'air').forEach((u, i) => {
          const c = coords[i % coords.length]; u.lat = c[0]; u.lng = c[1]; u.homeLat = c[0]; u.homeLng = c[1]; u.target = null; u.routeWaypoints = null; u.hp = 100;
        });
      } else if (theater === 'south') {
        const coords = [[10.823, 106.629], [10.86, 106.72], [10.78, 106.68], [10.89, 106.62], [10.976, 106.818], [10.81, 106.65]];
        UNITS.filter(u => u.domain === 'land' || u.domain === 'air').forEach((u, i) => {
          const c = coords[i % coords.length]; u.lat = c[0]; u.lng = c[1]; u.homeLat = c[0]; u.homeLng = c[1]; u.target = null; u.routeWaypoints = null; u.hp = 100;
        });
      } else {
        UNITS.forEach(u => { u.hp = 100; u.ammoPct = 100; u.fuelPct = 100; u.target = null; u.routeWaypoints = null; u.attackTargetId = null; });
      }

      // Spawn Bio-Hives
      const hiveCount = Math.min(preset.hives.length, level);
      for (let i = 0; i < hiveCount; i++) {
        const h = preset.hives[i];
        UNITS.push(createZombieUnit('Z-HIVE', h.lat, h.lng, i + 1, h.label));
      }

      // Spawn Zombie Hordes (Walkers, Runners, Brutes)
      const hordeCount = level === 1 ? 3 : (level === 2 ? 5 : 8);
      for (let i = 0; i < hordeCount; i++) {
        const pt = preset.hordes[i % preset.hordes.length];
        const kind = (level === 3 && i % 3 === 0) ? 'Z-BRT' : (i % 2 === 1 ? 'Z-RUN' : 'Z-WALK');
        const zu = createZombieUnit(kind, pt.lat, pt.lng, i + 1);
        UNITS.push(zu);
        assignZombieTargetRoute(zu);
      }

      document.getElementById('strip-scen-name').textContent = SIM.scenarioName;
      document.getElementById('btn-zombie-mode').classList.add('active');
      document.getElementById('loss-cell-bio').classList.remove('hidden');
      const wxOv = document.getElementById('wx-map-overlay');
      if (wxOv) wxOv.classList.add('wx-biohazard');

      closeModal('modal-zombie');
      regenerateCampaignCast('ZOMBIE');
      updateZombieHUD();
      updateLossStripUI();
      renderAllUnitsOnMap();
      flyMapTo(preset.center[0], preset.center[1], preset.zoom);
      SFX.alert();
      addC2Log(`[☣ BÁO ĐỘNG BIO-4] ${preset.name} — Phát hiện ${hiveCount} Ổ dịch Mẫu & ${hordeCount} Bầy xác sống đang hành quân theo Quốc lộ OSM!`);
      showToast(`☣ ĐÃ KÍCH HOẠT CHẾ ĐỘ ZOMBIE (CẤP ${level})!`);
    }

    function exitZombieMode() {
      SIM.zombieMode = false;
      UNITS = UNITS.filter(u => !u.isZombie);
      document.getElementById('btn-zombie-mode').classList.remove('active');
      document.getElementById('loss-cell-bio').classList.add('hidden');
      const wxOv = document.getElementById('wx-map-overlay');
      if (wxOv) wxOv.classList.remove('wx-biohazard');
      closeModal('modal-zombie');
      renderAllUnitsOnMap();
      addC2Log('[SYSTEM] Đã thoát chế độ Đại dịch Zombie — trở lại tác chiến quân sự thông thường.');
      showToast('Đã tắt chế độ Zombie.');
    }

    function deployBioDecontamination() {
      if (!SIM.zombieMode) return;
      if (SIM.budgetB < 100) {
        showToast('Ngân sách không đủ (cần 100 Tỷ cho chiến dịch Khử khuẩn & Vắc-xin)!');
        return;
      }
      SIM.budgetB -= 100;
      document.getElementById('strip-budget').textContent = SIM.budgetB.toLocaleString('vi-VN') + ' TỶ';
      ALIFE_ZONES.forEach(az => { az.infectedPct = Math.max(0, (az.infectedPct || 0) - 18); });
      UNITS.forEach(u => {
        if (u.side !== 'hostile' && u.hp > 0) u.hp = Math.min(100, u.hp + 25);
        if (u.isZombie && u.hp > 0) u.hp = Math.max(10, u.hp - 15);
      });
      SFX.ping();
      updateZombieHUD();
      renderAllUnitsOnMap();
      addC2Log('[🧪 QUÂN Y SINH HỌC] Đã thả thuốc khử khuẩn & tiêm huyết thanh (-100 Tỷ): Giảm 18% tỷ lệ nhiễm A-Life và hồi +25% HP lực lượng ta!');
      showToast('Đã triển khai Khử khuẩn & Huyết thanh toàn mặt trận!');
      openZombieModal();
    }

    function assignZombieTargetRoute(zu) {
      if (!zu || zu.code === 'Z-HIVE' || zu.hp <= 0) return;
      // Pick nearest living friendly ground unit or uninfected A-Life zone
      const candidates = [];
      UNITS.forEach(u => {
        if (u.side !== 'hostile' && u.domain === 'land' && u.hp > 0) {
          candidates.push({ lat: u.lat, lng: u.lng, d: haversineKm(zu.lat, zu.lng, u.lat, u.lng) });
        }
      });
      ALIFE_ZONES.forEach(az => {
        if ((az.infectedPct || 0) < 95) {
          candidates.push({ lat: az.lat, lng: az.lng, d: haversineKm(zu.lat, zu.lng, az.lat, az.lng) * 1.15 });
        }
      });
      if (candidates.length === 0) return;
      candidates.sort((a, b) => a.d - b.d);
      const best = candidates[0];
      assignLandRoute(zu, best.lat, best.lng);
    }

    function updateZombieHUD() {
      if (!SIM.zombieMode) return;
      const hives = UNITS.filter(u => u.isZombie && u.code === 'Z-HIVE' && u.hp > 0).length;
      const hordes = UNITS.filter(u => u.isZombie && u.code !== 'Z-HIVE' && u.hp > 0).length;
      const avgInf = ALIFE_ZONES.length > 0
        ? ALIFE_ZONES.reduce((s, a) => s + (a.infectedPct || 0), 0) / ALIFE_ZONES.length
        : 0;
      SIM.zombieStats.avgInfectionPct = avgInf;
      const elInf = document.getElementById('ls-bio-inf');
      const elSub = document.getElementById('ls-bio-sub');
      if (elInf) elInf.textContent = `${avgInf.toFixed(1)}%`;
      if (elSub) elSub.textContent = `(${hives} Ổ • ${hordes} Bầy)`;
    }

    function runZombieEngine(dtSec) {
      if (!SIM.zombieMode || SIM.campaignEnded) return;
      const zombies = UNITS.filter(u => u.isZombie && u.hp > 0);
      const friendlies = UNITS.filter(u => u.side !== 'hostile' && u.domain === 'land' && u.hp > 0);

      // 1. Bio-Hives periodically spawn new Zombie hordes (max 16 active zombies)
      SIM.zombieStats.spawnTimerSec = (SIM.zombieStats.spawnTimerSec || 0) + dtSec;
      const spawnInterval = SIM.zombieStats.level === 3 ? 1200 : (SIM.zombieStats.level === 2 ? 1800 : 2600);
      if (SIM.zombieStats.spawnTimerSec >= spawnInterval && zombies.length < 16) {
        SIM.zombieStats.spawnTimerSec = 0;
        const hives = zombies.filter(z => z.code === 'Z-HIVE');
        if (hives.length > 0) {
          const hv = hives[Math.floor(Math.random() * hives.length)];
          const kind = Math.random() < 0.25 ? 'Z-BRT' : (Math.random() < 0.55 ? 'Z-RUN' : 'Z-WALK');
          const nz = createZombieUnit(kind, hv.lat + (Math.random() - 0.5) * 0.02, hv.lng + (Math.random() - 0.5) * 0.02, zombies.length + 1);
          UNITS.push(nz);
          assignZombieTargetRoute(nz);
          addC2Log(`[☣ Ổ DỊCH NHÂN BẢN] ${hv.name} vừa phóng thích thêm ${nz.name} tràn ra Quốc lộ!`);
        }
      }

      // 2. Zombie Horde movement & Close-Range Bio-Melee Attacks
      zombies.forEach(z => {
        if (z.meleeCooldownSec > 0) z.meleeCooldownSec = Math.max(0, z.meleeCooldownSec - dtSec);

        // Re-route idle moving hordes along OSM roads
        if (z.code !== 'Z-HIVE' && !z.target && z.status !== 'BỊ CHIA CẮT GIAO THÔNG') {
          assignZombieTargetRoute(z);
        }

        // Melee attack against nearby friendly ground units
        if (z.meleeCooldownSec <= 0) {
          const victim = friendlies.find(f => haversineKm(z.lat, z.lng, f.lat, f.lng) <= z.weaponRangeKm);
          if (victim) {
            z.meleeCooldownSec = 25;
            const dmg = z.code === 'Z-BRT' ? 26 : (z.code === 'Z-RUN' ? 16 : 12);
            victim.hp = Math.max(0, victim.hp - dmg);
            spawnImpactFlash(victim.lat, victim.lng, '#C084FC');

            // Record Biohazard infection casualty in SQLite
            fetch('/api/soldiers/casualty', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                unit_id: victim.id, unit_name: victim.name,
                count: victim.hp <= 0 ? 6 : 2,
                sim_time: formatSimTime(SIM.timeMs),
                coords: `${victim.lat.toFixed(3)}N, ${victim.lng.toFixed(3)}E`,
                agent: `Tấn công cận chiến sinh học từ ${z.callsign} (Z-Virus)`,
                biohazard: true
              })
            }).then(r => r.json()).then(res => {
              SIM.losses.milKia += (res.kia || 0);
              SIM.losses.milHeavy += (res.heavy || 0);
              SIM.losses.milLight += (res.light || 0);
              updateLossStripUI();
            }).catch(() => {});

            if (victim.hp <= 0) {
              // Wiped unit mutates into a new Zombie Runner horde!
              const mutated = createZombieUnit('Z-RUN', victim.lat, victim.lng, zombies.length + 1);
              mutated.name = `Bầy Biến thể (từ ${victim.callsign})`;
              UNITS.push(mutated);
              assignZombieTargetRoute(mutated);
              SFX.alert();
              addC2Log(`[☣ LÂY NHIỄM ĐƠN VỊ] ${victim.callsign} bị ${z.callsign} áp đảo và biến đổi thành bầy Xác sống mới!`);
            } else {
              addC2Log(`[☣ CẬN CHIẾN ZOMBIE] ${z.callsign} cắn phá ${victim.callsign} (-${dmg}% HP • Đã lập hồ sơ phơi nhiễm Quân y SQLite).`);
            }
          }
        }
      });

      // 3. A-Life Civilian Zone Infection Spread & Evacuation
      ALIFE_ZONES.forEach(az => {
        const zNear = zombies.filter(z => haversineKm(z.lat, z.lng, az.lat, az.lng) <= az.radiusKm + 6).length;
        const fNear = friendlies.filter(f => haversineKm(f.lat, f.lng, az.lat, az.lng) <= az.radiusKm + 8).length;
        if (zNear > 0) {
          const delta = Math.max(0.2, (zNear * 1.4 - fNear * 0.7)) * (dtSec / 180);
          az.infectedPct = Math.min(100, (az.infectedPct || 0) + delta);
          if (Math.random() < 0.28) {
            SIM.losses.civInjured += zNear * 2;
            SIM.losses.civDead += zNear;
            flashLossCell('loss-cell-civ');
          }
          // Spawn new Bio-Hive if city hits 45% infection and no hive exists nearby
          const hasHive = zombies.some(z => z.code === 'Z-HIVE' && haversineKm(z.lat, z.lng, az.lat, az.lng) < 15);
          if (az.infectedPct >= 45 && !hasHive && zombies.length < 18) {
            const nh = createZombieUnit('Z-HIVE', az.lat, az.lng, zombies.length + 1, `Ổ dịch ${az.name}`);
            UNITS.push(nh);
            SFX.alert();
            addC2Log(`[☣ BÙNG PHÁT Ổ DỊCH MỚI] Khu dân cư ${az.name} vượt 45% lây nhiễm — Hình thành Ổ dịch Mẫu mới!`);
          }
        } else if (fNear > 0 && (az.infectedPct || 0) > 0) {
          az.infectedPct = Math.max(0, az.infectedPct - 0.5 * (dtSec / 180));
        }
      });

      updateZombieHUD();
    }

"""
    html = replace_once(
        html,
        "    window.onload = async function () {",
        zombie_js_engine + "    window.onload = async function () {",
        "zombie_js_engine",
    )

    # 21. HQ COMMANDER AI + UNIT COMMANDER LEADERSHIP + PROMOTION COUNCIL (MERIT vs NEPOTISM vs BRIBERY)
    command_modals_html = """
  <!-- MODAL: [HQ-AI] TƯ LỆNH SỞ CHỈ HUY & LẬP KẾ HOẠCH TÁC CHIẾN -->
  <div id="modal-hq-cmd" class="modal-backdrop">
    <div class="modal-card w-full max-w-2xl">
      <div class="px-3.5 py-2.5 bg-[#0C0E12] border-b border-[#23272F] flex justify-between items-center">
        <span class="mono font-bold text-[11px] uppercase tracking-wider text-[#A7D15A]">[HQ-AI] TƯ LỆNH SỞ CHỈ HUY & ĐỘNG CƠ TÁC CHIẾN THÔNG MINH</span>
        <button onclick="closeModal('modal-hq-cmd')" class="text-slate-400 hover:text-white font-bold">✕</button>
      </div>
      <div class="p-4 space-y-3 overflow-y-auto max-h-[75vh]">
        <div id="hq-cmd-active-box" class="p-3 bg-[#11151B] border border-[#94B94F]/50 rounded-[3px]"></div>
        <div class="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-[#0C0E12] border border-[#23272F] rounded-[3px]">
          <div class="text-[11px] text-slate-300">
            <strong class="text-[#A7D15A]">Tư duy Tác chiến HQ:</strong> Tư lệnh HQ phân tích địch tình, địa hình SRTM, cầu OSM và hậu cần để tự động phối hợp Pháo – Tăng – Bộ binh – Không quân – Tiếp vận.
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <label class="flex items-center gap-1.5 text-[10px] mono text-slate-300 cursor-pointer">
              <input type="checkbox" id="hq-auto-ai-chk" checked onchange="SIM.hqAutoAI = this.checked" class="accent-[#94B94F]" />
              <span>TỰ ĐỘNG HOẠCH ĐỊNH</span>
            </label>
            <button onclick="executeHQSmartBattlePlan(false)" class="r-chip active">⚡ LẬP PHƯƠNG ÁN HQ NGAY</button>
          </div>
        </div>
        <div class="mono text-[10px] font-bold uppercase text-slate-400">Danh sách Sĩ quan Cấp cao — Bổ nhiệm Tư lệnh HQ</div>
        <div id="hq-cmd-roster" class="grid grid-cols-1 md:grid-cols-2 gap-2"></div>
      </div>
      <div class="px-3.5 py-2.5 bg-[#0C0E12] border-t border-[#23272F] flex justify-end">
        <button onclick="closeModal('modal-hq-cmd')" class="r-chip active">ĐÓNG</button>
      </div>
    </div>
  </div>

  <!-- MODAL: [PROMO] HỘI ĐỒNG THĂNG QUÂN HÀM (THỰC LỰC vs QUEN BIẾT / ĐÚT LÓT) -->
  <div id="modal-promotions" class="modal-backdrop">
    <div class="modal-card w-full max-w-2xl">
      <div class="px-3.5 py-2.5 bg-[#0C0E12] border-b border-[#23272F] flex justify-between items-center">
        <span class="mono font-bold text-[11px] uppercase tracking-wider text-[#FCD34D]">★ [PROMO] HỘI ĐỒNG THĂNG QUÂN HÀM — THẨM ĐỊNH TỜ TRÌNH HQ</span>
        <button onclick="closeModal('modal-promotions')" class="text-slate-400 hover:text-white font-bold">✕</button>
      </div>
      <div class="p-4 space-y-3 overflow-y-auto max-h-[75vh]">
        <div class="p-2.5 bg-[#0C0E12] border border-[#D4A74A]/40 rounded-[3px] flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
          <div>
            HQ đề xuất thăng cấp dựa trên chiến sự & mức độ <strong>Liêm chính</strong> của Tư lệnh HQ (<strong id="promo-hq-int" class="text-[#A7D15A]">90/100</strong>).
            <span class="text-amber-300">Cảnh giác đề xuất do quen biết hoặc đút lót!</span>
          </div>
          <button onclick="requestNewPromotionBatch()" class="r-chip warn shrink-0">+ TRIỆU TẬP HỘI ĐỒNG MỚI</button>
        </div>

        <div id="promo-pending-list" class="space-y-2.5"></div>

        <div class="border-t border-[#23272F] pt-2.5">
          <div class="mono text-[10px] font-bold uppercase text-slate-400 mb-1.5">Lịch sử Quyết định Thăng Quân hàm (Lưu SQLite)</div>
          <div id="promo-history-list" class="space-y-1 max-h-36 overflow-y-auto mono text-[10px]"></div>
        </div>
      </div>
      <div class="px-3.5 py-2.5 bg-[#0C0E12] border-t border-[#23272F] flex justify-end">
        <button onclick="closeModal('modal-promotions')" class="r-chip active">ĐÓNG</button>
      </div>
    </div>
  </div>

  <!-- MODAL: [BIO] CHẾ ĐỘ ĐẠI DỊCH ZOMBIE"""

    html = replace_once(
        html,
        "  <!-- MODAL: [BIO] CHẾ ĐỘ ĐẠI DỊCH ZOMBIE",
        command_modals_html,
        "command_and_promo_modals",
    )

    # Inject Unit Commander leadership card inside renderUnitInspector
    html = replace_once(
        html,
        """          <div class="text-[9.5px] text-slate-400 mt-0.5 truncate">${u.order}</div>
        </div>""",
        """          <div class="text-[9.5px] text-slate-400 mt-0.5 truncate">${u.order}</div>
        </div>
        ${renderUnitCommanderCard(u)}""",
        "inspector_commander_card",
    )

    # Scale combat accuracy by Unit Commander competence
    html = replace_once(
        html,
        "const willHit = Math.random() <= wx.accMult;",
        "const cmdAccBonus = u.commander ? (0.85 + (u.commander.competence / 100) * 0.28) : 1.0;\n        const willHit = Math.random() <= Math.min(0.98, wx.accMult * cmdAccBonus);",
        "commander_combat_acc",
    )

    # Hook HQ Commander AI + Unit Tactical Autonomy into simLoop
    html = replace_once(
        html,
        "          if (SIM.zombieMode) runZombieEngine(dtSec);",
        "          if (SIM.zombieMode) runZombieEngine(dtSec);\n          runHQCommanderAI(dtSec);\n          runUnitTacticalAutonomy(dtSec);",
        "simloop_hq_unit_ai",
    )

    # Add SIM HQ & Promotion state fields
    html = replace_once(
        html,
        "zombieMode: false,",
        "zombieMode: false,\n      hqCommanderId: 'hq-quan',\n      hqAutoAI: true,\n      hqPlanCooldownSec: 0,\n      promoTimerSec: 0,\n      pendingPromotions: [],",
        "sim_hq_promo_state",
    )

    # Inject full HQ Commander AI + Unit Commander Autonomy + Promotion Council JS Engine
    hq_promo_js = r"""
    // ==================== TƯ LỆNH HQ, CHỈ HUY ĐƠN VỊ & HỘI ĐỒNG THĂNG QUÂN HÀM ====================
    const OFF_SURNAMES = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương', 'Lý', 'Trịnh', 'Đào', 'Lương', 'Tạ'];
    const OFF_MIDS = ['Minh', 'Quốc', 'Văn', 'Hữu', 'Đức', 'Thanh', 'Xuân', 'Công', 'Trọng', 'Anh', 'Tuấn', 'Hoàng', 'Tiến', 'Ngọc', 'Khắc', 'Đình', 'Bá', 'Nhật'];
    const OFF_GIVENS = ['Quân', 'Hưng', 'Thành', 'Lợi', 'Kiên', 'Dũng', 'Hải', 'Tùng', 'Nam', 'Đạt', 'Vinh', 'Khoa', 'Thắng', 'Cường', 'Sơn', 'Long', 'Bình', 'Trí', 'Khánh', 'Toàn', 'Phong', 'Huy', 'Tuấn', 'Phúc', 'Nghĩa', 'Lâm'];
    const OFF_PROVINCES = ['Hà Nội', 'Hải Phòng', 'Nghệ An', 'Thanh Hóa', 'Quảng Bình', 'Quảng Trị', 'Huế', 'Đà Nẵng', 'Quảng Nam', 'Quảng Ngãi', 'Bình Định', 'Khánh Hòa', 'Đắk Lắk', 'TP.HCM', 'Đồng Nai', 'Cần Thơ', 'Bắc Giang', 'Thái Nguyên', 'Nam Định', 'Hà Tĩnh'];

    function _rndInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
    function _pickUniqueOfficerName(usedSet) {
      for (let t = 0; t < 50; t++) {
        const s = OFF_SURNAMES[Math.floor(Math.random() * OFF_SURNAMES.length)];
        const m = OFF_MIDS[Math.floor(Math.random() * OFF_MIDS.length)];
        const g = OFF_GIVENS[Math.floor(Math.random() * OFF_GIVENS.length)];
        const full = `${s} ${m} ${g}`;
        if (!usedSet.has(full)) { usedSet.add(full); return { full, last: g }; }
      }
      const fallback = `Nguyễn Văn Minh ${_rndInt(10, 99)}`;
      usedSet.add(fallback);
      return { full: fallback, last: 'Minh' };
    }

    let HQ_COMMANDERS = [];
    let UNIT_CMD_POOL = [];

    function regenerateAllCommanders() {
      const used = new Set();
      const hqArchetypes = [
        {
          id: 'hq-1', rank: 'Đại tá', shortPrefix: 'ĐT',
          iq: [86, 96], cr: [84, 94], lg: [80, 92], itg: [84, 96],
          style: 'Hiệp đồng Gọng kìm & Cơ động Đột biến',
          desc: 'Tư duy hiện đại, biết phối hợp Pháo–Tăng–Không quân bọc sườn, chủ động tiếp vận đón đầu và đề xuất thăng hàm công tâm theo chiến công.'
        },
        {
          id: 'hq-2', rank: 'Đại tá', shortPrefix: 'ĐT',
          iq: [75, 85], cr: [62, 74], lg: [80, 92], itg: [78, 90],
          style: 'Chính quy Bài bản — Phòng ngự Chiều sâu',
          desc: 'Tác phong thận trọng, tổ chức hậu cần và bảo toàn lực lượng tốt, kỷ luật chặt chẽ nhưng ít đột phá chiến thuật.'
        },
        {
          id: 'hq-3', rank: 'Thượng tá', shortPrefix: 'TT',
          iq: [78, 88], cr: [88, 98], lg: [56, 70], itg: [64, 78],
          style: 'Táo bạo Đột kích — Đánh thọc sâu',
          desc: 'Rất sáng tạo trong cơ động bất ngờ & đánh vào sườn địch, nhưng hay quên tuyến hậu cần nếu chiến dịch kéo dài.'
        },
        {
          id: 'hq-4', rank: 'Đại tá', shortPrefix: 'ĐT',
          iq: [40, 54], cr: [30, 44], lg: [42, 58], itg: [22, 42],
          style: 'Quan liêu Bảo thủ — Đánh vỗ mặt',
          desc: 'Năng lực thực chiến yếu, ra lệnh chậm & cứng nhắc, thường xuyên duyệt tờ trình thăng cấp cho người quen hoặc nhận đút lót!'
        }
      ];

      HQ_COMMANDERS = hqArchetypes.map(a => {
        const nm = _pickUniqueOfficerName(used);
        const home = OFF_PROVINCES[Math.floor(Math.random() * OFF_PROVINCES.length)];
        return {
          id: a.id,
          rank: a.rank,
          name: nm.full,
          shortName: `${a.shortPrefix} ${nm.last}`,
          hometown: home,
          birthYear: _rndInt(1972, 1983),
          tacticalIQ: _rndInt(a.iq[0], a.iq[1]),
          creativity: _rndInt(a.cr[0], a.cr[1]),
          logisticsSkill: _rndInt(a.lg[0], a.lg[1]),
          integrity: _rndInt(a.itg[0], a.itg[1]),
          style: a.style,
          desc: `Quê ${home}. ${a.desc}`
        };
      });

      const unitTraits = [
        { trait: 'Linh hoạt • Quyết đoán', cmp: [82, 94], ini: [80, 92], dis: [80, 92], itg: [80, 94], ranks: ['Thiếu tá', 'Đại úy'] },
        { trait: 'Táo bạo • Đánh sườn',    cmp: [78, 90], ini: [86, 96], dis: [70, 84], itg: [72, 88], ranks: ['Đại úy', 'Thượng úy'] },
        { trait: 'Kỷ luật thép',            cmp: [78, 88], ini: [68, 80], dis: [88, 98], itg: [85, 96], ranks: ['Thiếu tá', 'Đại úy'] },
        { trait: 'Bài bản • Ổn định',       cmp: [70, 82], ini: [68, 80], dis: [74, 86], itg: [74, 88], ranks: ['Đại úy', 'Thượng úy'] },
        { trait: 'Sáng tạo Thực địa',       cmp: [76, 88], ini: [82, 94], dis: [70, 82], itg: [76, 90], ranks: ['Thượng úy', 'Đại úy'] },
        { trait: 'Thận trọng • Bảo toàn',   cmp: [66, 78], ini: [60, 74], dis: [76, 88], itg: [76, 88], ranks: ['Đại úy', 'Thượng úy'] },
        { trait: 'Cứng nhắc • Chậm lệnh',   cmp: [42, 54], ini: [36, 48], dis: [50, 64], itg: [32, 48], ranks: ['Đại úy', 'Thiếu tá'] },
        { trait: 'Tinh nhuệ • Chủ động',    cmp: [85, 96], ini: [82, 94], dis: [82, 94], itg: [84, 96], ranks: ['Thiếu tá', 'Đại úy'] }
      ];

      UNIT_CMD_POOL = Array.from({ length: 12 }, (_, idx) => {
        const tmpl = unitTraits[idx % unitTraits.length];
        const nm = _pickUniqueOfficerName(used);
        return {
          rank: tmpl.ranks[Math.floor(Math.random() * tmpl.ranks.length)],
          name: nm.full,
          hometown: OFF_PROVINCES[Math.floor(Math.random() * OFF_PROVINCES.length)],
          birthYear: _rndInt(1982, 1995),
          competence: _rndInt(tmpl.cmp[0], tmpl.cmp[1]),
          initiative: _rndInt(tmpl.ini[0], tmpl.ini[1]),
          discipline: _rndInt(tmpl.dis[0], tmpl.dis[1]),
          integrity: _rndInt(tmpl.itg[0], tmpl.itg[1]),
          trait: tmpl.trait
        };
      });

      SIM.hqCommanderId = HQ_COMMANDERS[0].id;
      // Gán chỉ huy mới hoàn toàn cho từng đơn vị Quân Ta
      let uIdx = 0;
      UNITS.forEach(u => {
        if (u.side === 'hostile') return;
        if (u.id === 'u-hq305') {
          const hq = HQ_COMMANDERS[0];
          u.commander = { rank: hq.rank, name: hq.name, hometown: hq.hometown, competence: hq.tacticalIQ, initiative: hq.creativity, discipline: hq.logisticsSkill, integrity: hq.integrity, trait: hq.style };
        } else {
          u.commander = { ...UNIT_CMD_POOL[uIdx % UNIT_CMD_POOL.length] };
          uIdx++;
        }
      });
    }

    async function regenerateCampaignCast(reasonTag = 'NEW') {
      regenerateAllCommanders();
      SIM.pendingPromotions = [];
      updatePromoBadge();
      SOLDIER_PAGE_CACHE = {};
      SELECTED_SOLDIER_ID = 1;
      SELECTED_SOLDIER_OBJ = null;

      try {
        const res = await fetch('/api/soldiers/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            count: SQLITE_TOTAL_SOLDIERS || 28000,
            reset_promotions: true
          })
        }).then(r => r.json());
        SQLITE_TOTAL_SOLDIERS = res.count || SQLITE_TOTAL_SOLDIERS;
        await populateUnitFilterDropdown();
        await applyPersonnelFilters();
        if (CURRENT_SHEET === 'summary') renderSummarySheet();
        await requestNewPromotionBatch(true);
        const hq = getActiveHQCommander();
        addC2Log(`[NHÂN SỰ MÀN MỚI] Đã khởi tạo mới 100% Tư lệnh HQ (${hq.rank} ${hq.name}), Chỉ huy các đơn vị & ${SQLITE_TOTAL_SOLDIERS.toLocaleString('vi-VN')} hồ sơ chiến sĩ trong SQLite!`);
      } catch (e) {
        console.error('regenerateCampaignCast error:', e);
      }
      renderUnitInspector();
    }

    function getActiveHQCommander() {
      if (HQ_COMMANDERS.length === 0) regenerateAllCommanders();
      return HQ_COMMANDERS.find(c => c.id === SIM.hqCommanderId) || HQ_COMMANDERS[0];
    }

    function initUnitCommanders() {
      if (HQ_COMMANDERS.length === 0 || UNIT_CMD_POOL.length === 0) {
        regenerateAllCommanders();
        return;
      }
      let idx = 0;
      UNITS.forEach(u => {
        if (u.side === 'hostile') return;
        if (!u.commander) {
          if (u.id === 'u-hq305') {
            const hq = getActiveHQCommander();
            u.commander = { rank: hq.rank, name: hq.name, hometown: hq.hometown, competence: hq.tacticalIQ, initiative: hq.creativity, discipline: hq.logisticsSkill, integrity: hq.integrity, trait: hq.style };
          } else {
            u.commander = { ...UNIT_CMD_POOL[idx % UNIT_CMD_POOL.length] };
            idx++;
          }
        }
      });
    }

    function getCommanderOrderModifiers(u) {
      const c = u && u.commander;
      if (!c) return { delayMult: 1.0, prepMult: 1.0, tag: 'Chuẩn CO2' };
      const score = (c.competence * 0.55 + c.initiative * 0.45);
      if (score >= 82) return { delayMult: 0.65, prepMult: 0.70, tag: 'Tinh nhuệ -32% trễ' };
      if (score >= 70) return { delayMult: 0.85, prepMult: 0.88, tag: 'Linh hoạt -14% trễ' };
      if (score < 56)  return { delayMult: 1.55, prepMult: 1.48, tag: 'Chậm trễ +50% trễ' };
      return { delayMult: 1.0, prepMult: 1.0, tag: 'Chuẩn CO2' };
    }

    function renderUnitCommanderCard(u) {
      if (u.side === 'hostile') return '';
      if (!u.commander) initUnitCommanders();
      const c = u.commander;
      if (!c) return '';
      const qColor = c.competence >= 80 ? 'text-[#A7D15A]' : (c.competence < 58 ? 'text-red-400' : 'text-amber-300');
      return `
        <div class="border border-[#23272F] bg-[#0F1318] p-2 rounded-[3px] space-y-1">
          <div class="flex items-center justify-between gap-1">
            <span class="mono text-[9px] font-bold uppercase text-slate-500">CHỈ HUY TRƯỞNG</span>
            <button onclick="rotateUnitCommander('${u.id}')" class="text-[9px] mono text-sky-400 hover:text-sky-200 underline">ĐỔI CHỈ HUY</button>
          </div>
          <div class="flex items-center justify-between gap-1">
            <span class="text-[11px] font-bold text-slate-100 truncate">${c.rank} ${c.name}</span>
            <span class="mono text-[9px] font-bold ${qColor}">${c.competence}/100</span>
          </div>
          <div class="text-[9.5px] text-amber-300/90 mono truncate">${c.trait}${c.hometown ? ' • Quê ' + c.hometown : ''}</div>
          <div class="grid grid-cols-3 gap-1 pt-0.5 mono text-[8.5px] text-slate-400">
            <div class="bg-black/40 px-1 py-0.5 rounded-[2px]">N.LỰC <strong class="${qColor}">${c.competence}</strong></div>
            <div class="bg-black/40 px-1 py-0.5 rounded-[2px]">C.ĐỘNG <strong class="text-sky-300">${c.initiative}</strong></div>
            <div class="bg-black/40 px-1 py-0.5 rounded-[2px]">K.LUẬT <strong class="text-slate-200">${c.discipline}</strong></div>
          </div>
        </div>
      `;
    }

    function rotateUnitCommander(unitId) {
      const u = UNITS.find(x => x.id === unitId);
      if (!u || u.side === 'hostile') return;
      if (u.id === 'u-hq305') { openHQCommanderModal(); return; }
      const curName = u.commander ? u.commander.name : '';
      const curIdx = UNIT_CMD_POOL.findIndex(c => c.name === curName);
      const next = UNIT_CMD_POOL[(curIdx + 1) % UNIT_CMD_POOL.length];
      u.commander = { ...next };
      SFX.ping();
      addC2Log(`[BỔ NHIỆM CHỈ HUY] Điều động ${next.rank} ${next.name} (${next.trait} • Năng lực ${next.competence}) tiếp quản ${u.callsign}.`);
      showToast(`Đã bổ nhiệm ${next.rank} ${next.name} chỉ huy ${u.callsign}!`);
      renderUnitInspector();
    }

    function openHQCommanderModal() {
      const hq = getActiveHQCommander();
      const box = document.getElementById('hq-cmd-active-box');
      const roster = document.getElementById('hq-cmd-roster');
      const chk = document.getElementById('hq-auto-ai-chk');
      if (chk) chk.checked = SIM.hqAutoAI;

      box.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div class="mono text-[9.5px] text-[#A7D15A] font-bold uppercase">TƯ LỆNH HQ ĐƯƠNG NHIỆM</div>
            <div class="text-sm font-bold text-white">${hq.rank} ${hq.name} <span class="text-xs font-normal text-amber-300">• ${hq.style}</span></div>
          </div>
          <div class="grid grid-cols-4 gap-1.5 mono text-[10px]">
            <div class="px-2 py-1 bg-black/50 border border-[#23272F] rounded-[2px] text-center"><div class="text-[8.5px] text-slate-400">TƯ DUY</div><strong class="text-[#A7D15A]">${hq.tacticalIQ}</strong></div>
            <div class="px-2 py-1 bg-black/50 border border-[#23272F] rounded-[2px] text-center"><div class="text-[8.5px] text-slate-400">SÁNG TẠO</div><strong class="text-sky-300">${hq.creativity}</strong></div>
            <div class="px-2 py-1 bg-black/50 border border-[#23272F] rounded-[2px] text-center"><div class="text-[8.5px] text-slate-400">HẬU CẦN</div><strong class="text-amber-300">${hq.logisticsSkill}</strong></div>
            <div class="px-2 py-1 bg-black/50 border border-[#23272F] rounded-[2px] text-center"><div class="text-[8.5px] text-slate-400">LIÊM CHÍNH</div><strong class="${hq.integrity >= 75 ? 'text-[#A7D15A]' : 'text-red-400'}">${hq.integrity}</strong></div>
          </div>
        </div>
        <div class="text-[11px] text-slate-300 mt-2">${hq.desc}</div>
      `;

      roster.innerHTML = HQ_COMMANDERS.map(c => {
        const isAct = c.id === hq.id;
        return `
          <div class="p-2.5 border ${isAct ? 'border-[#94B94F] bg-[#161E14]' : 'border-[#23272F] bg-[#13161C]'} rounded-[3px] flex flex-col justify-between gap-2">
            <div>
              <div class="flex items-center justify-between gap-1">
                <span class="font-bold text-xs text-white">${c.rank} ${c.name}</span>
                ${isAct ? '<span class="mono text-[9px] text-[#A7D15A] font-bold">● ĐƯƠNG NHIỆM</span>' : ''}
              </div>
              <div class="mono text-[9.5px] text-amber-300">${c.style}</div>
              <div class="text-[10.5px] text-slate-400 mt-1">${c.desc}</div>
            </div>
            <div class="flex items-center justify-between gap-1 pt-1 border-t border-[#23272F]">
              <span class="mono text-[9px] text-slate-300">IQ ${c.tacticalIQ} • ST ${c.creativity} • HC ${c.logisticsSkill} • LC <strong class="${c.integrity >= 70 ? 'text-[#A7D15A]' : 'text-red-400'}">${c.integrity}</strong></span>
              ${!isAct ? `<button onclick="appointHQCommander('${c.id}')" class="r-chip active">BỔ NHIỆM</button>` : ''}
            </div>
          </div>
        `;
      }).join('');

      document.getElementById('modal-hq-cmd').classList.add('open');
    }

    function appointHQCommander(cmdId) {
      const c = HQ_COMMANDERS.find(x => x.id === cmdId);
      if (!c) return;
      SIM.hqCommanderId = c.id;
      const hqUnit = UNITS.find(u => u.id === 'u-hq305');
      if (hqUnit) {
        hqUnit.commander = { rank: c.rank, name: c.name, competence: c.tacticalIQ, initiative: c.creativity, discipline: c.logisticsSkill, integrity: c.integrity, trait: c.style };
      }
      SFX.ping();
      addC2Log(`[BỔ NHIỆM TƯ LỆNH HQ] ${c.rank} ${c.name} (${c.style} • IQ ${c.tacticalIQ} • Liêm chính ${c.integrity}) chính thức tiếp quản Sở chỉ huy!`);
      showToast(`Đã bổ nhiệm ${c.rank} ${c.name} làm Tư lệnh HQ!`);
      openHQCommanderModal();
      renderUnitInspector();
    }

    function executeHQSmartBattlePlan(isAuto = true) {
      const hq = getActiveHQCommander();
      const detectedHostiles = UNITS.filter(u => u.side === 'hostile' && u.hp > 0 && (!SIM.layers.fow || u.detected));
      const friendlies = UNITS.filter(u => u.side === 'friendly' && u.hp > 0 && u.id !== 'u-hq305');

      // 1. Hậu cần chủ động đón đầu (nếu Tư lệnh HQ có logisticsSkill >= 70)
      if (hq.logisticsSkill >= 70) {
        const logU = friendlies.find(u => u.code === 'SUP' && !u.supplyMission);
        const needy = friendlies.find(u => u.code !== 'SUP' && (u.ammoPct < 45 || u.fuelPct < 40 || u.hp < 55));
        if (logU && needy) {
          resupplyUnitNow(needy.id);
          addC2Log(`[HQ-AI HẬU CẦN] ${hq.shortName} chủ động điều ${logU.callsign} tiếp liệu & sửa chữa đón đầu cho ${needy.callsign}.`);
        }
      }

      if (detectedHostiles.length === 0) {
        if (!isAuto) showToast('HQ-AI: Chưa phát hiện mục tiêu địch — duy trì đội hình trực chiến & hậu cần.');
        return;
      }

      // Chọn mục tiêu ưu tiên cao nhất (Ổ dịch Zombie hoặc mục tiêu địch gần HQ nhất)
      const hqUnit = UNITS.find(u => u.id === 'u-hq305') || friendlies[0];
      const primaryTgt = [...detectedHostiles].sort((a, b) => {
        const prioA = (a.code === 'Z-HIVE' ? -200 : 0) + (hqUnit ? haversineKm(hqUnit.lat, hqUnit.lng, a.lat, a.lng) : 0);
        const prioB = (b.code === 'Z-HIVE' ? -200 : 0) + (hqUnit ? haversineKm(hqUnit.lat, hqUnit.lng, b.lat, b.lng) : 0);
        return prioA - prioB;
      })[0];

      let ordersIssued = 0;
      const isSmart = hq.tacticalIQ >= 78;
      const isCreative = hq.creativity >= 75;

      friendlies.forEach(u => {
        if (u.code === 'SUP' || u.prepRemSec > 0 || u.orderDelaySec > 0) return;

        // Rút lui bảo toàn nếu HP thấp & Tư lệnh có tư duy tốt
        if (isSmart && u.hp < 32 && u.domain === 'land') {
          assignLandRoute(u, u.homeLat, u.homeLng);
          u.attackTargetId = null;
          u.order = `[HQ ${hq.shortName}] Rút về tuyến sau bảo toàn & sửa chữa`;
          u.status = 'Rút lui chiến thuật (HQ-AI)';
          ordersIssued++;
          return;
        }

        // Phối hợp hiệp đồng theo binh chủng
        if (canUnitEngage(u, primaryTgt)) {
          const dist = haversineKm(u.lat, u.lng, primaryTgt.lat, primaryTgt.lng);
          if (dist <= u.weaponRangeKm) {
            u.attackTargetId = primaryTgt.id;
            u.order = `[HQ ${hq.shortName}] Tập trung hỏa lực chế áp ${primaryTgt.callsign}`;
            ordersIssued++;
          } else if (u.domain === 'land' && u.code !== 'SAM' && primaryTgt.domain === 'land') {
            // Sáng tạo: Đánh bọc sườn theo đường OSM thay vì chạy thẳng vỗ mặt!
            const flankLat = primaryTgt.lat + (isCreative ? (u.code === 'ARM' ? 0.045 : -0.04) : 0);
            const flankLng = primaryTgt.lng + (isCreative ? -0.045 : 0);
            if (!isPointAtSea(flankLat, flankLng)) {
              assignLandRoute(u, flankLat, flankLng);
              u.attackTargetId = primaryTgt.id;
              u.order = isCreative
                ? `[HQ ${hq.shortName}] Đánh bọc sườn OSM vào ${primaryTgt.callsign}`
                : `[HQ ${hq.shortName}] Tiến công chính diện ${primaryTgt.callsign}`;
              ordersIssued++;
            }
          } else if (u.domain === 'air' && !getCurrentWeather().airHazard) {
            u.target = { lat: primaryTgt.lat, lng: primaryTgt.lng };
            u.attackTargetId = primaryTgt.id;
            u.order = `[HQ ${hq.shortName}] Không kích chi viện đánh ${primaryTgt.callsign}`;
            ordersIssued++;
          }
        }
      });

      if (ordersIssued > 0) {
        const planType = (isSmart && isCreative)
          ? 'HIỆP ĐỒNG BỌC SƯỜN & CHẾ ÁP ĐA MIỀN'
          : (isSmart ? 'PHỐI HỢP CHÍNH QUY & BẢO TOÀN LỰC LƯỢNG' : 'ĐÁNH VỖ MẶT CỨNG NHẮC');
        addC2Log(`[HQ-AI • ${hq.rank} ${hq.name}] Đã tự động hoạch định phương án "${planType}" nhắm vào ${primaryTgt.callsign} (${ordersIssued} đơn vị thực thi).`);
        if (!isAuto) {
          SFX.ping();
          showToast(`HQ-AI (${hq.shortName}): Đã ban hành phương án ${planType}!`);
          closeModal('modal-hq-cmd');
        }
        renderAllUnitsOnMap();
      } else if (!isAuto) {
        showToast('HQ-AI: Các đơn vị đã ở trạng thái triển khai tối ưu.');
      }
    }

    function runHQCommanderAI(dtSec) {
      if (SIM.campaignEnded) return;
      // 1. Tự động hoạch định chiến thuật theo năng lực Tư lệnh HQ
      if (SIM.hqAutoAI) {
        SIM.hqPlanCooldownSec = (SIM.hqPlanCooldownSec || 0) + dtSec;
        const hq = getActiveHQCommander();
        const interval = hq.tacticalIQ >= 80 ? 1500 : (hq.tacticalIQ < 55 ? 3600 : 2400);
        if (SIM.hqPlanCooldownSec >= interval) {
          SIM.hqPlanCooldownSec = 0;
          executeHQSmartBattlePlan(true);
        }
      }

      // 2. Định kỳ HQ gửi Tờ trình Đề xuất Thăng Quân hàm dựa trên tình hình chiến sự
      SIM.promoTimerSec = (SIM.promoTimerSec || 0) + dtSec;
      if (SIM.promoTimerSec >= 2700 && (SIM.pendingPromotions || []).length < 3) {
        SIM.promoTimerSec = 0;
        requestNewPromotionBatch(true);
      }
    }

    function runUnitTacticalAutonomy(dtSec) {
      if (SIM.campaignEnded) return;
      UNITS.forEach(u => {
        if (u.side === 'hostile' || u.hp <= 0 || !u.commander) return;
        const c = u.commander;
        if (u._autoCooldownSec > 0) { u._autoCooldownSec = Math.max(0, u._autoCooldownSec - dtSec); return; }

        // Chỉ huy giỏi & chủ động cao tự xử lý tình huống sinh tử trên thực địa!
        if (c.initiative >= 76 && c.competence >= 75) {
          if (u.hp < 34 && u.domain === 'land' && u.code !== 'SUP' && !u._tacticalRetreat) {
            u._tacticalRetreat = true;
            u._autoCooldownSec = 900;
            u.attackTargetId = null;
            assignLandRoute(u, u.homeLat, u.homeLng);
            u.order = `[Chủ động] ${c.rank} ${c.name} rút lui bảo toàn lực lượng`;
            u.status = 'Tự chủ rút lui chiến thuật';
            addC2Log(`[CHỈ HUY CHỦ ĐỘNG] ${c.rank} ${c.name} (${u.callsign}) nhận thấy HP còn ${u.hp}% — tự động rút về tuyến sau theo đường OSM tránh bị xóa sổ!`);
          } else if ((u.ammoPct < 22 || u.fuelPct < 22) && u.emcon !== 'PASSIVE') {
            u.emcon = 'PASSIVE';
            u._autoCooldownSec = 900;
            addC2Log(`[CHỈ HUY CHỦ ĐỘNG] ${c.rank} ${c.name} (${u.callsign}) chủ động chuyển Radar sang PASSIVE để ẩn mình chờ tiếp vận.`);
          }
        }
      });
    }

    // ==================== HỘI ĐỒNG THĂNG QUÂN HÀM (SQLITE PERSISTENT) ====================
    function updatePromoBadge() {
      const cnt = (SIM.pendingPromotions || []).filter(p => p.status === 'PENDING').length;
      const el = document.getElementById('promo-badge-cnt');
      if (el) el.textContent = String(cnt);
    }

    async function requestNewPromotionBatch(isAuto = false) {
      const hq = getActiveHQCommander();
      const activeIds = UNITS.filter(u => u.side === 'friendly' && u.hp > 0).map(u => u.id);
      try {
        const res = await fetch('/api/promotions/nominate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            count: isAuto ? 2 : 3,
            hq_integrity: hq.integrity,
            enemy_kia: SIM.losses.enemyKia || 0,
            active_unit_ids: activeIds
          })
        }).then(r => r.json());
        const incoming = res.proposals || [];
        SIM.pendingPromotions = [...incoming, ...(SIM.pendingPromotions || []).filter(p => p.status === 'PENDING')].slice(0, 6);
        updatePromoBadge();
        if (incoming.length > 0) {
          addC2Log(`[★ TỜ TRÌNH QUÂN HÀM] Tư lệnh HQ (${hq.rank} ${hq.name}) vừa trình danh sách đề xuất thăng quân hàm cho ${incoming.length} quân nhân — Chờ Tổng Tư lệnh phê duyệt!`);
          if (!isAuto) {
            SFX.ping();
            renderPromotionModalContent();
          }
        }
      } catch (e) {
        if (!isAuto) showToast('Lỗi tải đề xuất thăng quân hàm: ' + e.message);
      }
    }

    async function openPromotionModal() {
      if (!SIM.pendingPromotions || SIM.pendingPromotions.length === 0) {
        await requestNewPromotionBatch(true);
      }
      await renderPromotionModalContent();
      document.getElementById('modal-promotions').classList.add('open');
    }

    async function renderPromotionModalContent() {
      const hq = getActiveHQCommander();
      const intEl = document.getElementById('promo-hq-int');
      if (intEl) {
        intEl.textContent = `${hq.integrity}/100`;
        intEl.className = hq.integrity >= 75 ? 'text-[#A7D15A]' : (hq.integrity < 55 ? 'text-red-400' : 'text-amber-300');
      }

      const listEl = document.getElementById('promo-pending-list');
      const pending = (SIM.pendingPromotions || []).filter(p => p.status === 'PENDING');
      if (pending.length === 0) {
        listEl.innerHTML = '<div class="p-4 text-center mono text-[11px] text-slate-500 border border-[#23272F] rounded-[3px]">Chưa có tờ trình đề xuất nào đang chờ duyệt. Bấm "+ TRIỆU TẬP HỘI ĐỒNG MỚI" để HQ lập danh sách.</div>';
      } else {
        listEl.innerHTML = pending.map(p => {
          let intelHtml = '';
          if (p.investigated) {
            const cls = p.trueOrigin === 'MERIT'
              ? 'border-[#94B94F]/60 bg-[#142012] text-[#A7D15A]'
              : (p.trueOrigin === 'NEPOTISM' ? 'border-amber-500/60 bg-amber-950/35 text-amber-200' : 'border-red-500/70 bg-red-950/40 text-red-200');
            intelHtml = `<div class="p-2 border ${cls} rounded-[2px] text-[10.5px] mt-1.5"><strong>[CỤC BẢO VỆ AN NINH]</strong> ${p.intelReport}</div>`;
          }
          return `
            <div class="p-3 bg-[#13161C] border border-[#2A303B] rounded-[3px] space-y-1.5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span class="mono text-[9.5px] text-slate-500">SQLITE #${String(p.stt).padStart(5, '0')}</span>
                  <span class="text-xs font-bold text-white ml-1.5">${p.fullName}</span>
                  <span class="mono text-[10px] text-[#FCD34D] font-bold ml-1.5">${p.oldRank} → ${p.newRank}</span>
                </div>
                <span class="mono text-[9.5px] text-slate-400">${p.unitName}</span>
              </div>
              <div class="text-[11px] text-slate-300"><strong class="text-slate-400">Tờ trình HQ:</strong> "${p.officialReason}"</div>
              <div class="flex flex-wrap gap-3 mono text-[9.5px] text-slate-400">
                <span>ĐIỂM THỰC CHIẾN: <strong class="${p.combatScore >= 75 ? 'text-[#A7D15A]' : 'text-amber-300'}">${p.combatScore}/100</strong></span>
                <span>GIỜ TUYẾN ĐẦU: <strong class="text-white">${p.fieldHours}h</strong></span>
                <span>SĨ KHÍ: <strong class="text-sky-300">${p.morale}%</strong></span>
              </div>
              <div class="text-[10px] text-slate-400 italic">Ghi chú hồ sơ: ${p.clue}</div>
              ${intelHtml}
              <div class="flex flex-wrap justify-end gap-1.5 pt-1.5 border-t border-[#23272F]">
                ${!p.investigated ? `<button onclick="investigatePromotion('${p.id}')" class="r-chip">🔍 THẨM TRA AN NINH (-15 TỶ)</button>` : ''}
                <button onclick="decidePromotion('${p.id}', 'REJECT')" class="r-chip danger">✕ BÁC BỎ</button>
                <button onclick="decidePromotion('${p.id}', 'APPROVE')" class="r-chip active">✓ ĐỒNG THUẬN THĂNG HÀM</button>
              </div>
            </div>
          `;
        }).join('');
      }

      // Load persistent SQLite promotion history
      try {
        const hRes = await fetch('/api/promotions/history?limit=15').then(r => r.json());
        const hist = hRes.history || [];
        const hBox = document.getElementById('promo-history-list');
        if (hist.length === 0) {
          hBox.innerHTML = '<div class="text-slate-600">Chưa có quyết định thăng quân hàm nào trong CSDL SQLite.</div>';
        } else {
          hBox.innerHTML = hist.map(h => {
            const decCol = h.decision === 'APPROVE' ? 'text-[#A7D15A]' : 'text-red-400';
            const origTag = h.true_origin === 'MERIT' ? '[THỰC LỰC]' : (h.true_origin === 'NEPOTISM' ? '[QUEN BIẾT]' : '[ĐÚT LÓT]');
            return `<div class="p-1.5 bg-[#0C0E12] border border-[#1E232C] rounded-[2px] flex justify-between gap-2">
              <span class="truncate"><strong class="${decCol}">${h.decision === 'APPROVE' ? 'DUYỆT' : 'BÁC'}</strong> ${h.full_name} (${h.old_rank}→${h.new_rank}) <span class="text-slate-400">${origTag}</span></span>
              <span class="text-slate-500 shrink-0">${h.sim_time}</span>
            </div>`;
          }).join('');
        }
      } catch (e) {}
    }

    function investigatePromotion(promoId) {
      const p = (SIM.pendingPromotions || []).find(x => x.id === promoId);
      if (!p || p.investigated) return;
      if (SIM.budgetB < 15) {
        showToast('Ngân sách không đủ 15 Tỷ cho công tác Thẩm tra An ninh!');
        return;
      }
      SIM.budgetB -= 15;
      document.getElementById('strip-budget').textContent = SIM.budgetB.toLocaleString('vi-VN') + ' TỶ';
      p.investigated = true;
      SFX.ping();
      renderPromotionModalContent();
    }

    async function decidePromotion(promoId, decision) {
      const p = (SIM.pendingPromotions || []).find(x => x.id === promoId);
      if (!p) return;
      try {
        const res = await fetch('/api/promotions/decide', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            stt: p.stt,
            new_rank: p.newRank,
            true_origin: p.trueOrigin,
            decision,
            sim_time: formatSimTime(SIM.timeMs)
          })
        }).then(r => r.json());

        p.status = decision;
        const hq = getActiveHQCommander();
        const unit = UNITS.find(u => u.id === p.unitId);

        if (decision === 'APPROVE') {
          if (p.trueOrigin === 'MERIT') {
            if (unit && unit.commander) unit.commander.competence = Math.min(100, unit.commander.competence + 4);
            SFX.ping();
            addC2Log(`[★ THĂNG QUÂN HÀM — THỰC LỰC] Đã thăng ${p.fullName} (${p.oldRank} → ${p.newRank}) trong SQLite! Sĩ khí đơn vị +6%, nâng cao hiệu suất chiến đấu.`);
          } else if (p.trueOrigin === 'NEPOTISM') {
            hq.integrity = Math.max(10, hq.integrity - 6);
            if (unit && unit.commander) unit.commander.competence = Math.max(30, unit.commander.competence - 7);
            SFX.alert();
            addC2Log(`[⚠ THĂNG HÀM QUEN BIẾT] Duyệt ${p.fullName} diện nâng đỡ — Sĩ khí ${p.unitName} tụt -8%, năng lực chỉ huy suy giảm!`);
          } else {
            hq.integrity = Math.max(5, hq.integrity - 12);
            if (unit && unit.commander) unit.commander.competence = Math.max(25, unit.commander.competence - 10);
            SFX.alert();
            addC2Log(`[⚠ BÊ BỐI ĐÚT LÓT] Duyệt tờ trình chạy hàm của ${p.fullName} — Sĩ khí tụt -12%, Liêm chính HQ giảm còn ${hq.integrity}/100!`);
          }
        } else {
          if (p.trueOrigin === 'BRIBERY') {
            hq.integrity = Math.min(100, hq.integrity + 5);
            if (p.bribeOfferB > 0) {
              SIM.budgetB += p.bribeOfferB;
              document.getElementById('strip-budget').textContent = SIM.budgetB.toLocaleString('vi-VN') + ' TỶ';
            }
            SFX.ping();
            addC2Log(`[⚖ KỶ LUẬT CHẠY HÀM] Bác bỏ đề xuất đút lót của ${p.fullName}, tịch thu +${p.bribeOfferB} Tỷ sung công quỹ! Sĩ khí toàn đơn vị +6%.`);
          } else if (p.trueOrigin === 'NEPOTISM') {
            hq.integrity = Math.min(100, hq.integrity + 3);
            SFX.ping();
            addC2Log(`[⚖ CÔNG BẰNG QUÂN ĐỘI] Bác bỏ đề xuất quen biết của ${p.fullName} — giữ vững kỷ luật & sĩ khí +4%.`);
          } else {
            addC2Log(`[HỘI ĐỒNG QUÂN HÀM] Đã bác bỏ đề xuất của ${p.fullName} (người có thực lực thật — sĩ khí đơn vị giảm nhẹ -5%).`);
          }
        }

        SOLDIER_PAGE_CACHE = {};
        updatePromoBadge();
        await renderPromotionModalContent();
        renderUnitInspector();
        showToast(res.note || 'Đã lưu quyết định thăng quân hàm vào SQLite!');
      } catch (e) {
        showToast('Lỗi xử lý quyết định thăng hàm: ' + e.message);
      }
    }

"""

    html = replace_once(
        html,
        "    window.onload = async function () {",
        hq_promo_js + "    window.onload = async function () {",
        "hq_promo_js_engine",
    )

    html = replace_once(
        html,
        "      initMapLibreMap();",
        "      initUnitCommanders();\n      initMapLibreMap();\n      requestNewPromotionBatch(true);",
        "onload_init_cmd_promo",
    )

    # 22. HARDENED STRATEGIC BASES / DEPOT + REALISTIC BRIDGE & INFRASTRUCTURE STRIKE AI
    html = replace_between(
        html,
        "    // ==================== CĂN CỨ CHIẾN LƯỢC (SÂN BAY / QUÂN CẢNG) ====================",
        "    // ==================== KIỂM TRA RANH GIỚI ĐẤT / BIỂN VIỆT NAM ====================",
        """    // ==================== CĂN CỨ CHIẾN LƯỢC (SÂN BAY / QUÂN CẢNG / TỔNG KHO KIÊN CỐ) ====================
    const STRATEGIC_BASES = [
      { code: 'AB-DAD',   name: 'Sân bay Quân sự Đà Nẵng',          type: 'air',   lat: 16.043, lng: 108.199, hp: 100 },
      { code: 'NB-TSA',   name: 'Quân cảng Tiên Sa - Sơn Trà',      type: 'sea',   lat: 16.122, lng: 108.221, hp: 100 },
      { code: 'DEPOT-HK', name: 'Tổng kho Hậu cần Hòa Khánh',       type: 'depot', lat: 16.062, lng: 108.148, hp: 100 },
      { code: 'AB-KEP',   name: 'Sân bay Quân sự Kép (Bắc Giang)',  type: 'air',   lat: 21.397, lng: 106.266, hp: 100 },
      { code: 'NB-HPH',   name: 'Quân cảng Hải Phòng (Vùng 1 HQ)',  type: 'sea',   lat: 20.844, lng: 106.795, hp: 100 },
      { code: 'AB-BHA',   name: 'Sân bay Quân sự Biên Hòa',         type: 'air',   lat: 10.976, lng: 106.818, hp: 100 },
      { code: 'NB-CRN',   name: 'Căn cứ Liên hợp Cam Ranh',         type: 'both',  lat: 11.998, lng: 109.219, hp: 100 }
    ];

    function findNearestBase(lat, lng, domain) {
      const want = domain === 'air' ? 'air' : 'sea';
      const list = STRATEGIC_BASES.filter(b => (b.type === want || b.type === 'both') && (b.hp === undefined || b.hp > 0));
      let best = null, bestDist = Infinity;
      list.forEach(b => {
        const d = haversineKm(lat, lng, b.lat, b.lng);
        if (d < bestDist) { bestDist = d; best = b; }
      });
      return best;
    }

""",
        "hardened_strategic_bases",
    )

    # Check if DEPOT-HK is destroyed before dispatching LOG-01
    html = replace_once(
        html,
        "      const fuelItem = WAREHOUSE.find(w => w.code === 'LOG-FUEL');",
        """      const depot = STRATEGIC_BASES.find(b => b.code === 'DEPOT-HK');
      if (depot && depot.hp <= 0) {
        showToast('Tổng kho Hòa Khánh (DEPOT-HK) đang bị TÊ LIỆT! Hãy nhấp vào kho để điều Công binh sửa chữa trước.');
        return;
      }
      const fuelItem = WAREHOUSE.find(w => w.code === 'LOG-FUEL');""",
        "depot_destroyed_check",
    )

    # Hook runEnemyInfrastructureAI(dtSec) into simLoop
    html = replace_once(
        html,
        "          runUnitTacticalAutonomy(dtSec);",
        "          runUnitTacticalAutonomy(dtSec);\n          if (!SIM.zombieMode) runEnemyInfrastructureAI(dtSec);",
        "simloop_enemy_infra_ai",
    )

    infra_strike_js = r"""
    // ==================== HẠ TẦNG CHIẾN LƯỢC KIÊN CỐ & AI ĐỊCH ĐÁNH PHÁ CẦU / SÂN BAY / KHO ====================
    function openBaseContextMenu(x, y, base) {
      const menu = document.getElementById('ctx-menu');
      const title = document.getElementById('ctx-title');
      const box = document.getElementById('ctx-items-box');
      const hp = typeof base.hp === 'number' ? base.hp : 100;
      const stLabel = hp <= 0 ? 'TÊ LIỆT HOÀN TOÀN' : (hp < 65 ? 'HƯ HẠI KẾT CẤU' : 'HOẠT ĐỘNG BÌNH THƯỜNG');
      const stCol = hp <= 0 ? 'text-red-400' : (hp < 65 ? 'text-amber-300' : 'text-[#A7D15A]');
      const typeDesc = base.type === 'air' ? 'Đường băng & Hầm bê tông HAS kiên cố'
        : (base.type === 'depot' ? 'Tổng kho ngụy trang hầm núi phân tán' : 'Bến cầu cảng & Ụ tàu kiên cố');

      title.textContent = `CÔNG TRÌNH: ${base.code} — ${base.name}`;
      box.innerHTML = `
        <div class="px-2.5 py-1.5 text-[9.5px] mono text-slate-300 border-b border-[#23272F] space-y-0.5">
          <div>Trạng thái: <strong class="${stCol}">${stLabel} (${hp}% HP)</strong></div>
          <div class="text-slate-400">${typeDesc}</div>
        </div>
        ${hp < 100 ? `
          <button class="ctx-item text-[#A7D15A] font-bold" onclick="repairStrategicBase('${base.code}')">
            <span>🔧 Công binh khôi phục khẩn cấp (+45% HP)</span><span>-80 TỶ</span>
          </button>
        ` : ''}
        <button class="ctx-item" onclick="hideContextMenu()"><span>Đóng</span><span>ESC</span></button>
      `;
      menu.style.left = Math.min(window.innerWidth - 295, x) + 'px';
      menu.style.top = Math.min(window.innerHeight - 165, y) + 'px';
      menu.style.display = 'block';
    }

    function repairStrategicBase(code) {
      hideContextMenu();
      const b = STRATEGIC_BASES.find(x => x.code === code);
      if (!b) return;
      if (SIM.budgetB < 80) {
        showToast('Ngân sách không đủ 80 Tỷ để điều Công binh sửa chữa công trình chiến lược!');
        return;
      }
      SIM.budgetB -= 80;
      document.getElementById('strip-budget').textContent = SIM.budgetB.toLocaleString('vi-VN') + ' TỶ';
      b.hp = Math.min(100, (b.hp || 0) + 45);
      renderStrategicBases();
      SFX.ping();
      addC2Log(`[CÔNG BINH KHÔI PHỤC] Đã vá đường băng / gia cố ${b.name} (${b.code}) lên ${b.hp}% HP (-80 Tỷ).`);
      showToast(`Đã khôi phục ${b.code} lên ${b.hp}% HP!`);
    }

    async function resolveInfrastructureImpact(p, tgt) {
      const r = Math.random();
      if (tgt.kind === 'BASE') {
        const base = STRATEGIC_BASES.find(b => b.code === tgt.id);
        if (!base) return;
        spawnImpactFlash(base.lat, base.lng, '#F59E0B');

        // Tỷ lệ phá hủy thực tế cực thấp do công sự kiên cố, đường băng dài & hầm ngầm phân tán
        let dmg = 0;
        let hitDesc = '';
        if (r < 0.22) {
          dmg = 0;
          hitDesc = 'Bị hầm bê tông kiên cố & công sự ngụy trang vô hiệu hóa (0% hư hại)';
        } else if (r < 0.92) {
          dmg = 6 + Math.floor(Math.random() * 9); // 6-14% HP
          hitDesc = `Gây hư hại nhẹ kết cấu bề mặt (-${dmg}% HP)`;
        } else {
          // Chỉ ~8% xác suất trúng điểm yếu chí mạng (kho xăng / trạm điều hành / hầm đạn)
          dmg = 20 + Math.floor(Math.random() * 9); // 20-28% HP
          hitDesc = `TRÚNG ĐIỂM YẾU CHÍ MẠNG (-${dmg}% HP)`;
          if (base.type === 'depot') {
            WAREHOUSE.forEach(w => { w.stock = Math.max(0, Math.floor(w.stock * 0.85)); });
            hitDesc += ' — Cháy nổ thứ cấp mất 15% tồn kho!';
          }
        }

        const prevHp = base.hp;
        base.hp = Math.max(0, base.hp - dmg);
        renderStrategicBases();

        if (base.hp <= 0 && prevHp > 0) {
          if (base.type === 'depot') {
            WAREHOUSE.forEach(w => { w.stock = Math.max(0, Math.floor(w.stock * 0.70)); });
          }
          SFX.alert();
          addC2Log(`[⚠ PHÁ HỦY CĂN CỨ] ${p.label} của ${p.attackerCallsign} đã đánh TÊ LIỆT hoàn toàn ${base.name} (${base.code})! Cần Công binh khôi phục.`);
          showToast(`CẢNH BÁO: ${base.name} đã bị đánh TÊ LIỆT!`);
        } else {
          addC2Log(`[TẬP KÍCH HẠ TẦNG] ${p.label} từ ${p.attackerCallsign} rơi vào ${base.code}: ${hitDesc} (Còn ${base.hp}% HP).`);
        }
        return;
      }

      if (tgt.kind === 'BRIDGE') {
        spawnImpactFlash(tgt.lat, tgt.lng, '#EF4444');
        // Tỷ lệ thực tế phá cầu bê tông cốt thép: 1 quả tên lửa rất khó đánh sập ngay!
        let dmg = 0;
        let hitDesc = '';
        if (r < 0.35) {
          dmg = 8 + Math.floor(Math.random() * 8); // 8-15% (sứt mặt cầu)
          hitDesc = `Trượt nhịp chính, chỉ sứt mặt cầu (-${dmg}% HP)`;
        } else if (r < 0.85) {
          dmg = 22 + Math.floor(Math.random() * 13); // 22-34% (hư hại dầm)
          hitDesc = `Trúng dầm cầu gây hư hại nặng (-${dmg}% HP)`;
        } else {
          dmg = 52 + Math.floor(Math.random() * 17); // 52-68% (trúng trụ chính!)
          hitDesc = `TRÚNG TRỤ CẦU CHÍNH (-${dmg}% HP)`;
        }

        try {
          const res = await fetch('/api/bridges/damage', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ bridge_id: tgt.id, damage: dmg })
          }).then(x => x.json());
          if (res.bridge) {
            await refreshRoadsAndBridges();
            if (res.bridge.status === 'DESTROYED') {
              SFX.alert();
              addC2Log(`[💥 CẦU BỊ ĐỊCH ĐÁNH SẬP] ${p.label} từ ${p.attackerCallsign} đã đánh sập hoàn toàn ${res.bridge.name}! Tuyến đường bộ OSM bị cắt đứt!`);
              showToast(`CẢNH BÁO: Địch đã đánh sập ${res.bridge.name}!`);
              rerouteMovingLandUnits();
            } else {
              addC2Log(`[TẬP KÍCH CẦU OSM] ${p.label} từ ${p.attackerCallsign} đánh vào ${res.bridge.name}: ${hitDesc} (Còn ${res.bridge.hp}% HP).`);
            }
          }
        } catch (e) {}
      }
    }

    function runEnemyInfrastructureAI(dtSec) {
      if (SIM.campaignEnded) return;
      SIM._enemyInfraTimerSec = (SIM._enemyInfraTimerSec || 0) + dtSec;
      // NPC đánh giá kế hoạch tập kích hạ tầng định kỳ mỗi ~22 phút mô phỏng (tránh spam tên lửa vô lý)
      if (SIM._enemyInfraTimerSec < 1320) return;
      SIM._enemyInfraTimerSec = 0;

      const strikeUnits = UNITS.filter(u =>
        u.side === 'hostile' && u.hp > 0 && u.ammoPct >= 10 &&
        (u.domain === 'air' || u.domain === 'sea' || u.domain === 'sub')
      );
      if (strikeUnits.length === 0) return;

      const wx = getCurrentWeather();
      const friendlyMovingLand = UNITS.filter(u => u.side !== 'hostile' && u.domain === 'land' && u.hp > 0 && u.target);

      // Quyết định kế hoạch NPC:
      // 1) Nếu ta đang cơ động Lục quân/Tiếp vận mạnh -> Ưu tiên kế hoạch CẮT CẦU CÔ LẬP (INTERDICTION)
      // 2) Nếu địch đã chịu tổn thất (enemyKia >= 15) -> Kế hoạch CHẾ ÁP SÂN BAY / QUÂN CẢNG / TỔNG KHO
      const wantBridgeInterdiction = friendlyMovingLand.length > 0 && Math.random() < 0.55;
      const wantBaseStrike = (SIM.losses.enemyKia >= 10 || Math.random() < 0.35);

      for (const atk of strikeUnits) {
        if (atk.domain === 'air' && wx.airHazard) continue;
        const strikeRangeKm = Math.max(atk.weaponRangeKm, 180);

        if (wantBridgeInterdiction && currentBridges.length > 0) {
          const candBridge = currentBridges
            .filter(b => b.status !== 'DESTROYED' && haversineKm(atk.lat, atk.lng, b.lat, b.lng) <= strikeRangeKm)
            .sort((a, b) => haversineKm(atk.lat, atk.lng, a.lat, a.lng) - haversineKm(atk.lat, atk.lng, b.lat, b.lng))[0];
          if (candBridge) {
            atk.ammoPct = Math.max(0, +(atk.ammoPct - 8).toFixed(1));
            const label = atk.domain === 'sub' ? 'KALIBR' : (atk.domain === 'air' ? 'KH-31A' : 'ASM');
            const hitProb = 0.72 * wx.accMult;
            addC2Log(`[KẾ HOẠCH ĐỊCH — CẮT CẦU OSM] ${atk.callsign} phóng ${label} nhắm vào ${candBridge.name} nhằm cô lập tuyến cơ động Quân Ta!`);
            launchProjectile(atk, { id: candBridge.id, callsign: candBridge.id, lat: candBridge.lat, lng: candBridge.lng }, {
              label,
              willHit: Math.random() <= hitProb,
              weatherName: wx.name,
              infraTarget: { kind: 'BRIDGE', id: candBridge.id, name: candBridge.name, callsign: candBridge.name, lat: candBridge.lat, lng: candBridge.lng }
            });
            return;
          }
        }

        if (wantBaseStrike) {
          const candBase = STRATEGIC_BASES
            .filter(b => (b.hp === undefined || b.hp > 0) && haversineKm(atk.lat, atk.lng, b.lat, b.lng) <= strikeRangeKm)
            .sort((a, b) => haversineKm(atk.lat, atk.lng, a.lat, a.lng) - haversineKm(atk.lat, atk.lng, b.lat, b.lng))[0];
          if (candBase) {
            atk.ammoPct = Math.max(0, +(atk.ammoPct - 10).toFixed(1));
            const label = atk.domain === 'sub' ? 'KALIBR' : (atk.domain === 'air' ? 'KH-31A' : 'ASM');
            const hitProb = 0.68 * wx.accMult;
            addC2Log(`[KẾ HOẠCH ĐỊCH — TẬP KÍCH HẠ TẦNG] ${atk.callsign} phóng ${label} đánh vào ${candBase.name} (${candBase.code})!`);
            launchProjectile(atk, { id: candBase.code, callsign: candBase.code, lat: candBase.lat, lng: candBase.lng }, {
              label,
              willHit: Math.random() <= hitProb,
              weatherName: wx.name,
              infraTarget: { kind: 'BASE', id: candBase.code, name: candBase.name, callsign: candBase.code, lat: candBase.lat, lng: candBase.lng }
            });
            return;
          }
        }
      }
    }

"""
    html = replace_once(
        html,
        "    window.onload = async function () {",
        infra_strike_js + "    window.onload = async function () {",
        "infra_strike_js_engine",
    )

    # 23. 3D ALTITUDE/DEPTH LAYERS + ASW COMBAT + EW JAMMING + FIELD REPAIR & SQLITE REINFORCEMENT DRAFT
    html = replace_once(
        html,
        "${renderUnitCommanderCard(u)}",
        "${renderUnitCommanderCard(u)}\n        ${renderUnitSpecialtyPanel(u)}",
        "inspector_specialty_panel",
    )

    # Upgrade canUnitEngage with real 3D Sub-surface & ASW weapon constraints
    html = replace_once(
        html,
        """    function canUnitEngage(attacker, target) {
      if (attacker.code === 'SUP') return false;
      if (attacker.code === 'SAM') return target.domain === 'air';
      if (attacker.domain === 'sub') return target.domain === 'sea' || target.domain === 'sub';
      if (attacker.domain === 'sea') return target.domain !== 'land' || attacker.weaponRangeKm >= 80;
      if (attacker.domain === 'air') return true;
      return target.domain === 'land';
    }""",
        """    function canUnitEngage(attacker, target) {
      if (attacker.code === 'SUP') return false;
      if (attacker.code === 'SAM') return target.domain === 'air';
      if (attacker.domain === 'sub') {
        if (target.domain === 'land') return attacker.depthLayer !== 'DEEP'; // Lặn sâu -180m không phóng được KALIBR vào bờ
        return target.domain === 'sea' || target.domain === 'sub';
      }
      if (attacker.domain === 'sea') {
        if (target.domain === 'sub' && target.depthLayer === 'DEEP') {
          // Tàu nổi không thể dùng tên lửa chống hạm bắn tàu ngầm lặn sâu -> chỉ bắn Ngư lôi ASW trong tầm <= 28km
          return haversineKm(attacker.lat, attacker.lng, target.lat, target.lng) <= 28;
        }
        return target.domain !== 'land' || attacker.weaponRangeKm >= 80;
      }
      if (attacker.domain === 'air') {
        if (target.domain === 'sub' && target.depthLayer === 'DEEP') return false; // Máy bay tiêm kích không đánh tàu ngầm lặn sâu -180m
        return true;
      }
      return target.domain === 'land';
    }""",
        "asw_can_engage",
    )

    # Upgrade Radar LOS & Detection for 3D Altitude (NOE 150m vs HIGH 9000m) + Deep Sub Stealth + EW Jamming
    html = replace_once(
        html,
        """          const effRad = (f.emcon === 'PASSIVE' ? f.radarKm * 0.45 : f.radarKm) * wx.radarMult;
          if (haversineKm(f.lat, f.lng, h.lat, h.lng) <= effRad) {
            losPairs.push({
              id: `${f.id}|${h.id}`,
              f, h,
              lat1: f.lat, lng1: f.lng, h1: f.domain === 'air' ? 5000 : 30,
              lat2: h.lat, lng2: h.lng, h2: h.domain === 'air' ? 1200 : 15
            });
            break;
          }""",
        """          // Tàu ngầm lặn sâu (-180m) chỉ bị phát hiện bởi Sonar tàu nổi/tàu ngầm trong cự ly <= 28km
          if (h.domain === 'sub' && h.depthLayer === 'DEEP') {
            if ((f.domain === 'sea' || f.domain === 'sub') && haversineKm(f.lat, f.lng, h.lat, h.lng) <= 28) {
              h.detected = true;
              SFX.ping();
              addC2Log(`[SONAR CHỐNG NGẦM] ${f.callsign} phát hiện tàu ngầm địch ${h.callsign} ở độ sâu -180m!`);
              break;
            }
            continue;
          }
          const jamPenalty = isUnitJammed(f) ? 0.55 : 1.0;
          const altSigMult = (h.domain === 'air' && h.altLayer === 'NOE') ? 0.58 : ((h.domain === 'air' && h.altLayer === 'HIGH') ? 1.2 : 1.0);
          const effRad = (f.emcon === 'PASSIVE' ? f.radarKm * 0.45 : f.radarKm) * wx.radarMult * jamPenalty * altSigMult;
          if (haversineKm(f.lat, f.lng, h.lat, h.lng) <= effRad) {
            losPairs.push({
              id: `${f.id}|${h.id}`,
              f, h,
              lat1: f.lat, lng1: f.lng, h1: getUnitAltitudeM(f),
              lat2: h.lat, lng2: h.lng, h2: getUnitAltitudeM(h)
            });
            break;
          }""",
        "radar_3d_altitude_ew",
    )

    # Apply EW Jamming accuracy penalty in combat
    html = replace_once(
        html,
        "const willHit = Math.random() <= Math.min(0.98, wx.accMult * cmdAccBonus);",
        "const ewAccMult = (isUnitJammed(u) || isUnitJammed(tgt)) ? 0.62 : 1.0;\n        const willHit = Math.random() <= Math.min(0.98, wx.accMult * cmdAccBonus * ewAccMult);",
        "combat_ew_jamming_acc",
    )

    specialty_js = r"""
    // ==================== PHÂN LỚP ĐỘ CAO 3D, CHỐNG NGẦM ASW, EW JAMMING, SỬA TẠI CHỖ & BỔ SUNG TÂN BINH ====================
    function getUnitAltitudeM(u) {
      if (u.domain === 'air') {
        if (u.altLayer === 'NOE') return 150;
        if (u.altLayer === 'MED') return 3500;
        return 9000;
      }
      if (u.domain === 'sub') return 5;
      return u.code === 'SAM' ? 35 : 20;
    }

    function isUnitJammed(u) {
      if (!u) return false;
      return UNITS.some(j =>
        j.hp > 0 && j.ewJamming && j.side !== u.side &&
        haversineKm(j.lat, j.lng, u.lat, u.lng) <= 65
      );
    }

    function setAirAltitudeLayer(unitId, layer) {
      const u = UNITS.find(x => x.id === unitId && x.domain === 'air');
      if (!u) return;
      u.altLayer = layer;
      u.altText = layer === 'NOE' ? '[150M NOE]' : (layer === 'MED' ? '[3500M]' : '[9000M]');
      SFX.ping();
      const desc = layer === 'NOE' ? 'Bay bám địa hình 150m (ẩn sau núi SRTM, giảm 42% tín hiệu Radar)'
        : (layer === 'MED' ? 'Độ cao trung bình 3.500m (cân bằng)' : 'Độ cao 9.000m (tiết kiệm dầu, tầm Radar tối đa)');
      addC2Log(`[ĐỘ CAO 3D] ${u.callsign} chuyển tầng bay sang ${layer} — ${desc}.`);
      renderAllUnitsOnMap();
    }

    function setSubDepthLayer(unitId, layer) {
      const u = UNITS.find(x => x.id === unitId && x.domain === 'sub');
      if (!u) return;
      u.depthLayer = layer;
      u.altText = layer === 'DEEP' ? '[-180M DEEP]' : '[-18M PERI]';
      SFX.ping();
      const desc = layer === 'DEEP'
        ? 'Lặn sâu -180m (Tàng hình Radar, miễn nhiễm tên lửa chống hạm, chỉ dùng ngư lôi TEST-71)'
        : 'Độ sâu kính tiềm vọng -18m (Sẵn sàng phóng tên lửa hành trình KALIBR)';
      addC2Log(`[ĐỘ SÂU TÀU NGẦM] ${u.callsign} chuyển sang ${desc}.`);
      renderAllUnitsOnMap();
    }

    function toggleEWJamming(unitId) {
      const u = UNITS.find(x => x.id === unitId && x.hp > 0);
      if (!u) return;
      u.ewJamming = !u.ewJamming;
      if (u.ewJamming) u.emcon = 'ACTIVE';
      SFX.ping();
      addC2Log(`[⚡ TÁC CHIẾN ĐIỆN TỬ EW] ${u.callsign} đã ${u.ewJamming ? 'BẬT gây nhiễu Radar & tên lửa địch (bán kính 65 km, giảm -38% độ chính xác địch)' : 'TẮT chế độ gây nhiễu điện tử'}.`);
      showToast(`${u.callsign}: EW Jamming ${u.ewJamming ? 'BẬT (65 km)' : 'TẮT'}`);
      renderAllUnitsOnMap();
    }

    function fieldRepairUnitNow(unitId) {
      const u = UNITS.find(x => x.id === unitId && x.hp > 0);
      if (!u) return;
      if (u.hp >= 100) { showToast(`${u.callsign} đã đạt 100% HP!`); return; }
      if (SIM.budgetB < 30) { showToast('Ngân sách không đủ 30 Tỷ để sửa chữa kỹ thuật tại trận địa!'); return; }
      SIM.budgetB -= 30;
      document.getElementById('strip-budget').textContent = SIM.budgetB.toLocaleString('vi-VN') + ' TỶ';
      const oldHp = u.hp;
      u.hp = Math.min(100, u.hp + 30);
      SFX.ping();
      addC2Log(`[🔧 SỬA CHỮA TẠI CHỖ] Tổ kỹ thuật sửa chữa trực tiếp ${u.callsign} tại trận địa (+${u.hp - oldHp}% HP → ${u.hp}%, -30 Tỷ).`);
      showToast(`${u.callsign}: Đã sửa chữa tại chỗ lên ${u.hp}% HP!`);
      renderAllUnitsOnMap();
    }

    async function reinforceUnitNow(unitId) {
      const u = UNITS.find(x => x.id === unitId && x.hp > 0);
      if (!u) return;
      if (SIM.budgetB < 40) { showToast('Ngân sách không đủ 40 Tỷ cho đợt bổ sung tân binh tuyến sau!'); return; }
      const az = ALIFE_ZONES.find(a => a.pop > 2000) || ALIFE_ZONES[0];
      const srcRegion = az ? az.name.split('-')[0].trim() : 'Dự bị động viên';
      if (az) az.pop = Math.max(500, az.pop - 25);

      const roleMap = { INF: 'Bộ binh', HQ: 'Bộ binh', ARM: 'Kíp xe tăng/TG', ART: 'Pháo - Phòng không', SAM: 'Pháo - Phòng không', SUP: 'Quân y & Hậu cần' };
      const role = u.domain === 'air' ? 'Phi công' : ((u.domain === 'sea' || u.domain === 'sub') ? 'Thủy thủ' : (roleMap[u.code] || 'Bộ binh'));

      try {
        const res = await fetch('/api/soldiers/reinforce', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            unit_id: u.id,
            unit_name: u.name,
            role,
            vehicle: (u.equipment && u.equipment[0]) ? u.equipment[0] : 'Khí tài biên chế bổ sung',
            count: 25,
            source_region: srcRegion
          })
        }).then(r => r.json());

        SIM.budgetB -= 40;
        document.getElementById('strip-budget').textContent = SIM.budgetB.toLocaleString('vi-VN') + ' TỶ';
        u.hp = Math.min(100, u.hp + 20);
        SQLITE_TOTAL_SOLDIERS = res.total_soldiers || (SQLITE_TOTAL_SOLDIERS + 25);
        SOLDIER_PAGE_CACHE = {};
        SFX.ping();
        addC2Log(`[🪖 TĂNG VIỆN QUÂN SỐ SQLITE] Đã bổ sung +25 tân binh từ ${srcRegion} vào ${u.callsign} (+20% HP → ${u.hp}% • Tổng quân số SQLite: ${SQLITE_TOTAL_SOLDIERS.toLocaleString('vi-VN')}).`);
        showToast(`Đã tăng viện +25 tân binh vào ${u.callsign} (Lưu SQLite)!`);
        renderAllUnitsOnMap();
      } catch (e) {
        showToast('Lỗi bổ sung quân số SQLite: ' + e.message);
      }
    }

    function renderUnitSpecialtyPanel(u) {
      if (!u || u.side === 'hostile') return '';
      const canEW = ['HQ', 'SAM', 'FFG'].includes(u.code) || u.domain === 'air';
      const canFieldRepair = ['SAM', 'HQ', 'ART'].includes(u.code) && u.hp < 100;
      const curAlt = u.altLayer || 'HIGH';
      const curDepth = u.depthLayer || 'DEEP';

      let html = '<div class="border border-[#23272F] bg-[#0D1015] p-2 rounded-[3px] space-y-1.5">';
      html += '<div class="mono text-[9px] font-bold uppercase text-slate-500">CHUYÊN SÂU 3D • EW • TĂNG VIỆN</div>';

      if (u.domain === 'air') {
        html += `<div class="grid grid-cols-3 gap-1">
          <button onclick="setAirAltitudeLayer('${u.id}','HIGH')" class="r-chip px-1 ${curAlt === 'HIGH' ? 'active' : ''}">9000M</button>
          <button onclick="setAirAltitudeLayer('${u.id}','MED')" class="r-chip px-1 ${curAlt === 'MED' ? 'active' : ''}">3500M</button>
          <button onclick="setAirAltitudeLayer('${u.id}','NOE')" class="r-chip px-1 ${curAlt === 'NOE' ? 'warn' : ''}" title="Bay bám địa hình ẩn sau núi SRTM">150M NOE</button>
        </div>`;
      }
      if (u.domain === 'sub') {
        html += `<div class="grid grid-cols-2 gap-1">
          <button onclick="setSubDepthLayer('${u.id}','PERISCOPE')" class="r-chip px-1 ${curDepth === 'PERISCOPE' ? 'warn' : ''}">-18M TIỀM VỌNG</button>
          <button onclick="setSubDepthLayer('${u.id}','DEEP')" class="r-chip px-1 ${curDepth === 'DEEP' ? 'active' : ''}">-180M LẶN SÂU</button>
        </div>`;
      }
      if (canEW) {
        html += `<button onclick="toggleEWJamming('${u.id}')" class="r-chip w-full ${u.ewJamming ? 'bio active' : ''}">⚡ EW GÂY NHIỄU (65KM): ${u.ewJamming ? 'ĐANG BẬT' : 'TẮT'}</button>`;
      }
      if (canFieldRepair) {
        html += `<button onclick="fieldRepairUnitNow('${u.id}')" class="r-chip active w-full">🔧 SỬA CHỮA TẠI TRẬN ĐỊA (-30 TỶ)</button>`;
      }
      html += `<button onclick="reinforceUnitNow('${u.id}')" class="r-chip w-full">🪖 BỔ SUNG +25 TÂN BINH (SQLITE • -40 TỶ)</button>`;
      html += '</div>';
      return html;
    }

"""
    html = replace_once(
        html,
        "    window.onload = async function () {",
        specialty_js + "    window.onload = async function () {",
        "specialty_3d_ew_reinforce_js",
    )

    OUT_HTML.parent.mkdir(parents=True, exist_ok=True)
    OUT_HTML.write_text(html, encoding="utf-8")
    print(f"[OK] Built {OUT_HTML} ({OUT_HTML.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
