// STRATCOM C2 Studio — 02-map.js
// Classic script (not a module): all files share one global scope and load in numeric order.
// Top-level code must only *declare* things; cross-file calls happen later (events / window.onload).

// ==================== BẢN ĐỒ OFFLINE MAPLIBRE GL + PMTILES + SRTM DEM + OSM ====================
let map = null;
let mapLoaded = false;
const unitMarkers = {};
const bridgeMarkers = {};
const baseMarkers = [];
const radarViewshedCache = {}; // unitId -> { lat, lng, rad, coords, pending, shadow_pct }
const c2LogQueue = [];         // pending battle-log rows, flushed in batches by flushC2Logs()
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

const MAP_MIN_ZOOM = 4.8;
const MAP_MAX_ZOOM = 11.8;

function panMapTo(lat, lng) {
  if (map) map.easeTo({ center: [lng, lat], duration: 450 });
}

function flyMapTo(lat, lng, zoom) {
  if (map) map.flyTo({ center: [lng, lat], zoom: Math.max(MAP_MIN_ZOOM, Math.min(MAP_MAX_ZOOM, zoom - 0.5)), duration: 750 });
}

function zoomMapBy(delta) {
  if (!map) return;
  const target = Math.max(MAP_MIN_ZOOM, Math.min(MAP_MAX_ZOOM, map.getZoom() + delta));
  map.easeTo({ zoom: target, duration: 260 });
}

function setMapZoom(z) {
  if (!map) return;
  map.easeTo({ zoom: Math.max(MAP_MIN_ZOOM, Math.min(MAP_MAX_ZOOM, z)), duration: 420 });
}

function updateTacticalGrid() {
  if (!map || !mapLoaded) return;
  const src = map.getSource('tactical-grid');
  if (!src) return;
  const z = map.getZoom();
  const zEl = document.getElementById('hud-zoom-val');
  if (zEl) zEl.textContent = `Z${z.toFixed(1)}`;

  // Adaptive resolution-independent tactical coordinate grid (always crisp at z=2.5..16.5)
  const step = z < 5.5 ? 2.0 : (z < 7.5 ? 1.0 : (z < 9.5 ? 0.5 : (z < 11.5 ? 0.2 : (z < 13.5 ? 0.05 : 0.01))));
  const b = map.getBounds();
  const minLng = Math.floor(b.getWest() / step) * step;
  const maxLng = Math.ceil(b.getEast() / step) * step;
  const minLat = Math.floor(b.getSouth() / step) * step;
  const maxLat = Math.ceil(b.getNorth() / step) * step;

  const features = [];
  let count = 0;
  for (let lng = minLng; lng <= maxLng + 1e-6 && count < 60; lng += step, count++) {
    features.push({
      type: 'Feature',
      properties: {},
      geometry: { type: 'LineString', coordinates: [[lng, minLat], [lng, maxLat]] }
    });
  }
  count = 0;
  for (let lat = minLat; lat <= maxLat + 1e-6 && count < 60; lat += step, count++) {
    features.push({
      type: 'Feature',
      properties: {},
      geometry: { type: 'LineString', coordinates: [[minLng, lat], [maxLng, lat]] }
    });
  }
  src.setData({ type: 'FeatureCollection', features });
}

const vectorPlaceMarkers = [];
function renderVectorPlaceLabels() {
  if (!map || typeof VN_VECTOR_DATA === 'undefined') return;
  while (vectorPlaceMarkers.length) {
    const m = vectorPlaceMarkers.pop();
    if (m) m.remove();
  }
  (VN_VECTOR_DATA.places.features || []).forEach(f => {
    const [lng, lat] = f.geometry.coordinates;
    const { name, tier } = f.properties;
    const isSea = name.includes('BIỂN') || name.includes('QĐ.');
    const el = document.createElement('div');
    el.style.pointerEvents = 'none';
    el.style.whiteSpace = 'nowrap';
    el.style.fontFamily = "'IBM Plex Mono', monospace";
    el.style.fontWeight = tier === 1 ? '700' : '600';
    el.style.fontSize = isSea ? '10px' : (tier === 1 ? '10.5px' : '9px');
    el.style.letterSpacing = isSea ? '0.12em' : '0.04em';
    el.style.color = isSea ? '#1E4E79' : (tier === 1 ? '#0F172A' : '#334155');
    el.style.textShadow = '0 1px 2px rgba(255,255,255,0.9), 0 0 4px rgba(255,255,255,0.9)';
    el.textContent = name;
    const m = new maplibregl.Marker({ element: el, anchor: 'top', offset: [0, 5] })
      .setLngLat([lng, lat])
      .addTo(map);
    vectorPlaceMarkers.push(m);
  });
}

function initMapLibreMap() {
  const vec = typeof VN_VECTOR_DATA !== 'undefined' ? VN_VECTOR_DATA : {
    neighbors: { type: 'FeatureCollection', features: [] },
    vietnamLand: { type: 'FeatureCollection', features: [] },
    highlands: { type: 'FeatureCollection', features: [] },
    rivers: { type: 'FeatureCollection', features: [] },
    places: { type: 'FeatureCollection', features: [] }
  };

  map = new maplibregl.Map({
    container: 'map',
    center: [108.25, 16.06],
    zoom: 7.8,
    minZoom: MAP_MIN_ZOOM,
    maxZoom: MAP_MAX_ZOOM,
    maxBounds: [[99.8, 7.2], [115.2, 24.0]],
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    attributionControl: false,
    style: {
      version: 8,
      sources: {
        'vn-neighbors': { type: 'geojson', data: vec.neighbors },
        'vn-land': { type: 'geojson', data: vec.vietnamLand },
        'vn-highlands': { type: 'geojson', data: vec.highlands },
        'vn-rivers': { type: 'geojson', data: vec.rivers },
        'vn-railways': { type: 'geojson', data: vec.railways || { type: 'FeatureCollection', features: [] } },
        'vn-places': { type: 'geojson', data: vec.places }
      },
      layers: [
        // 1. Bản đồ Chiến dịch (Staff War Room Style — sáng, rõ ràng, dễ nhìn ngoài trời & điện thoại)
        { id: 'bg-sea', type: 'background', paint: { 'background-color': '#BCD6E8' } },
        // 2. Đất liền lân cận (tông giấy bản đồ nhạt)
        { id: 'vec-neighbors-fill', type: 'fill', source: 'vn-neighbors', paint: { 'fill-color': '#E6E1D5', 'fill-opacity': 1.0 } },
        { id: 'vec-neighbors-line', type: 'line', source: 'vn-neighbors', paint: { 'line-color': '#B5AFA0', 'line-width': 1 } },
        // 3. Lãnh thổ Việt Nam & Đảo (xanh olive sáng sắc nét kiểu bản đồ quân sự)
        { id: 'vec-vn-fill', type: 'fill', source: 'vn-land', paint: { 'fill-color': '#D6E2C5', 'fill-opacity': 1.0 } },
        // 4. Địa hình núi cao & đồng bằng vector
        {
          id: 'vec-highlands-fill', type: 'fill', source: 'vn-highlands',
          paint: {
            'fill-color': ['match', ['get', 'elev'], 'HIGH', '#BCC9A1', 'MID', '#C9D5B2', '#DDE8CD'],
            'fill-opacity': 0.85
          }
        },
        // 5. Hệ thống Sông chính
        { id: 'vec-rivers-line', type: 'line', source: 'vn-rivers', paint: { 'line-color': '#5B9BD5', 'line-width': 1.8, 'line-opacity': 0.9 } },
        // 5b. Tuyến Đường sắt Quân sự Bắc - Nam
        { id: 'vec-railways-line', type: 'line', source: 'vn-railways', paint: { 'line-color': '#6D28D9', 'line-width': 2.2, 'line-dasharray': [4, 2], 'line-opacity': 0.85 } },
        // 6. Đường bờ biển & Biên giới Việt Nam
        { id: 'vec-vn-outline', type: 'line', source: 'vn-land', paint: { 'line-color': '#3F5544', 'line-width': 1.8, 'line-opacity': 0.95 } },
        // 7. Chấm tọa độ Đô thị / Cảng chiến lược
        {
          id: 'vec-places-dot', type: 'circle', source: 'vn-places',
          paint: {
            'circle-radius': ['match', ['get', 'tier'], 1, 4.2, 2, 3.0, 2.2],
            'circle-color': '#1E293B',
            'circle-stroke-width': 1.5,
            'circle-stroke-color': '#FFFFFF'
          }
        }
      ]
    }
  });

  if (map.touchZoomRotate) map.touchZoomRotate.disableRotation();
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left');

  map.on('load', async () => {
    mapLoaded = true;

    // GPU-accelerated GeoJSON vector sources
    map.addSource('tactical-grid', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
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
    map.addSource('logistics-routes', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addSource('logistics-nodes', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addSource('ops-frontline', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addSource('ops-arrows-line', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addSource('ops-arrows-head', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });

    // 0. Crisp Resolution-Independent Tactical Graticule Grid
    map.addLayer({
      id: 'tactical-grid-line', type: 'line', source: 'tactical-grid',
      paint: { 'line-color': '#94B94F', 'line-width': 0.7, 'line-opacity': 0.16 }
    });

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

    // 6b. Active Logistics Supply Chain Routes & Nodes (Factories, Staging Points, Convoys)
    map.addLayer({
      id: 'logistics-routes-line', type: 'line', source: 'logistics-routes',
      paint: {
        'line-color': ['get', 'color'],
        'line-width': 2.6,
        'line-dasharray': [2, 2],
        'line-opacity': 0.92
      }
    });
    map.addLayer({
      id: 'logistics-nodes-dot', type: 'circle', source: 'logistics-nodes',
      paint: {
        'circle-radius': ['match', ['get', 'kind'], 'convoy', 6.5, 'staging', 7.5, 6.5],
        'circle-color': ['get', 'color'],
        'circle-stroke-width': 2,
        'circle-stroke-color': '#08090B'
      }
    });

    // 6c. Bản đồ Chiến dịch theo Đợt Tình báo: Chiến tuyến & Mũi tên Tấn công / Phản kích
    map.addLayer({
      id: 'ops-frontline-line', type: 'line', source: 'ops-frontline',
      paint: { 'line-color': ['get', 'color'], 'line-width': 3.2, 'line-dasharray': [3, 2], 'line-opacity': 0.9 }
    });
    map.addLayer({
      id: 'ops-arrows-stroke', type: 'line', source: 'ops-arrows-line',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': ['get', 'color'], 'line-width': ['get', 'width'], 'line-opacity': 0.88 }
    });
    map.addLayer({
      id: 'ops-arrows-head-fill', type: 'fill', source: 'ops-arrows-head',
      paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.95 }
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

    renderVectorPlaceLabels();
    renderStrategicBases();
    renderControlZones();
    await refreshRoadsAndBridges();
    updateTacticalGrid();
    if (typeof renderConvoysOnMap === 'function') renderConvoysOnMap();
    if (typeof captureIntelWave === 'function') captureIntelWave(false);
    if (typeof renderAutoAssistBar === 'function') renderAutoAssistBar();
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

  map.on('move', scheduleLayoutATCLabels);
  map.on('moveend', updateTacticalGrid);
  map.on('zoom', updateTacticalGrid);
  map.on('zoomend', scheduleLayoutATCLabels);

  map.on('click', (e) => {
    hideContextMenu();
    if (typeof MOBILE_MOVE_MODE !== 'undefined' && MOBILE_MOVE_MODE) {
      ctxLatLng = { lat: e.lngLat.lat, lng: e.lngLat.lng };
      toggleMobileMoveMode(false);
      ctxIssueCO2('ATTACK');
      return;
    }
    if (SIM.sandboxMode && SIM.sandboxSpawnType) {
      spawnSandboxUnitAt(e.lngLat.lat, e.lngLat.lng);
      return;
    }
    if (SIM.losMode) {
      handleLosClick({ lat: e.lngLat.lat, lng: e.lngLat.lng });
    }
  });

  map.on('contextmenu', (e) => {
    e.preventDefault();
    showToast('Tác chiến & điều động quân do Bộ Tư lệnh NPC tự quyết định. Hãy dùng [FAC] Xưởng & [LOG] Vận tải!');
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
  // One cache entry per unit; recompute only when it moved noticeably or its radar radius changed,
  // with at most one request in flight per unit (moving air units used to spam the backend).
  const prev = radarViewshedCache[u.id];
  if (prev) {
    if (prev.pending) return prev;
    const moveTolKm = Math.max(1.5, effRadKm * 0.03);
    if (Math.abs(prev.rad - effRadKm) < 0.5 && haversineKm(prev.lat, prev.lng, u.lat, u.lng) < moveTolKm) return prev;
  }
  // Keep showing the previous shape (or a fallback circle) until the SRTM viewshed returns
  const entry = {
    lat: u.lat, lng: u.lng, rad: effRadKm, pending: true,
    coords: prev ? prev.coords : makeGeoCircleRing(u.lat, u.lng, effRadKm, 36),
    shadow_pct: prev ? prev.shadow_pct : 0
  };
  radarViewshedCache[u.id] = entry;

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
      if (radarViewshedCache[u.id] !== entry) return; // superseded / unit removed
      if (d && Array.isArray(d.coords) && d.coords.length > 3) {
        entry.coords = d.coords;
        entry.shadow_pct = d.shadow_pct || 0;
        u._radarShadowPct = entry.shadow_pct;
        entry.pending = false;
        updateRadarAndPathsGeoJSON();
      }
    })
    .catch(() => {})
    .finally(() => { entry.pending = false; });

  return entry;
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
  // Chế độ Bản đồ Chiến dịch theo Đợt Tình báo: không vẽ chấm real-time/radar rối mắt,
  // chỉ cập nhật bảng danh sách mặt trận & thông tin đơn vị (bản đồ cập nhật theo từng đợt).
  if (typeof INTEL_MAP !== 'undefined') {
    const fCnt = UNITS.filter(u => u.side === 'friendly' && u.hp > 0).length;
    const mCnt = UNITS.filter(u => u.side === 'militia' && u.hp > 0).length;
    const hCnt = UNITS.filter(u => u.side === 'hostile' && u.hp > 0).length;
    const sumEl = document.getElementById('orbat-summary-cnt');
    if (sumEl) sumEl.textContent = `${fCnt}T • ${mCnt}DQ • ${hCnt}Đ`;
    renderOrbatTree();
    renderUnitInspector();
    renderLeftObjectives();
    return;
  }
  if (!map) return;

  const aliveIds = new Set(UNITS.filter(u => u.hp > 0).map(u => u.id));
  Object.keys(radarViewshedCache).forEach(id => {
    if (!aliveIds.has(id)) delete radarViewshedCache[id];
  });
  Object.keys(unitMarkers).forEach(id => {
    if (!aliveIds.has(id)) {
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
        if (SIM.targetingMode) {
          const selU = UNITS.find(x => x.id === SIM.selectedUnitId && x.hp > 0);
          if (selU && selU.side !== u.side) {
            assignAttackTarget(selU.id, u.id);
            toggleTargetMode(false);
            return;
          }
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
      m._lastHtml = html;
      m._lat = u.lat; m._lng = u.lng;
    } else {
      const m = unitMarkers[u.id];
      if (m._lat !== u.lat || m._lng !== u.lng) {
        m.setLngLat([u.lng, u.lat]);
        m._lat = u.lat; m._lng = u.lng;
      }
      const el = m.getElement();
      // Only rebuild DOM when the label/icon actually changed (avoids re-parsing SVG every tick)
      if (m._lastHtml !== html) {
        el.innerHTML = html;
        m._lastHtml = html;
      }
      const z = isSel ? '100' : (u.side === 'hostile' ? '40' : '20');
      if (el.style.zIndex !== z) el.style.zIndex = z;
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

// Coalesce map 'move' events (fired many times per frame while panning) into one layout per frame
let layoutATCLabelsQueued = false;
function scheduleLayoutATCLabels() {
  if (layoutATCLabelsQueued) return;
  layoutATCLabelsQueued = true;
  requestAnimationFrame(() => {
    layoutATCLabelsQueued = false;
    layoutATCLabels();
  });
}

// Per-frame smooth marker motion (labels/HTML are still rebuilt on the 0.45s UI tick)
function syncUnitMarkerPositions() {
  for (const u of UNITS) {
    const m = unitMarkers[u.id];
    if (!m || u.hp <= 0) continue;
    if (m._lat !== u.lat || m._lng !== u.lng) {
      m.setLngLat([u.lng, u.lat]);
      m._lat = u.lat; m._lng = u.lng;
    }
  }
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
