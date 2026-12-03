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

// Tạo 1 Polygon Mũi tên cong liền khối có thân thuôn đậm dần & đầu nhọn có ngạnh
// (Giống hệt mũi tên chiến dịch Western Front 1918 & Overlord 1944 trong hình mẫu)
function makeUnifiedCurvedArrowPolygon(p1, p2, bend = 0.22, tailHalfW = 0.022, neckHalfW = 0.044, headHalfW = 0.095, headFrac = 0.24) {
  const [lng1, lat1] = p1;
  const [lng2, lat2] = p2;
  const dx = lng2 - lng1;
  const dy = lat2 - lat1;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.05) return null;

  // Tỉ lệ độ dày hài hòa theo chiều dài mũi tên (không quá mập khi ngắn, không quá mảnh khi dài)
  const scale = Math.max(0.55, Math.min(1.35, dist / 0.65));
  const tw = tailHalfW * scale;
  const nw = neckHalfW * scale;
  const hw = headHalfW * scale;

  const mx = (lng1 + lng2) / 2;
  const my = (lat1 + lat2) / 2;
  const cx = mx - dy * bend;
  const cy = my + dx * bend;

  const evalPt = (t) => {
    const u = 1 - t;
    return [
      u * u * lng1 + 2 * u * t * cx + t * t * lng2,
      u * u * lat1 + 2 * u * t * cy + t * t * lat2
    ];
  };
  const evalTan = (t) => {
    const tx = 2 * (1 - t) * (cx - lng1) + 2 * t * (lng2 - cx);
    const ty = 2 * (1 - t) * (cy - lat1) + 2 * t * (lat2 - cy);
    const len = Math.hypot(tx, ty) || 1e-6;
    return [tx / len, ty / len];
  };

  const steps = 18;
  const tNeck = 1 - headFrac;
  const leftPts = [];
  const rightPts = [];

  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * tNeck;
    const [px, py] = evalPt(t);
    const [tx, ty] = evalTan(t);
    const nx = -ty, ny = tx;
    const w = tw + (nw - tw) * (i / steps);
    leftPts.push([px + nx * w, py + ny * w]);
    rightPts.push([px - nx * w, py - ny * w]);
  }

  // Hai vai ngạnh của đầu mũi tên tại tNeck (lùi nhẹ về sau tạo dáng ngạnh sắc)
  const [neckX, neckY] = evalPt(tNeck);
  const [ntx, nty] = evalTan(tNeck);
  const nnx = -nty, nny = ntx;
  const barbBack = hw * 0.18;
  const leftBarb = [neckX - ntx * barbBack + nnx * hw, neckY - nty * barbBack + nny * hw];
  const rightBarb = [neckX - ntx * barbBack - nnx * hw, neckY - nty * barbBack - nny * hw];
  const tip = [lng2, lat2];

  return [...leftPts, leftBarb, tip, rightBarb, ...rightPts.reverse(), leftPts[0]];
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

  const arrowPolys = [];
  const blockList = [];

  // 1. Mũi tên Đỏ đậm uốn cong của Địch (chỉ lấy tối đa 3 mũi chủ công để bản đồ cực thoáng)
  const enemyOffensives = hostiles.slice(0, 3);
  enemyOffensives.forEach((h, idx) => {
    const startPt = [h.lng, h.lat];
    const endPt = [
      h.target ? h.target.lng : (108.24 - idx * 0.05),
      h.target ? h.target.lat : (16.12 - idx * 0.14)
    ];
    const poly = makeUnifiedCurvedArrowPolygon(startPt, endPt, idx % 2 === 0 ? 0.24 : -0.22, 0.022, 0.045, 0.095, 0.25);
    if (poly) {
      arrowPolys.push({
        type: 'Feature',
        properties: { side: 'hostile', color: '#C81E1E', stroke: '#450A0A' },
        geometry: { type: 'Polygon', coordinates: [poly] }
      });
    }
    blockList.push({
      side: 'hostile', lng: startPt[0], lat: startPt[1],
      echelon: 'XXX',
      title: `MŨI TIẾN CÔNG ĐỊCH #${idx + 1}`,
      sub: `Đợt ${INTEL_MAP.waveNum} • ${h.code} (HP ${h.hp}%)`
    });
  });

  // 2. Mũi tên Xanh dương / Xanh lục đậm phản kích của Quân Ta (tối đa 3 mũi chủ lực)
  const friendlyDrives = friendlies.filter(f => f.code !== 'HQ').slice(0, 3);
  friendlyDrives.forEach((f, idx) => {
    const startPt = [f.lng, f.lat];
    const endPt = f.target && Math.hypot(f.target.lng - f.lng, f.target.lat - f.lat) > 0.08
      ? [f.target.lng, f.target.lat]
      : [f.lng + 0.28, f.lat + (idx === 0 ? 0.10 : -0.08)];
    const poly = makeUnifiedCurvedArrowPolygon(startPt, endPt, idx % 2 === 0 ? -0.20 : 0.20, 0.018, 0.036, 0.078, 0.24);
    if (poly) {
      arrowPolys.push({
        type: 'Feature',
        properties: { side: 'friendly', color: '#1D4ED8', stroke: '#1E3A8A' },
        geometry: { type: 'Polygon', coordinates: [poly] }
      });
    }
    blockList.push({
      side: 'friendly', lng: startPt[0], lat: startPt[1],
      echelon: f.code === 'INF' || f.code === 'ARM' ? 'XX' : 'X',
      title: f.callsign,
      sub: `HP ${f.hp}% • Đạn ${Math.round(f.ammoPct)}%`,
      warn: f.ammoPct < 45 || f.fuelPct < 45,
      unitId: f.id
    });
  });

  // 3. Chiến tuyến & Vùng tranh chấp (Salient) kiểu bản đồ Western Front 1918
  const pushShift = ((100 - avgCtrl) / 100) * 0.28;
  const frontlineCoords = [
    [107.72 - pushShift * 0.4, 16.52],
    [108.05 - pushShift * 0.6, 16.26],
    [108.22 - pushShift * 0.9, 16.05],
    [108.42 - pushShift * 0.7, 15.72],
    [108.76 - pushShift * 0.4, 15.22]
  ];
  const outerCoast = [
    [108.88, 15.22],
    [108.62, 15.72],
    [108.38, 16.08],
    [108.22, 16.30],
    [107.88, 16.55]
  ];
  const salientPoly = [...frontlineCoords, ...outerCoast, frontlineCoords[0]];

  INTEL_MAP.arrows = { type: 'FeatureCollection', features: arrowPolys };
  INTEL_MAP.frontlines = {
    type: 'FeatureCollection',
    features: [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: frontlineCoords } }]
  };
  INTEL_MAP.sectors = {
    type: 'FeatureCollection',
    features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [salientPoly] } }]
  };
  INTEL_MAP.unitBlocks = blockList;

  const ts = new Date(SIM.timeMs).toTimeString().slice(0, 5);
  INTEL_MAP.headline = `BẢN TIN TÌNH BÁO ĐỢT #${INTEL_MAP.waveNum} (${ts}) — KIỂM SOÁT ${avgCtrl}%`;
  INTEL_MAP.subline = hostiles.length === 0
    ? 'Không phát hiện mũi tiến công địch — Mặt trận tạm yên, tranh thủ tích trữ kho.'
    : `${enemyOffensives.length} mũi tiến công địch đang ép chiến tuyến • ${friendlyDrives.length} cụm chủ lực Ta phản kích${lowSupplyCnt > 0 ? ` • ⚠ ${lowSupplyCnt} đơn vị thiếu đạn/dầu` : ''}`;

  renderIntelOpsMap();
  updateIntelBannerUI();
  if (isManual) showToast(`Đã cập nhật Bản tin Tình báo Đợt #${INTEL_MAP.waveNum}!`);
  else addC2Log(`[TÌNH BÁO ĐỢT #${INTEL_MAP.waveNum}] ${INTEL_MAP.subline}`);
}

function renderIntelOpsMap() {
  if (!map || !mapLoaded) return;
  const sPoly = map.getSource('ops-arrows-poly');
  const sFront = map.getSource('ops-frontline');
  const sSal = map.getSource('ops-salient');
  if (sPoly && INTEL_MAP.arrows) sPoly.setData(INTEL_MAP.arrows);
  if (sFront && INTEL_MAP.frontlines) sFront.setData(INTEL_MAP.frontlines);
  if (sSal && INTEL_MAP.sectors) sSal.setData(INTEL_MAP.sectors);

  // Vẽ các hộp chú thích chiến dịch kiểu bản đồ in giấy (Image 1, 2, 4)
  while (opsBlockMarkers.length) {
    const m = opsBlockMarkers.pop();
    if (m) m.remove();
  }
  INTEL_MAP.unitBlocks.forEach(b => {
    const el = document.createElement('div');
    const isHostile = b.side === 'hostile';
    if (isHostile) {
      // Hộp chữ nhật xám đen / đỏ kiểu Western Front 1918
      el.style.cssText = 'cursor:default;white-space:nowrap;font-family:"IBM Plex Mono",monospace;padding:3px 7px;border-radius:2px;background:rgba(30,27,27,0.92);border-left:4px solid #DC2626;color:#F8FAFC;box-shadow:0 2px 6px rgba(0,0,0,0.4);';
      el.innerHTML = `<div style="font-size:9.5px;font-weight:700;letter-spacing:0.03em">${b.title}</div><div style="font-size:8.5px;color:#FCA5A5">${b.sub}</div>`;
    } else {
      // Hộp NATO nền trắng kem viền xanh dương/xanh lá có ký hiệu cấp đơn vị XX/X kiểu Overlord 1944
      el.style.cssText = `cursor:pointer;white-space:nowrap;font-family:"IBM Plex Mono",monospace;text-align:center;`;
      el.innerHTML = `
        <div style="font-size:8px;font-weight:700;color:#1E3A8A;line-height:1;margin-bottom:1px;text-shadow:0 0 3px #FFF">${b.echelon || 'XX'}</div>
        <div style="padding:2px 6px;border-radius:2px;background:rgba(255,253,245,0.95);border:1.8px solid ${b.warn ? '#D97706' : '#1D4ED8'};color:#0F172A;box-shadow:0 2px 5px rgba(0,0,0,0.28);">
          <div style="font-size:9.5px;font-weight:700;color:#1E3A8A">${b.title}</div>
          <div style="font-size:8px;font-weight:600;color:${b.warn ? '#B45309' : '#334155'}">${b.sub}</div>
        </div>
      `;
      if (b.unitId) {
        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          selectUnit(b.unitId);
          if (isMobileViewport()) openMobileDrawer('unit');
        });
      }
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
