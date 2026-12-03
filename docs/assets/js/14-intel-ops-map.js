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
  });
  // Đưa toàn bộ đơn vị địch còn sống vào blockList để gom nhóm chấm đen chính xác tại cùng địa điểm
  hostiles.forEach(h => {
    blockList.push({
      side: 'hostile', lng: h.lng, lat: h.lat,
      branch: h.code,
      echelon: h.domain === 'sea' ? 'TF' : 'XXX',
      title: h.callsign
    });
  });

  // 2. Mũi tên Xanh dương đậm phản kích của Quân Ta + toàn bộ đơn vị Ta (gom nhóm cùng loại tại cùng khu vực)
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
  });
  friendlies.forEach(f => {
    blockList.push({
      side: 'friendly', lng: f.lng, lat: f.lat,
      branch: f.code,
      echelon: f.code === 'HQ' ? 'XX' : (f.code === 'INF' || f.code === 'ARM' ? 'II' : (f.code === 'SAM' ? 'III' : 'X')),
      title: f.code === 'HQ' ? 'SĐ 305' : f.callsign,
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

// ==================== BỘ TẠO KÝ HIỆU CHUẨN NATO (RASTER PNG TỪ CANVAS — KHÔNG DÙNG VECTOR/SVG) ====================
const _natoPngCache = {};

function createNatoRasterPng(branchCode, side, echelon, shortLabel, stackCount = 1) {
  const key = `${branchCode}|${side}|${echelon}|${shortLabel}|${stackCount}`;
  if (_natoPngCache[key]) return _natoPngCache[key];

  // Vẽ ở độ phân giải 2x Retina ra ảnh raster PNG
  const dpr = 2;
  const W = 78, H = 58;
  const cv = document.createElement('canvas');
  cv.width = W * dpr;
  cv.height = H * dpr;
  const ctx = cv.getContext('2d');
  ctx.scale(dpr, dpr);

  const isHostile = side === 'hostile';
  const isLog = side === 'logistics';
  const stroke = isHostile ? '#B91C1C' : (isLog ? '#7C4A03' : '#1E40AF');
  const fill = isHostile ? 'rgba(254, 242, 242, 0.94)' : (isLog ? 'rgba(254, 249, 231, 0.94)' : 'rgba(248, 250, 252, 0.94)');

  // 1. Trên đầu khung NATO:
  //    - Nếu có nhiều đơn vị cùng loại tại cùng địa điểm (stackCount > 1): vẽ số chấm đen (●) tương ứng!
  //    - Nếu chỉ có 1 đơn vị: vẽ ký hiệu cấp đơn vị chuẩn NATO (XX, X, III, II)
  if (stackCount > 1) {
    const dots = Math.min(stackCount, 6);
    const r = 2.6;
    const gap = 7.5;
    const totalW = (dots - 1) * gap;
    const startX = W / 2 - totalW / 2;
    ctx.fillStyle = '#111827';
    ctx.strokeStyle = 'rgba(255, 253, 245, 0.95)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < dots; i++) {
      ctx.beginPath();
      ctx.arc(startX + i * gap, 9.5, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fill();
    }
    if (stackCount > 6) {
      ctx.font = '700 8px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`+${stackCount - 6}`, startX + totalW + 4.5, 9.5);
    }
  } else if (echelon) {
    ctx.fillStyle = stroke;
    ctx.font = '700 9px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(echelon, W / 2, 13.5);
  }

  // 2. Khung chữ nhật chuẩn NATO APP-6 (giống bản đồ Overlord 1944)
  const bx = 19, by = 16, bw = 40, bh = 25;
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2.0;
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeRect(bx, by, bw, bh);

  // 3. Ký hiệu binh chủng chuẩn NATO bên trong khung
  ctx.beginPath();
  ctx.strokeStyle = stroke;
  ctx.fillStyle = stroke;
  ctx.lineWidth = 1.8;

  if (branchCode === 'INF') {
    // Bộ binh: dấu X nối 4 góc
    ctx.moveTo(bx, by); ctx.lineTo(bx + bw, by + bh);
    ctx.moveTo(bx + bw, by); ctx.lineTo(bx, by + bh);
    ctx.stroke();
  } else if (branchCode === 'ARM') {
    // Tăng Thiết giáp: hình bầu dục ngang (xích xe tăng)
    ctx.ellipse(bx + bw / 2, by + bh / 2, 13, 6.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (branchCode === 'ART') {
    // Pháo binh: chấm tròn đặc giữa tâm
    ctx.arc(bx + bw / 2, by + bh / 2, 4.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (branchCode === 'SAM') {
    // Phòng không / Tên lửa: vòm cung đáy
    ctx.arc(bx + bw / 2, by + bh, 12, Math.PI, 0);
    ctx.stroke();
  } else if (branchCode === 'HQ') {
    // Sở chỉ huy: cán cờ kéo dài bên trái
    ctx.moveTo(bx, by + bh); ctx.lineTo(bx, by + bh + 12);
    ctx.stroke();
    ctx.font = '700 9px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('HQ', bx + bw / 2, by + bh / 2 + 0.5);
  } else if (branchCode === 'AIR') {
    // Không quân: cánh máy bay (hình số 8 ngang)
    ctx.moveTo(bx + 8, by + 7); ctx.lineTo(bx + bw - 8, by + bh - 7);
    ctx.lineTo(bx + bw - 8, by + 7); ctx.lineTo(bx + 8, by + bh - 7);
    ctx.closePath();
    ctx.stroke();
  } else if (branchCode === 'FFG' || branchCode === 'DDG' || branchCode === 'SEA' || branchCode === 'SSK') {
    // Hải quân / Tàu ngầm: biểu tượng mỏ neo / chữ V thủy quân
    ctx.moveTo(bx + bw / 2, by + 5); ctx.lineTo(bx + bw / 2, by + bh - 5);
    ctx.moveTo(bx + 12, by + 10); ctx.lineTo(bx + bw - 12, by + 10);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bx + bw / 2, by + bh - 10, 7, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else if (branchCode === 'SUP' || branchCode === 'DEPOT' || branchCode === 'FAC') {
    // Hậu cần / Kho / Xưởng: thanh ngang chuẩn NATO CSS ở đáy khung
    ctx.moveTo(bx, by + bh - 6); ctx.lineTo(bx + bw, by + bh - 6);
    ctx.stroke();
    ctx.font = '700 8px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(branchCode === 'FAC' ? 'IND' : (branchCode === 'DEPOT' ? 'DEP' : 'SUP'), bx + bw / 2, by + 9.5);
  } else {
    // Mặc định: Bộ binh cơ giới (X + oval)
    ctx.moveTo(bx, by); ctx.lineTo(bx + bw, by + bh);
    ctx.moveTo(bx + bw, by); ctx.lineTo(bx, by + bh);
    ctx.stroke();
  }

  // 4. Mã phiên hiệu ngắn chuẩn bản đồ tham mưu bên dưới khung (VD: 305, 203, E274 — không nhồi HP/Đạn)
  if (shortLabel) {
    ctx.font = '700 9.5px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    // Viền sáng nhẹ quanh chữ để đọc rõ trên nền bản đồ Cartography
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255, 253, 245, 0.92)';
    ctx.strokeText(shortLabel, W / 2, by + bh + 3);
    ctx.fillStyle = isHostile ? '#7F1D1D' : (isLog ? '#5C3704' : '#1E293B');
    ctx.fillText(shortLabel, W / 2, by + bh + 3);
  }

  const url = cv.toDataURL('image/png');
  _natoPngCache[key] = url;
  return url;
}

// Gom các đơn vị cùng phe & cùng binh chủng ở gần nhau (<= radiusKm) thành 1 ký hiệu NATO kèm số chấm đen trên đầu
function clusterSameTypeBlocks(blocks, radiusKm = 35) {
  const clusters = [];
  blocks.forEach(b => {
    const branch = b.branch || (b.side === 'hostile' ? 'DDG' : 'INF');
    const found = clusters.find(c =>
      c.side === b.side &&
      c.branch === branch &&
      haversineKm(c.lat, c.lng, b.lat, b.lng) <= radiusKm
    );
    if (found) {
      const n = found.count + 1;
      found.lat = (found.lat * found.count + b.lat) / n;
      found.lng = (found.lng * found.count + b.lng) / n;
      found.count = n;
    } else {
      clusters.push({ ...b, branch, count: 1 });
    }
  });
  return clusters;
}

function renderIntelOpsMap() {
  if (!map || !mapLoaded) return;
  const sPoly = map.getSource('ops-arrows-poly');
  const sFront = map.getSource('ops-frontline');
  const sSal = map.getSource('ops-salient');
  if (sPoly && INTEL_MAP.arrows) sPoly.setData(INTEL_MAP.arrows);
  if (sFront && INTEL_MAP.frontlines) sFront.setData(INTEL_MAP.frontlines);
  if (sSal && INTEL_MAP.sectors) sSal.setData(INTEL_MAP.sectors);

  // Xóa sạch ký hiệu cũ, gom các đơn vị giống nhau tại cùng địa điểm thành 1 ký hiệu NATO có chấm đen trên đầu
  while (opsBlockMarkers.length) {
    const m = opsBlockMarkers.pop();
    if (m) m.remove();
  }
  const clustered = clusterSameTypeBlocks(INTEL_MAP.unitBlocks, 35);
  clustered.forEach((b, idx) => {
    const isHostile = b.side === 'hostile';
    const offsetLng = isHostile ? 0.08 : -0.07;
    const offsetLat = (idx % 2 === 0 ? 0.04 : -0.04);
    const shortCode = isHostile ? `ĐỊCH-${idx + 1}` : (b.title || 'TA').replace('OPFOR-', '');
    const pngUrl = createNatoRasterPng(b.branch, b.side, b.echelon || (isHostile ? 'XXX' : 'XX'), shortCode, b.count);

    const img = document.createElement('img');
    img.src = pngUrl;
    img.alt = `${shortCode} (${b.count})`;
    img.title = b.count > 1 ? `${shortCode} (Gồm ${b.count} đơn vị ${b.branch} tại khu vực này)` : shortCode;
    img.style.cssText = 'width:78px;height:58px;cursor:pointer;user-select:none;-webkit-user-drag:none;display:block;';
    if (b.unitId) {
      img.addEventListener('click', (ev) => {
        ev.stopPropagation();
        selectUnit(b.unitId);
        if (isMobileViewport()) openMobileDrawer('unit');
      });
    }
    const m = new maplibregl.Marker({ element: img, anchor: 'center' })
      .setLngLat([b.lng + offsetLng, b.lat + offsetLat])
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
