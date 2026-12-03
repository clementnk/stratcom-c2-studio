// STRATCOM LOGISTICS C2 — 14-intel-ops-map.js
// 1. Staff Operational Map (War Room style — inspired by historical campaign maps):
//    - Shows bold curved Offensive/Counterattack Arrows, Frontline lines, Contested Zones & NATO blocks.
//    - Updates in discrete INTEL WAVES (every 2 sim-hours or manual Recon Refresh), NOT chaotic real-time dots.
// 2. Smart Logistics Automation Assistant (AUTO_ASSIST):
//    - Auto-buys low raw materials, auto-queues idle factories, auto-runs North-South rail transfers,
//      and auto-dispatches engineers to bombed rail bridges/factories so players focus on strategy, not busywork.

const INTEL_MAP = {
  waveNum: 0,
  lastUpdateMs: 0,
  nextWaveSec: 7200, // Cập nhật bản đồ chiến sự mỗi 2 giờ mô phỏng (theo từng đợt trinh sát)
  headline: 'Đang thu thập báo cáo trinh sát Đợt #1...',
  subline: 'Bản đồ hiển thị hướng tiến công, chiến tuyến & tuyến tiếp vận theo từng đợt tình báo.',
  arrows: [],
  frontlines: [],
  sectors: [],
  unitBlocks: []
};

const AUTO_ASSIST = {
  rawMaterials: true,   // Tự động nhập nguyên liệu khi dưới 35
  factoryProd: true,    // Tự động xếp lô sản xuất khi xưởng rảnh & kho thấp
  railTransfer: true,   // Tự động chạy Tàu hỏa kéo hàng từ Kho Bắc -> Kho Trung
  engineerRepair: true, // Tự động điều Công binh sửa cầu đường sắt / xưởng bị đánh
  tickSec: 0
};

const opsBlockMarkers = [];

// Tạo đường cong Bezier mượt cho mũi tên hướng tiến công (giống bản đồ chiến dịch)
function makeCurvedArrowCoords(p1, p2, bend = 0.16, steps = 16) {
  const [lng1, lat1] = p1;
  const [lng2, lat2] = p2;
  const mx = (lng1 + lng2) / 2;
  const my = (lat1 + lat2) / 2;
  const dx = lng2 - lng1;
  const dy = lat2 - lat1;
  const cx = mx - dy * bend;
  const cy = my + dx * bend;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    pts.push([
      u * u * lng1 + 2 * u * t * cx + t * t * lng2,
      u * u * lat1 + 2 * u * t * cy + t * t * lat2
    ]);
  }
  return pts;
}

// Tạo đầu mũi tên tam giác sắc nét ở cuối đường cong
function makeArrowHeadPoly(pts, sizeDeg = 0.085) {
  if (pts.length < 2) return null;
  const tip = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  const ang = Math.atan2(tip[1] - prev[1], tip[0] - prev[0]);
  const a1 = ang + Math.PI * 0.80;
  const a2 = ang - Math.PI * 0.80;
  const left = [tip[0] + Math.cos(a1) * sizeDeg, tip[1] + Math.sin(a1) * sizeDeg];
  const right = [tip[0] + Math.cos(a2) * sizeDeg, tip[1] + Math.sin(a2) * sizeDeg];
  return [tip, left, right, tip];
}

// Chụp Bản tin Tình báo Đợt mới từ trạng thái thực tế của mặt trận NPC
function captureIntelWave(isManual = false) {
  INTEL_MAP.waveNum += 1;
  INTEL_MAP.lastUpdateMs = SIM.timeMs;
  INTEL_MAP.nextWaveSec = 7200;

  const avgCtrl = Math.round(CONTROL_ZONES.reduce((a, b) => a + b.controlPct, 0) / Math.max(1, CONTROL_ZONES.length));
  const hostiles = UNITS.filter(u => u.side === 'hostile' && u.hp > 0);
  const friendlies = UNITS.filter(u => u.side === 'friendly' && u.hp > 0 && u.code !== 'SUP');
  const lowSupplyCnt = friendlies.filter(u => u.ammoPct < 45 || u.fuelPct < 45).length;

  // 1. Tạo các mũi tên Hướng Tấn Công (Đỏ - Địch) & Phản kích / Chốt chặn (Xanh - Ta)
  const arrowLineFeats = [];
  const arrowHeadFeats = [];
  const blockList = [];

  // Mũi tên hướng tiến công của Địch (gom theo mũi chủ công)
  hostiles.slice(0, 4).forEach((h, idx) => {
    const destLng = h.target ? h.target.lng : 108.22;
    const destLat = h.target ? h.target.lat : 16.06;
    const dist = Math.hypot(destLng - h.lng, destLat - h.lat);
    const endPt = dist > 0.08 ? [destLng, destLat] : [108.22, 16.06];
    const pts = makeCurvedArrowCoords([h.lng, h.lat], endPt, idx % 2 === 0 ? 0.14 : -0.14);
    arrowLineFeats.push({
      type: 'Feature',
      properties: { side: 'hostile', color: '#DC2626', width: 4.5 },
      geometry: { type: 'LineString', coordinates: pts }
    });
    const head = makeArrowHeadPoly(pts, 0.085);
    if (head) {
      arrowHeadFeats.push({
        type: 'Feature',
        properties: { side: 'hostile', color: '#DC2626' },
        geometry: { type: 'Polygon', coordinates: [head] }
      });
    }
    blockList.push({
      side: 'hostile', lng: h.lng, lat: h.lat,
      title: `MŨI ĐỊCH #${idx + 1}`,
      sub: `${h.code} • HP ${h.hp}%`
    });
  });

  // Mũi tên cơ động / phản kích của Quân Ta (gom theo cụm chủ lực)
  friendlies.slice(0, 5).forEach((f, idx) => {
    if (f.target && Math.hypot(f.target.lng - f.lng, f.target.lat - f.lat) > 0.06) {
      const pts = makeCurvedArrowCoords([f.lng, f.lat], [f.target.lng, f.target.lat], idx % 2 === 0 ? -0.12 : 0.12);
      arrowLineFeats.push({
        type: 'Feature',
        properties: { side: 'friendly', color: '#2563EB', width: 3.8 },
        geometry: { type: 'LineString', coordinates: pts }
      });
      const head = makeArrowHeadPoly(pts, 0.075);
      if (head) {
        arrowHeadFeats.push({
          type: 'Feature',
          properties: { side: 'friendly', color: '#2563EB' },
          geometry: { type: 'Polygon', coordinates: [head] }
        });
      }
    }
    blockList.push({
      side: 'friendly', lng: f.lng, lat: f.lat,
      title: f.callsign,
      sub: `HP ${f.hp}% • Đạn ${Math.round(f.ammoPct)}%`,
      warn: f.ammoPct < 45 || f.fuelPct < 45,
      unitId: f.id
    });
  });

  // 2. Đường Chiến tuyến (Frontline) phân định vùng tranh chấp ven biển Đà Nẵng - Miền Trung
  const pushShift = ((100 - avgCtrl) / 100) * 0.25;
  const frontlineCoords = [
    [107.65 - pushShift * 0.4, 16.58],
    [108.05 - pushShift * 0.5, 16.28],
    [108.28 - pushShift * 0.8, 16.08],
    [108.45 - pushShift * 0.6, 15.72],
    [108.78 - pushShift * 0.4, 15.25]
  ];
  const frontlineFeat = {
    type: 'FeatureCollection',
    features: [{
      type: 'Feature',
      properties: { color: avgCtrl >= 65 ? '#2563EB' : '#DC2626' },
      geometry: { type: 'LineString', coordinates: frontlineCoords }
    }]
  };

  INTEL_MAP.arrows = { lines: { type: 'FeatureCollection', features: arrowLineFeats }, heads: { type: 'FeatureCollection', features: arrowHeadFeats } };
  INTEL_MAP.frontlines = frontlineFeat;
  INTEL_MAP.unitBlocks = blockList;

  const ts = new Date(SIM.timeMs).toTimeString().slice(0, 5);
  INTEL_MAP.headline = `BẢN TIN TÌNH BÁO ĐỢT #${INTEL_MAP.waveNum} (${ts}) — KIỂM SOÁT ${avgCtrl}%`;
  INTEL_MAP.subline = hostiles.length === 0
    ? 'Không phát hiện mũi tiến công địch — Mặt trận tạm yên, tranh thủ tích trữ kho.'
    : `Phát hiện ${hostiles.length} mũi địch áp sát • ${friendlies.length} cụm chủ lực Ta đang cơ động${lowSupplyCnt > 0 ? ` • ⚠ ${lowSupplyCnt} đơn vị sắp cạn đạn/dầu!` : ' • Tiếp vận ổn định.'}`;

  renderIntelOpsMap();
  updateIntelBannerUI();
  if (isManual) showToast(`Đã cập nhật Bản tin Tình báo Đợt #${INTEL_MAP.waveNum}!`);
  else addC2Log(`[TÌNH BÁO ĐỢT #${INTEL_MAP.waveNum}] ${INTEL_MAP.subline}`);
}

function renderIntelOpsMap() {
  if (!map || !mapLoaded) return;
  const sLine = map.getSource('ops-arrows-line');
  const sHead = map.getSource('ops-arrows-head');
  const sFront = map.getSource('ops-frontline');
  if (sLine && INTEL_MAP.arrows.lines) sLine.setData(INTEL_MAP.arrows.lines);
  if (sHead && INTEL_MAP.arrows.heads) sHead.setData(INTEL_MAP.arrows.heads);
  if (sFront && INTEL_MAP.frontlines) sFront.setData(INTEL_MAP.frontlines);

  // Vẽ các khối NATO tinh giản (chỉ theo đợt tình báo, không nhảy loạn xạ real-time)
  while (opsBlockMarkers.length) {
    const m = opsBlockMarkers.pop();
    if (m) m.remove();
  }
  INTEL_MAP.unitBlocks.forEach(b => {
    const el = document.createElement('div');
    const isHostile = b.side === 'hostile';
    el.style.cssText = `cursor:pointer;white-space:nowrap;font-family:"IBM Plex Mono",monospace;font-size:9.5px;padding:2px 6px;border-radius:2px;box-shadow:0 2px 6px rgba(0,0,0,0.45);border:1.5px solid ${isHostile ? '#EF4444' : (b.warn ? '#F59E0B' : '#3B82F6')};background:${isHostile ? 'rgba(153,27,27,0.92)' : 'rgba(15,23,42,0.92)'};color:#FFFFFF;`;
    el.innerHTML = `<div style="font-weight:700;line-height:1.15">${isHostile ? '⚔ ' : '🛡 '}${b.title}</div><div style="font-size:8.5px;color:${b.warn ? '#FDE047' : '#CBD5E1'}">${b.sub}</div>`;
    if (b.unitId) {
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        selectUnit(b.unitId);
        if (isMobileViewport()) openMobileDrawer('unit');
      });
    }
    const m = new maplibregl.Marker({ element: el, anchor: 'center' })
      .setLngLat([b.lng, b.lat])
      .addTo(map);
    opsBlockMarkers.push(m);
  });
}

function updateIntelBannerUI() {
  const h = document.getElementById('intel-wave-title');
  const s = document.getElementById('intel-wave-sub');
  const c = document.getElementById('intel-next-eta');
  if (h) h.textContent = INTEL_MAP.headline;
  if (s) s.textContent = INTEL_MAP.subline;
  if (c) c.textContent = `Đợt sau: ${formatDuration(INTEL_MAP.nextWaveSec)}`;
}

// ==================== TRUNG TÂM TỰ ĐỘNG HÓA HẬU CẦN (GIẢM THAO TÁC THỦ CÔNG) ====================
function toggleAutoAssist(key) {
  if (!(key in AUTO_ASSIST)) return;
  AUTO_ASSIST[key] = !AUTO_ASSIST[key];
  renderAutoAssistBar();
  showToast(`${AUTO_ASSIST[key] ? 'BẬT' : 'TẮT'} tự động hóa: ${key}`);
}

function renderAutoAssistBar() {
  const box = document.getElementById('auto-assist-bar');
  if (!box) return;
  const items = [
    { key: 'rawMaterials', label: '🤖 Tự nhập Nguyên liệu' },
    { key: 'factoryProd',  label: '🏭 Tự chạy Xưởng rảnh' },
    { key: 'railTransfer', label: '🚂 Tự kéo Tàu Bắc→Trung' },
    { key: 'engineerRepair', label: '🔧 Tự sửa Cầu/Xưởng' }
  ];
  box.innerHTML = items.map(it => `
    <button onclick="toggleAutoAssist('${it.key}')" class="r-chip ${AUTO_ASSIST[it.key] ? 'active' : ''}">
      ${AUTO_ASSIST[it.key] ? '✓ ' : '○ '}${it.label}
    </button>
  `).join('');
}

function tickAutomationAssistant(dtSec) {
  // Đếm ngược Đợt Tình báo
  INTEL_MAP.nextWaveSec -= dtSec;
  if (INTEL_MAP.nextWaveSec <= 0) {
    captureIntelWave(false);
  } else {
    updateIntelBannerUI();
  }

  AUTO_ASSIST.tickSec += dtSec;
  if (AUTO_ASSIST.tickSec < 600) return; // Kiểm tra tự động mỗi 10 phút mô phỏng
  AUTO_ASSIST.tickSec = 0;

  if (typeof LOG_C2 === 'undefined') return;

  // 1. Tự nhập Nguyên liệu thô nếu tồn < 35 và chưa có lô đang về
  if (AUTO_ASSIST.rawMaterials && SIM.budgetB > 120) {
    Object.values(LOG_C2.rawMaterials).forEach(m => {
      const incoming = LOG_C2.rawShipments.some(s => s.code === m.code);
      if (m.stock < 35 && !incoming) {
        orderRawMaterial(m.code, 40);
      }
    });
  }

  // 2. Tự xếp lô sản xuất cho xưởng đang rảnh nếu kho miền tương ứng xuống thấp
  if (AUTO_ASSIST.factoryProd && SIM.budgetB > 150) {
    LOG_C2.factories.forEach(f => {
      if (f.activeJob || f.queue.length > 0 || f.hp < 35) return;
      const rec = f.recipes.find(r => getDepotStock(f.depotId, r.code) < 25);
      if (rec) {
        // Kiểm tra đủ nguyên liệu rồi mới chạy tự động
        const hasMats = Object.entries(rec.mats || {}).every(([k, v]) => (LOG_C2.rawMaterials[k]?.stock || 0) >= v);
        if (hasMats) queueFactoryProduction(f.id, rec.code);
      }
    });
  }

  // 3. Tự chạy Tàu hỏa Bắc → Trung nếu Kho Trung thiếu hàng mà Kho Bắc đang dư
  if (AUTO_ASSIST.railTransfer && !isRailCorridorBlocked('KHO-BAC', 'KHO-TRUNG')) {
    const freeD = typeof getFreeDrivers === 'function' ? getFreeDrivers() : 4;
    if (freeD >= 2) {
      const needCode = ['ART-152', 'SAM-48N6', 'INF-ATGM'].find(c =>
        getDepotStock('KHO-TRUNG', c) < 12 && getDepotStock('KHO-BAC', c) >= 15
      );
      if (needCode) {
        dispatchLogisticsConvoy({
          originDepot: 'KHO-BAC', targetType: 'depot', targetId: 'KHO-TRUNG',
          cargoCode: needCode, qty: 15, mode: 'TRAIN', protection: 'STANDARD', silent: true
        });
      }
    }
  }

  // 4. Tự điều Công binh sửa cầu đường sắt hoặc nhà máy bị đánh phá
  if (AUTO_ASSIST.engineerRepair && typeof getFreeEngineers === 'function' && getFreeEngineers() > 0) {
    const brokenBrg = LOG_C2.railBridges.find(b => b.hp <= 0 && !b.repairing);
    if (brokenBrg && SIM.budgetB >= 20) {
      dispatchEngineerToRailBridge(brokenBrg.id);
    } else {
      const dmgFac = LOG_C2.factories.find(f => f.hp < 65 && !f.repairing);
      if (dmgFac && SIM.budgetB >= 25) repairFactory(dmgFac.id);
    }
  }
}
