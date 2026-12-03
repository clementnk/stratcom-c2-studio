// STRATCOM LOGISTICS C2 — 12-logistics-c2.js
// Core Player Gameplay Engine:
// 1. Defense Factories & Production Lines (Xưởng sản xuất Quốc phòng)
// 2. Commander Directives / Frontline Requisitions (Chỉ thị từ Bộ Tư lệnh Tiền phương)
// 3. Multi-Stage Logistics Supply Chain (Tổng kho -> Điểm Tập Kết -> Chiến trường)
// 4. Read-only Frontline Intel & Logistics Readiness Scoring

const LOG_C2 = {
  trustPct: 85,
  directivesCompleted: 0,
  directivesFailed: 0,
  convoysDelivered: 0,
  convoysLost: 0,
  reservistPool: 1200,
  nextDirectiveId: 1,
  nextConvoyId: 1,
  directiveTimerSec: 120,
  stagingFeedTimerSec: 0,
  factories: [],
  stagingPoints: [],
  directives: [],
  convoys: []
};

// Danh mục công thức sản xuất tại các Xưởng Quốc phòng Việt Nam
const FACTORY_TEMPLATES = [
  {
    id: 'FAC-Z111', code: 'Z111', name: 'Nhà máy Z111 (Vũ khí & Đạn Bộ binh)',
    province: 'Thanh Hóa', lat: 19.81, lng: 105.78, hp: 100, shift: 'NORMAL',
    recipes: [
      { code: 'INF-STV',  name: 'Cơ số Súng & Đạn Bộ binh STV', qty: 40, costB: 12, buildSec: 2400 },
      { code: 'INF-ATGM', name: 'Tổ hợp Tên lửa Chống tăng ATGM', qty: 6,  costB: 8,  buildSec: 3600 }
    ]
  },
  {
    id: 'FAC-Z113', code: 'Z113', name: 'Nhà máy Z113 (Đạn Pháo & Thuốc nổ)',
    province: 'Phú Thọ', lat: 21.32, lng: 105.40, hp: 100, shift: 'NORMAL',
    recipes: [
      { code: 'ART-152',  name: 'Cơ số Đạn Pháo 152mm & Liểu phóng', qty: 10, costB: 28, buildSec: 3000 }
    ]
  },
  {
    id: 'FAC-Z131', code: 'Z131', name: 'Nhà máy A31 / Z131 (Tên lửa Phòng không & Không quân)',
    province: 'Hà Nội', lat: 21.08, lng: 105.84, hp: 100, shift: 'NORMAL',
    recipes: [
      { code: 'SAM-48N6', name: 'Đạn Tên lửa S-300 48N6E2', qty: 4, costB: 75, buildSec: 5400 },
      { code: 'AIR-R77',  name: 'Tên lửa Đối không R-77',   qty: 6, costB: 65, buildSec: 4500 },
      { code: 'AIR-KH31', name: 'Tên lửa Diệt hạm Kh-31A',  qty: 4, costB: 68, buildSec: 5000 }
    ]
  },
  {
    id: 'FAC-X55', code: 'X55', name: 'Xưởng Z153 / X55 (Khí tài Thiết giáp & Hải quân)',
    province: 'Đà Nẵng', lat: 16.06, lng: 108.13, hp: 100, shift: 'NORMAL',
    recipes: [
      { code: 'ARM-BMP',  name: 'Xe BMP-2 & Phụ tùng Thiết giáp', qty: 2, costB: 55, buildSec: 5400 },
      { code: 'SEA-KH35', name: 'Đạn Tên lửa Chống hạm Kh-35UE',  qty: 4, costB: 58, buildSec: 4800 }
    ]
  },
  {
    id: 'FAC-DQ', code: 'DUNG QUẤT', name: 'Nhà máy Lọc dầu Dung Quất (Nhiên liệu Quân sự)',
    province: 'Quảng Ngãi', lat: 15.38, lng: 108.81, hp: 100, shift: 'NORMAL',
    recipes: [
      { code: 'LOG-FUEL', name: 'Lô Bồn Nhiên liệu Diesel / Jet A-1 (10.000L)', qty: 18, costB: 10, buildSec: 1800 }
    ]
  },
  {
    id: 'FAC-MED', code: 'QY-175', name: 'Xưởng Dược & Quân y Dã chiến',
    province: 'Đà Nẵng / TP.HCM', lat: 16.01, lng: 108.19, hp: 100, shift: 'NORMAL',
    recipes: [
      { code: 'LOG-MED',  name: 'Cơ số Vật tư Quân y & Sửa chữa thực địa', qty: 20, costB: 8, buildSec: 1800 }
    ]
  }
];

// Điểm Tập Kết Tiền Phương (Cấp trung gian giữa Tổng kho và Đơn vị Chiến đấu)
const STAGING_TEMPLATES = [
  {
    id: 'FOB-HV', code: 'TK-HÒA VANG', name: 'Điểm Tập Kết Hòa Vang (Tuyến Đà Nẵng)',
    lat: 15.985, lng: 108.145, region: 'central', radiusKm: 45,
    stock: { ammo: 60, fuel: 65, med: 55, missiles: 12, troops: 180 }
  },
  {
    id: 'FOB-ST', code: 'TK-TIÊN SA', name: 'Điểm Tập Kết Cảng Tiên Sa (Hải quân & Phòng không)',
    lat: 16.122, lng: 108.221, region: 'central', radiusKm: 55,
    stock: { ammo: 50, fuel: 70, med: 45, missiles: 16, troops: 120 }
  },
  {
    id: 'FOB-QT', code: 'TK-ĐÔNG HÀ', name: 'Điểm Tập Kết Bắc Miền Trung (Quảng Trị - Huế)',
    lat: 16.460, lng: 107.590, region: 'central', radiusKm: 75,
    stock: { ammo: 45, fuel: 50, med: 40, missiles: 8, troops: 150 }
  },
  {
    id: 'FOB-QN', code: 'TK-QUẢNG NGÃI', name: 'Điểm Tập Kết Nam Miền Trung (Tam Kỳ - Chu Lai)',
    lat: 15.573, lng: 108.474, region: 'central', radiusKm: 75,
    stock: { ammo: 40, fuel: 55, med: 40, missiles: 8, troops: 120 }
  }
];

const TRANSPORT_MODES = {
  TRUCK: {
    id: 'TRUCK', label: 'Đoàn Xe tải Kamaz (Đường bộ OSM)', short: 'XE TẢI',
    speedKmh: 54, capacity: 30, costB: 1.2, domain: 'land', color: '#F59E0B',
    desc: 'Chạy bám trục đường bộ OSM thật. Chở nhiều hàng, giá rẻ, nhưng bị chậm khi lũ quét hoặc phải vòng nếu cầu sập.'
  },
  HELI: {
    id: 'HELI', label: 'Trực thăng Mi-17 (Không vận khẩn)', short: 'TRỰC THĂNG',
    speedKmh: 240, capacity: 12, costB: 5.5, domain: 'air', color: '#38BDF8',
    desc: 'Bay thẳng vượt địa hình & cầu sập, tốc độ cao cho chỉ thị khẩn cấp. Cấm bay khi Bão cấp 12+.'
  },
  SHIP: {
    id: 'SHIP', label: 'Tàu Vận tải Ven bờ (Đường biển)', short: 'TÀU VẬN TẢI',
    speedKmh: 38, capacity: 55, costB: 2.8, domain: 'sea', color: '#2DD4BF',
    desc: 'Chở khối lượng rất lớn giữa các cảng & điểm tập kết ven biển (Tiên Sa, Hải Phòng, Cam Ranh).'
  }
};

// Map mã vật tư WAREHOUSE sang loại hàng lưu ở Điểm Tập Kết
function warehouseCodeToSupplyBucket(code) {
  if (code === 'LOG-FUEL') return 'fuel';
  if (code === 'LOG-MED') return 'med';
  if (code === 'SAM-48N6' || code === 'AIR-R77' || code === 'AIR-KH31' || code === 'SEA-KH35') return 'missiles';
  return 'ammo';
}

function initLogisticsC2() {
  LOG_C2.trustPct = 85;
  LOG_C2.directivesCompleted = 0;
  LOG_C2.directivesFailed = 0;
  LOG_C2.convoysDelivered = 0;
  LOG_C2.convoysLost = 0;
  LOG_C2.reservistPool = 1200;
  LOG_C2.nextDirectiveId = 1;
  LOG_C2.nextConvoyId = 1;
  LOG_C2.directiveTimerSec = 90;
  LOG_C2.stagingFeedTimerSec = 0;
  LOG_C2.factories = FACTORY_TEMPLATES.map(f => ({
    ...f,
    recipes: f.recipes.map(r => ({ ...r })),
    queue: [],
    activeJob: null
  }));
  LOG_C2.stagingPoints = STAGING_TEMPLATES.map(s => ({
    ...s,
    stock: { ...s.stock }
  }));
  LOG_C2.directives = [];
  LOG_C2.convoys = [];

  // Khởi tạo sẵn 2 Chỉ thị ban đầu từ Bộ Tư lệnh Tiền phương để người chơi bắt tay ngay
  issueInitialDirectives();
  renderLogisticsC2All();
}

function issueInitialDirectives() {
  LOG_C2.directives.push({
    id: `DIR-${String(LOG_C2.nextDirectiveId++).padStart(2, '0')}`,
    priority: 'KHẨN CẤP',
    from: 'BCH Sư đoàn 305 (Tiền phương)',
    title: 'Tiếp ứng Đạn pháo & Nhiên liệu cho Điểm Tập Kết Hòa Vang',
    reason: 'Các tiểu đoàn bộ binh & tăng thiết giáp đang cơ động chốt chặn hướng QL14B, tiêu hao nhiên liệu tăng mạnh.',
    targetType: 'staging',
    targetId: 'FOB-HV',
    targetName: 'TK-HÒA VANG',
    code: 'LOG-FUEL',
    itemName: 'Bồn nhiên liệu Quân sự (10.000L)',
    qty: 10,
    deliveredQty: 0,
    deadlineSec: 5400,
    totalDeadlineSec: 5400,
    rewardBudgetB: 65,
    status: 'OPEN'
  });
  LOG_C2.directives.push({
    id: `DIR-${String(LOG_C2.nextDirectiveId++).padStart(2, '0')}`,
    priority: 'CAO',
    from: 'Bộ Tư lệnh Phòng không - Hải quân',
    title: 'Bổ sung Tên lửa Phòng không S-300 cho cụm Tiên Sa',
    reason: 'Radar cảnh giới phát hiện biên đội tiêm kích & khu trục địch áp sát vùng biển Sơn Trà.',
    targetType: 'staging',
    targetId: 'FOB-ST',
    targetName: 'TK-TIÊN SA',
    code: 'SAM-48N6',
    itemName: 'Đạn tên lửa S-300 48N6E2',
    qty: 4,
    deliveredQty: 0,
    deadlineSec: 7200,
    totalDeadlineSec: 7200,
    rewardBudgetB: 140,
    status: 'OPEN'
  });
}

// ==================== 1. XƯỞNG SẢN XUẤT QUỐC PHÒNG ====================
function queueFactoryProduction(factoryId, recipeCode) {
  const fac = LOG_C2.factories.find(f => f.id === factoryId);
  if (!fac) return;
  if (fac.hp < 25) {
    showToast(`${fac.code} bị hư hại nặng (${fac.hp}% HP) — cần sửa chữa trước khi sản xuất!`);
    return;
  }
  const rec = fac.recipes.find(r => r.code === recipeCode);
  if (!rec) return;
  const cost = fac.shift === 'OVERTIME' ? Math.round(rec.costB * 1.35 * 10) / 10 : rec.costB;
  if (SIM.budgetB < cost) {
    showToast(`Không đủ Ngân sách (${cost} Tỷ VNĐ) để mở lô sản xuất tại ${fac.code}!`);
    return;
  }
  SIM.budgetB = Math.max(0, Math.round((SIM.budgetB - cost) * 10) / 10);
  const job = {
    code: rec.code,
    name: rec.name,
    qty: rec.qty,
    totalSec: rec.buildSec,
    remSec: rec.buildSec
  };
  if (!fac.activeJob) fac.activeJob = job;
  else fac.queue.push(job);

  if (typeof SFX !== 'undefined' && SFX.click) SFX.click();
  addC2Log(`[XƯỞNG ${fac.code}] Khởi chạy lô sản xuất +${rec.qty} ${rec.name} (-${cost} Tỷ VNĐ).`);
  showToast(`${fac.code}: Đã đưa +${rec.qty} ${rec.code} vào dây chuyền sản xuất!`);
  updateBudgetUI();
  renderFactoriesView();
}

function toggleFactoryShift(factoryId) {
  const fac = LOG_C2.factories.find(f => f.id === factoryId);
  if (!fac) return;
  fac.shift = fac.shift === 'NORMAL' ? 'OVERTIME' : 'NORMAL';
  showToast(`${fac.code}: Chuyển sang ${fac.shift === 'OVERTIME' ? 'TĂNG CA 3 CA (1.75x tốc độ)' : 'CA THƯỜNG (1.0x tốc độ)'}`);
  renderFactoriesView();
}

function repairFactory(factoryId) {
  const fac = LOG_C2.factories.find(f => f.id === factoryId);
  if (!fac || fac.hp >= 100) return;
  const cost = 25;
  if (SIM.budgetB < cost) { showToast(`Cần ${cost} Tỷ VNĐ để sửa chữa xưởng ${fac.code}.`); return; }
  SIM.budgetB = Math.round((SIM.budgetB - cost) * 10) / 10;
  fac.hp = Math.min(100, fac.hp + 40);
  addC2Log(`[CÔNG BINH] Đã khắc phục dây chuyền ${fac.name} lên ${fac.hp}% HP (-${cost} Tỷ).`);
  showToast(`Đã sửa chữa ${fac.code} lên ${fac.hp}% HP!`);
  updateBudgetUI();
  renderFactoriesView();
}

function draftReservistsBatch() {
  const cost = 35;
  if (SIM.budgetB < cost) { showToast(`Cần ${cost} Tỷ VNĐ để động viên đợt tân binh dự bị!`); return; }
  SIM.budgetB = Math.round((SIM.budgetB - cost) * 10) / 10;
  LOG_C2.reservistPool += 350;
  addC2Log(`[ĐỘNG VIÊN DỰ BỊ] Đã tập trung +350 chiến sĩ dự bị sẵn sàng bổ sung ra tuyến đầu (Tổng dự bị: ${LOG_C2.reservistPool}).`);
  showToast(`+350 quân dự bị sẵn sàng điều chuyển ra mặt trận!`);
  updateBudgetUI();
  renderLogisticsC2All();
}

function tickFactories(dtSec) {
  let changed = false;
  LOG_C2.factories.forEach(fac => {
    if (fac.hp < 25) return;
    if (!fac.activeJob && fac.queue.length > 0) {
      fac.activeJob = fac.queue.shift();
      changed = true;
    }
    if (!fac.activeJob) return;
    const speedMult = (fac.shift === 'OVERTIME' ? 1.75 : 1.0) * (fac.hp / 100);
    fac.activeJob.remSec -= dtSec * speedMult;
    if (fac.shift === 'OVERTIME' && Math.random() < (dtSec / 18000)) {
      fac.hp = Math.max(40, fac.hp - 1);
    }
    if (fac.activeJob.remSec <= 0) {
      const done = fac.activeJob;
      const wh = WAREHOUSE.find(w => w.code === done.code);
      if (wh) wh.stock += done.qty;
      addC2Log(`[XUẤT XƯỞNG ${fac.code}] Hoàn tất +${done.qty} ${done.name} -> Nhập Tổng kho Trung ương.`);
      showToast(`Xuất xưởng ${fac.code}: +${done.qty} ${done.code} đã vào Tổng kho!`);
      fac.activeJob = fac.queue.length > 0 ? fac.queue.shift() : null;
      changed = true;
    }
  });
  if (changed && (SIM.activeView === 'factories' || SIM.activeView === 'logistics')) {
    renderFactoriesView();
    renderLogisticsTable();
  }
}

// ==================== 2. ĐIỀU PHỐI DÂY CHUYỀN VẬN TẢI (CONVOYS) ====================
function getDepotCoords(depotCode) {
  const b = BASES.find(x => x.code === depotCode);
  if (b) return { lat: b.lat, lng: b.lng, name: b.name };
  return { lat: 16.058, lng: 108.152, name: 'Tổng kho Hòa Khánh' };
}

async function dispatchLogisticsConvoy(opts) {
  const {
    originCode = 'DEPOT-HK',
    targetType = 'staging', // 'staging' | 'unit'
    targetId,
    cargoCode,
    qty = 8,
    troops = 0,
    mode = 'TRUCK',
    directiveId = null
  } = opts;

  const tm = TRANSPORT_MODES[mode] || TRANSPORT_MODES.TRUCK;
  const wx = getCurrentWeather();
  if (mode === 'HELI' && wx.airHazard) {
    showToast('Bão cấp 12+ — Cấm bay trực thăng Mi-17! Hãy dùng Đoàn xe tải đường bộ.');
    return false;
  }

  let destLat, destLng, destName;
  if (targetType === 'staging') {
    const sp = LOG_C2.stagingPoints.find(s => s.id === targetId);
    if (!sp) { showToast('Không tìm thấy Điểm Tập Kết đích!'); return false; }
    destLat = sp.lat; destLng = sp.lng; destName = sp.code;
  } else {
    const u = UNITS.find(x => x.id === targetId && x.hp > 0);
    if (!u) { showToast('Đơn vị tiền phương không còn hoạt động!'); return false; }
    destLat = u.lat; destLng = u.lng; destName = u.callsign;
  }

  // Kiểm tra hàng trong Tổng kho
  let wh = null;
  let actualQty = Math.max(0, Math.min(qty, tm.capacity));
  if (cargoCode && actualQty > 0) {
    wh = WAREHOUSE.find(w => w.code === cargoCode);
    if (!wh || wh.stock < actualQty) {
      showToast(`Tổng kho không đủ ${cargoCode} (cần ${actualQty}, hiện có ${wh ? wh.stock : 0}). Hãy sản xuất ở Xưởng hoặc đặt mua!`);
      return false;
    }
  }
  const actualTroops = Math.min(troops || 0, LOG_C2.reservistPool);
  if (actualQty === 0 && actualTroops === 0) {
    showToast('Chưa chọn hàng hóa hoặc quân bổ sung để vận chuyển!');
    return false;
  }

  if (SIM.budgetB < tm.costB) {
    showToast(`Cần ${tm.costB} Tỷ VNĐ chi phí vận hành ${tm.short}!`);
    return false;
  }

  // Trừ kho & ngân sách
  SIM.budgetB = Math.max(0, Math.round((SIM.budgetB - tm.costB) * 10) / 10);
  if (wh) wh.stock -= actualQty;
  if (actualTroops > 0) LOG_C2.reservistPool -= actualTroops;

  const orig = getDepotCoords(originCode);
  const convId = `CONV-${String(LOG_C2.nextConvoyId++).padStart(2, '0')}`;
  const convoy = {
    id: convId,
    originCode,
    originName: orig.name,
    targetType,
    targetId,
    targetName: destName,
    cargoCode: cargoCode || 'TROOPS',
    cargoName: wh ? wh.name : 'Quân dự bị bổ sung',
    qty: actualQty,
    troops: actualTroops,
    mode,
    speedKmh: tm.speedKmh,
    lat: orig.lat,
    lng: orig.lng,
    destLat,
    destLng,
    routeWaypoints: [[destLat, destLng]],
    hp: 100,
    directiveId,
    status: 'Đang hành quân giao hàng',
    stage: 'OUTBOUND'
  };

  // Tính tuyến đường bộ OSM thật nếu là xe tải
  if (mode === 'TRUCK' && typeof fetchOsmRoadRoute === 'function') {
    try {
      const r = await fetchOsmRoadRoute(orig.lat, orig.lng, destLat, destLng);
      if (r && Array.isArray(r.waypoints) && r.waypoints.length >= 2) {
        convoy.routeWaypoints = r.waypoints.slice(1);
        convoy.roadLabel = r.roadLabel || 'Trục QL1A / OSM';
      }
    } catch (_) {}
  }

  LOG_C2.convoys.push(convoy);
  if (directiveId) {
    const d = LOG_C2.directives.find(x => x.id === directiveId);
    if (d && d.status === 'OPEN') d.status = 'IN_TRANSIT';
  }

  if (typeof SFX !== 'undefined' && SFX.ping) SFX.ping();
  const cargoTxt = `${actualQty > 0 ? actualQty + ' ' + cargoCode : ''}${actualTroops > 0 ? (actualQty > 0 ? ' + ' : '') + actualTroops + ' quân bổ sung' : ''}`;
  addC2Log(`[VẬN TẢI ${convId}] Xuất phát (${tm.short}) từ ${originCode} -> ${destName}: ${cargoTxt}.`);
  showToast(`Đã điều ${convId} (${tm.short}) chở ${cargoTxt} đến ${destName}!`);
  updateBudgetUI();
  renderLogisticsC2All();
  renderConvoysOnMap();
  return true;
}

function fulfillDirectiveQuick(directiveId, mode = 'TRUCK') {
  const d = LOG_C2.directives.find(x => x.id === directiveId);
  if (!d || d.status === 'DONE' || d.status === 'FAILED') return;
  const needQty = Math.max(1, d.qty - (d.deliveredQty || 0));
  dispatchLogisticsConvoy({
    originCode: 'DEPOT-HK',
    targetType: d.targetType,
    targetId: d.targetId,
    cargoCode: d.code,
    qty: needQty,
    mode,
    directiveId: d.id
  });
}

function quickSupplyToUnit(unitId, mode = 'TRUCK') {
  const u = UNITS.find(x => x.id === unitId && x.hp > 0);
  if (!u) return;
  // Tự chọn loại hàng đơn vị đang thiếu nhất
  let code = 'LOG-FUEL';
  if (u.ammoPct <= u.fuelPct && u.ammoPct < 75) {
    if (u.code === 'SAM') code = 'SAM-48N6';
    else if (u.code === 'AIR') code = 'AIR-R77';
    else if (u.code === 'FFG' || u.code === 'SSK') code = 'SEA-KH35';
    else code = 'ART-152';
  } else if (u.hp < 75 || u.medPct < 60) {
    code = 'LOG-MED';
  }
  const wh = WAREHOUSE.find(w => w.code === code);
  const qty = Math.min(wh ? wh.stock : 0, code.startsWith('LOG') ? 8 : 4);
  if (qty <= 0) {
    showToast(`Tổng kho hết ${code}! Chuyển sang tab [FAC] Xưởng để sản xuất hoặc đặt mua.`);
    switchView('factories');
    return;
  }
  dispatchLogisticsConvoy({
    originCode: 'DEPOT-HK',
    targetType: 'unit',
    targetId: u.id,
    cargoCode: code,
    qty,
    troops: u.hp < 80 ? Math.min(60, LOG_C2.reservistPool) : 0,
    mode
  });
}

function tickConvoys(dtSec) {
  if (LOG_C2.convoys.length === 0) return;
  const wx = getCurrentWeather();
  const dtHrs = dtSec / 3600;
  let anyCompleted = false;

  for (let i = LOG_C2.convoys.length - 1; i >= 0; i--) {
    const c = LOG_C2.convoys[i];
    // Cập nhật tọa độ đích nếu đang giao cho đơn vị di động
    if (c.targetType === 'unit') {
      const u = UNITS.find(x => x.id === c.targetId && x.hp > 0);
      if (u && c.routeWaypoints.length === 1) {
        c.routeWaypoints[0] = [u.lat, u.lng];
        c.destLat = u.lat; c.destLng = u.lng;
      }
    }

    const wp = c.routeWaypoints[0];
    if (!wp) { LOG_C2.convoys.splice(i, 1); continue; }

    const wxMult = c.mode === 'HELI' ? (wx.airHazard ? 0.15 : wx.airSpd)
      : (c.mode === 'SHIP' ? wx.seaSpd : wx.landSpd);
    const stepKm = c.speedKmh * wxMult * dtHrs;
    const distKm = haversineKm(c.lat, c.lng, wp[0], wp[1]);

    if (distKm <= Math.max(0.25, stepKm)) {
      c.lat = wp[0];
      c.lng = wp[1];
      if (c.routeWaypoints.length > 1) {
        c.routeWaypoints.shift();
      } else {
        completeConvoyDelivery(c);
        LOG_C2.convoys.splice(i, 1);
        anyCompleted = true;
      }
    } else {
      const r = stepKm / distKm;
      c.lat += (wp[0] - c.lat) * r;
      c.lng += (wp[1] - c.lng) * r;
    }
  }

  if (anyCompleted) {
    renderLogisticsC2All();
    updateBudgetUI();
  }
}

function completeConvoyDelivery(c) {
  LOG_C2.convoysDelivered += 1;
  const bucket = warehouseCodeToSupplyBucket(c.cargoCode);

  if (c.targetType === 'staging') {
    const sp = LOG_C2.stagingPoints.find(s => s.id === c.targetId);
    if (sp) {
      if (c.qty > 0) sp.stock[bucket] = Math.min(300, (sp.stock[bucket] || 0) + c.qty * 3);
      if (c.troops > 0) sp.stock.troops = Math.min(1000, (sp.stock.troops || 0) + c.troops);
    }
  } else {
    const u = UNITS.find(x => x.id === c.targetId && x.hp > 0);
    if (u) {
      if (bucket === 'fuel') u.fuelPct = Math.min(100, u.fuelPct + 45);
      else if (bucket === 'med') { u.medPct = Math.min(100, u.medPct + 45); u.hp = Math.min(100, u.hp + 25); }
      else u.ammoPct = Math.min(100, u.ammoPct + 45);
      u.foodPct = Math.min(100, u.foodPct + 30);
      if (c.troops > 0) u.hp = Math.min(100, u.hp + 15);
    }
  }

  // Kiểm tra hoàn thành Chỉ thị
  let dirMsg = '';
  const matchDir = LOG_C2.directives.find(d =>
    (d.id === c.directiveId || (d.targetId === c.targetId && d.code === c.cargoCode))
    && (d.status === 'OPEN' || d.status === 'IN_TRANSIT')
  );
  if (matchDir) {
    matchDir.deliveredQty = (matchDir.deliveredQty || 0) + c.qty;
    if (matchDir.deliveredQty >= matchDir.qty) {
      matchDir.status = 'DONE';
      LOG_C2.directivesCompleted += 1;
      LOG_C2.trustPct = Math.min(100, LOG_C2.trustPct + 4);
      SIM.budgetB = Math.round((SIM.budgetB + matchDir.rewardBudgetB) * 10) / 10;
      dirMsg = ` — HOÀN THÀNH CHỈ THỊ ${matchDir.id} (+${matchDir.rewardBudgetB} Tỷ Ngân sách, +4% Tín nhiệm HQ)!`;
    }
  }

  addC2Log(`[GIAO HÀNG ${c.id}] Đã cập bến ${c.targetName} (+${c.qty} ${c.cargoCode}${c.troops ? ' +' + c.troops + ' quân' : ''})${dirMsg}`);
  showToast(`${c.id} đã giao hàng tại ${c.targetName}${dirMsg ? ' — Hoàn thành Chỉ thị!' : ''}`);
}

// ==================== 3. ĐIỂM TẬP KẾT TỰ CẤP HÀNG CHO ĐƠN VỊ TIỀN PHƯƠNG ====================
function tickStagingDistribution(dtSec) {
  LOG_C2.stagingFeedTimerSec += dtSec;
  if (LOG_C2.stagingFeedTimerSec < 600) return; // Mỗi 10 phút mô phỏng
  LOG_C2.stagingFeedTimerSec = 0;

  UNITS.forEach(u => {
    if (u.side !== 'friendly' || u.hp <= 0 || u.code === 'SUP') return;
    // Tìm Điểm Tập Kết gần nhất trong bán kính phục vụ
    let nearest = null, bestD = Infinity;
    LOG_C2.stagingPoints.forEach(sp => {
      const d = haversineKm(u.lat, u.lng, sp.lat, sp.lng);
      if (d <= sp.radiusKm && d < bestD) { bestD = d; nearest = sp; }
    });
    if (!nearest) return;

    if (u.fuelPct < 70 && nearest.stock.fuel >= 4) {
      nearest.stock.fuel -= 4;
      u.fuelPct = Math.min(100, u.fuelPct + 16);
    }
    const isMissileUnit = u.code === 'SAM' || u.code === 'AIR' || u.code === 'FFG' || u.code === 'SSK';
    if (u.ammoPct < 70) {
      if (isMissileUnit && nearest.stock.missiles >= 2) {
        nearest.stock.missiles -= 2;
        u.ammoPct = Math.min(100, u.ammoPct + 18);
      } else if (!isMissileUnit && nearest.stock.ammo >= 4) {
        nearest.stock.ammo -= 4;
        u.ammoPct = Math.min(100, u.ammoPct + 18);
      }
    }
    if ((u.hp < 85 || u.medPct < 70) && nearest.stock.med >= 3) {
      nearest.stock.med -= 3;
      u.medPct = Math.min(100, u.medPct + 18);
      u.hp = Math.min(100, u.hp + 6);
    }
  });
}

// ==================== 4. CHỈ THỊ TỰ ĐỘNG TỪ BỘ TƯ LỆNH NPC ====================
function tickDirectives(dtSec) {
  let changed = false;
  LOG_C2.directives.forEach(d => {
    if (d.status !== 'OPEN' && d.status !== 'IN_TRANSIT') return;
    d.deadlineSec -= dtSec;
    if (d.deadlineSec <= 0) {
      d.deadlineSec = 0;
      d.status = 'FAILED';
      LOG_C2.directivesFailed += 1;
      LOG_C2.trustPct = Math.max(0, LOG_C2.trustPct - 8);
      addC2Log(`[QUÁ HẠN CHỈ THỊ ${d.id}] Không kịp tiếp ứng ${d.itemName} cho ${d.targetName}! Tín nhiệm HQ giảm xuống ${LOG_C2.trustPct}%.`);
      showToast(`CẢNH BÁO: Quá hạn chỉ thị ${d.id} (-8% Tín nhiệm HQ)!`);
      changed = true;
    }
  });

  // Giữ lịch sử gọn (tối đa 12 chỉ thị gần nhất)
  if (LOG_C2.directives.length > 14) {
    LOG_C2.directives = LOG_C2.directives.filter(d => d.status === 'OPEN' || d.status === 'IN_TRANSIT')
      .concat(LOG_C2.directives.filter(d => d.status === 'DONE' || d.status === 'FAILED').slice(-5));
  }

  LOG_C2.directiveTimerSec -= dtSec;
  const openCnt = LOG_C2.directives.filter(d => d.status === 'OPEN' || d.status === 'IN_TRANSIT').length;
  if (LOG_C2.directiveTimerSec <= 0 && openCnt < 4) {
    LOG_C2.directiveTimerSec = 1800 + Math.floor(Math.random() * 1800); // 30-60 phút mô phỏng
    generateDynamicDirective();
    changed = true;
  }

  if (changed) renderLogisticsC2All();
}

function generateDynamicDirective() {
  const friendlyUnits = UNITS.filter(u => u.side === 'friendly' && u.hp > 0 && u.code !== 'SUP');
  // Ưu tiên đơn vị đang thiếu đạn / dầu / HP
  const needy = friendlyUnits
    .map(u => ({ u, score: (100 - u.ammoPct) * 1.2 + (100 - u.fuelPct) + (100 - u.hp) * 1.1 }))
    .sort((a, b) => b.score - a.score)[0];

  if (needy && needy.score > 45) {
    const u = needy.u;
    let code = 'LOG-FUEL', qty = 8, priority = 'CAO', reason = `${u.callsign} chỉ còn ${Math.round(u.fuelPct)}% nhiên liệu khi cơ động.`;
    if (u.ammoPct < 60) {
      if (u.code === 'SAM') { code = 'SAM-48N6'; qty = 4; }
      else if (u.code === 'AIR') { code = 'AIR-R77'; qty = 4; }
      else if (u.code === 'FFG' || u.code === 'SSK') { code = 'SEA-KH35'; qty = 4; }
      else { code = 'ART-152'; qty = 8; }
      priority = u.ammoPct < 35 ? 'KHẨN CẤP' : 'CAO';
      reason = `${u.callsign} đang giao tranh ác liệt, cơ số đạn giảm xuống ${Math.round(u.ammoPct)}%!`;
    } else if (u.hp < 70) {
      code = 'LOG-MED'; qty = 10; priority = 'KHẨN CẤP';
      reason = `${u.callsign} chịu tổn thất (${u.hp}% HP), cần gấp vật tư quân y & sửa chữa khí tài.`;
    }
    const wh = WAREHOUSE.find(w => w.code === code) || WAREHOUSE[0];
    // Tìm điểm tập kết gần đơn vị nhất
    let sp = LOG_C2.stagingPoints[0], bestD = Infinity;
    LOG_C2.stagingPoints.forEach(s => {
      const d = haversineKm(u.lat, u.lng, s.lat, s.lng);
      if (d < bestD) { bestD = d; sp = s; }
    });
    const id = `DIR-${String(LOG_C2.nextDirectiveId++).padStart(2, '0')}`;
    const deadline = priority === 'KHẨN CẤP' ? 4200 : 6600;
    LOG_C2.directives.unshift({
      id, priority,
      from: `BTL Tiền phương (${u.callsign})`,
      title: `Tiếp ứng gấp ${qty} ${wh.name} đến ${sp.code}`,
      reason,
      targetType: 'staging',
      targetId: sp.id,
      targetName: sp.code,
      code: wh.code,
      itemName: wh.name,
      qty,
      deliveredQty: 0,
      deadlineSec: deadline,
      totalDeadlineSec: deadline,
      rewardBudgetB: Math.max(40, Math.round(wh.unitCost * qty * 1.4)),
      status: 'OPEN'
    });
    if (typeof SFX !== 'undefined' && SFX.alert) SFX.alert();
    addC2Log(`[CHỈ THỊ MỚI ${id} — ${priority}] ${u.callsign} yêu cầu ${qty} ${wh.code} tại ${sp.code}!`);
    showToast(`CHỈ THỊ MỚI ${id}: Cần ${qty} ${wh.code} tại ${sp.code}!`);
    return;
  }

  // Nếu mặt trận ổn định, yêu cầu tích trữ điểm tập kết tồn kho thấp nhất
  const lowSp = [...LOG_C2.stagingPoints].sort((a, b) => (a.stock.ammo + a.stock.fuel) - (b.stock.ammo + b.stock.fuel))[0];
  if (!lowSp) return;
  const pickCodes = ['LOG-FUEL', 'ART-152', 'LOG-MED', 'INF-ATGM', 'SAM-48N6'];
  const code = pickCodes[Math.floor(Math.random() * pickCodes.length)];
  const wh = WAREHOUSE.find(w => w.code === code) || WAREHOUSE[0];
  const qty = code.startsWith('LOG') ? 10 : 5;
  const id = `DIR-${String(LOG_C2.nextDirectiveId++).padStart(2, '0')}`;
  LOG_C2.directives.unshift({
    id, priority: 'THƯỜNG',
    from: 'Bộ Tham mưu Hậu cần Chiến dịch',
    title: `Tăng cường dự trữ ${qty} ${wh.name} cho ${lowSp.code}`,
    reason: `Dự trữ tại ${lowSp.code} đang ở mức thấp, cần bổ sung sẵn sàng cho đợt tiến công sắp tới của NPC HQ.`,
    targetType: 'staging',
    targetId: lowSp.id,
    targetName: lowSp.code,
    code: wh.code,
    itemName: wh.name,
    qty,
    deliveredQty: 0,
    deadlineSec: 7800,
    totalDeadlineSec: 7800,
    rewardBudgetB: Math.max(45, Math.round(wh.unitCost * qty * 1.25)),
    status: 'OPEN'
  });
  addC2Log(`[CHỈ THỊ ${id}] Bổ sung dự trữ ${qty} ${wh.code} cho ${lowSp.code}.`);
}

function runLogisticsC2Engine(dtSec) {
  tickFactories(dtSec);
  tickConvoys(dtSec);
  tickStagingDistribution(dtSec);
  tickDirectives(dtSec);
  renderConvoysOnMap();
  updateLogisticsHeaderStrip();
}

// ==================== 5. VẼ XƯỞNG, ĐIỂM TẬP KẾT & ĐOÀN XE LÊN BẢN ĐỒ ====================
const logisticsMapMarkers = {};
function renderConvoysOnMap() {
  if (!map || !mapLoaded) return;
  const srcLine = map.getSource('logistics-routes');
  const srcPts = map.getSource('logistics-nodes');
  if (!srcLine || !srcPts) return;

  const lineFeats = [];
  const ptFeats = [];
  const activeIds = new Set();

  const upsertMarker = (id, lng, lat, html, onClick) => {
    activeIds.add(id);
    if (!logisticsMapMarkers[id]) {
      const el = document.createElement('div');
      el.className = 'log-node-pill';
      el.style.cssText = 'cursor:pointer;white-space:nowrap;font-family:"IBM Plex Mono",monospace;font-size:9.5px;font-weight:700;padding:1px 5px;border-radius:3px;background:rgba(10,13,18,0.88);border:1px solid rgba(148,185,79,0.55);color:#F8FAFC;box-shadow:0 1px 4px rgba(0,0,0,0.65);';
      el.innerHTML = html;
      if (onClick) el.addEventListener('click', (ev) => { ev.stopPropagation(); onClick(); });
      logisticsMapMarkers[id] = new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, -7] })
        .setLngLat([lng, lat])
        .addTo(map);
    } else {
      const m = logisticsMapMarkers[id];
      m.setLngLat([lng, lat]);
      const el = m.getElement();
      if (el.innerHTML !== html) el.innerHTML = html;
    }
  };

  // 1. Xưởng sản xuất
  LOG_C2.factories.forEach(f => {
    ptFeats.push({
      type: 'Feature',
      properties: { kind: 'factory', color: f.activeJob ? '#A7D15A' : '#94A3B8' },
      geometry: { type: 'Point', coordinates: [f.lng, f.lat] }
    });
    upsertMarker(f.id, f.lng, f.lat, `🏭 ${f.code}${f.activeJob ? ' ⚡' : ''}`, () => switchView('factories'));
  });

  // 2. Điểm Tập Kết Tiền Phương
  LOG_C2.stagingPoints.forEach(s => {
    ptFeats.push({
      type: 'Feature',
      properties: { kind: 'staging', color: '#38BDF8' },
      geometry: { type: 'Point', coordinates: [s.lng, s.lat] }
    });
    upsertMarker(s.id, s.lng, s.lat, `<span style="color:#7DD3FC">⛺ ${s.code}</span>`, () => switchView('logistics'));
  });

  // 3. Đoàn xe / Trực thăng / Tàu vận tải đang chạy
  LOG_C2.convoys.forEach(c => {
    const tm = TRANSPORT_MODES[c.mode] || TRANSPORT_MODES.TRUCK;
    const coords = [[c.lng, c.lat], ...c.routeWaypoints.map(w => [w[1], w[0]])];
    if (coords.length >= 2) {
      lineFeats.push({
        type: 'Feature',
        properties: { color: tm.color },
        geometry: { type: 'LineString', coordinates: coords }
      });
    }
    const ico = c.mode === 'HELI' ? '🚁' : (c.mode === 'SHIP' ? '🚢' : '🚚');
    ptFeats.push({
      type: 'Feature',
      properties: { kind: 'convoy', color: tm.color },
      geometry: { type: 'Point', coordinates: [c.lng, c.lat] }
    });
    upsertMarker(c.id, c.lng, c.lat, `<span style="color:${tm.color}">${ico} ${c.id}→${c.targetName}</span>`, () => switchView('logistics'));
  });

  Object.keys(logisticsMapMarkers).forEach(id => {
    if (!activeIds.has(id)) {
      logisticsMapMarkers[id].remove();
      delete logisticsMapMarkers[id];
    }
  });

  srcLine.setData({ type: 'FeatureCollection', features: lineFeats });
  srcPts.setData({ type: 'FeatureCollection', features: ptFeats });
}

// ==================== 6. GIAO DIỆN [FAC] XƯỞNG & [LOG] ĐIỀU PHỐI VẬN TẢI ====================
function updateLogisticsHeaderStrip() {
  const openDirs = LOG_C2.directives.filter(d => d.status === 'OPEN' || d.status === 'IN_TRANSIT').length;
  const elTrust = document.getElementById('ls-trust-val');
  const elDir = document.getElementById('ls-dir-val');
  const elConv = document.getElementById('ls-conv-val');
  const badge = document.getElementById('dir-badge-cnt');
  if (elTrust) {
    elTrust.textContent = `${LOG_C2.trustPct}%`;
    elTrust.style.color = LOG_C2.trustPct >= 70 ? '#A7D15A' : (LOG_C2.trustPct >= 45 ? '#FBBF24' : '#EF4444');
  }
  if (elDir) elDir.textContent = `${openDirs}`;
  if (elConv) elConv.textContent = `${LOG_C2.convoys.length}`;
  if (badge) badge.textContent = `${openDirs}`;
}

function renderFactoriesView() {
  const grid = document.getElementById('factories-grid');
  if (!grid) return;
  const resEl = document.getElementById('fac-reservist-cnt');
  if (resEl) resEl.textContent = LOG_C2.reservistPool.toLocaleString('vi-VN');

  grid.innerHTML = LOG_C2.factories.map(f => {
    const job = f.activeJob;
    const pct = job ? Math.min(100, Math.round(((job.totalSec - job.remSec) / Math.max(1, job.totalSec)) * 100)) : 0;
    return `
      <div class="tac-card p-3 flex flex-col gap-2">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <div class="mono text-xs font-bold text-[#A7D15A] truncate">🏭 ${f.name}</div>
            <div class="mono text-[9.5px] text-slate-400">${f.province} • HP: <strong class="${f.hp >= 70 ? 'text-[#A7D15A]' : 'text-red-400'}">${f.hp}%</strong> • Hàng chờ: ${f.queue.length} lô</div>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <button onclick="toggleFactoryShift('${f.id}')" class="r-chip ${f.shift === 'OVERTIME' ? 'warn' : ''}" title="Tăng ca 3 ca tăng tốc 1.75x (+35% chi phí)">
              ${f.shift === 'OVERTIME' ? '⚡ 3 CA (1.75x)' : '⏱ CA THƯỜNG'}
            </button>
            ${f.hp < 100 ? `<button onclick="repairFactory('${f.id}')" class="r-chip active">🔧 SỬA</button>` : ''}
          </div>
        </div>

        <div class="bg-[#0D1015] border border-[#23272F] rounded-[3px] p-2">
          ${job ? `
            <div class="flex items-center justify-between mono text-[10px]">
              <span class="text-slate-200 font-bold truncate">Đang SX: +${job.qty} ${job.code}</span>
              <span class="text-[#A7D15A]">${pct}% • ETA ${formatDuration(job.remSec)}</span>
            </div>
            <div class="w-full h-1.5 bg-[#1B1F27] rounded-full overflow-hidden mt-1.5">
              <div class="h-full bg-[#94B94F]" style="width:${pct}%"></div>
            </div>
          ` : `<div class="mono text-[10px] text-slate-500">Dây chuyền đang rảnh — chọn mặt hàng bên dưới để sản xuất</div>`}
        </div>

        <div class="space-y-1.5">
          ${f.recipes.map(r => {
            const wh = WAREHOUSE.find(w => w.code === r.code);
            const cost = f.shift === 'OVERTIME' ? Math.round(r.costB * 1.35 * 10) / 10 : r.costB;
            return `
              <div class="flex items-center justify-between gap-2 px-2 py-1.5 bg-[#13161C] border border-[#23272F] rounded-[3px]">
                <div class="min-w-0">
                  <div class="text-[11px] font-semibold text-slate-200 truncate">${r.name}</div>
                  <div class="mono text-[9.5px] text-slate-400">Lô +${r.qty} • Kho: <strong class="text-white">${wh ? wh.stock : 0}</strong> • TG: ${Math.round(r.buildSec / 60)}p</div>
                </div>
                <button onclick="queueFactoryProduction('${f.id}','${r.code}')" class="r-chip active shrink-0">SX (-${cost}T)</button>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }).join('');
}

function renderDispatchView() {
  // 1. Danh sách Chỉ thị từ Bộ Tư lệnh
  const dirBox = document.getElementById('directives-list');
  if (dirBox) {
    const active = LOG_C2.directives.filter(d => d.status === 'OPEN' || d.status === 'IN_TRANSIT');
    const history = LOG_C2.directives.filter(d => d.status === 'DONE' || d.status === 'FAILED').slice(0, 4);
    if (active.length === 0) {
      dirBox.innerHTML = `<div class="p-4 text-center mono text-[11px] text-slate-500">Hiện chưa có Chỉ thị khẩn mới từ Bộ Tư lệnh Tiền phương.</div>`;
    } else {
      dirBox.innerHTML = active.map(d => {
        const wh = WAREHOUSE.find(w => w.code === d.code);
        const stock = wh ? wh.stock : 0;
        const priCls = d.priority === 'KHẨN CẤP' ? 'border-red-500/70 bg-red-950/20' : (d.priority === 'CAO' ? 'border-amber-500/60 bg-amber-950/15' : 'border-[#23272F] bg-[#12151B]');
        return `
          <div class="border ${priCls} rounded-[3px] p-2.5 space-y-1.5">
            <div class="flex items-center justify-between gap-2 mono text-[10px]">
              <span class="font-bold ${d.priority === 'KHẨN CẤP' ? 'text-red-400' : 'text-amber-300'}">[${d.id}] ${d.priority} • ${d.from}</span>
              <span class="text-slate-300">Hạn: <strong>${formatDuration(d.deadlineSec)}</strong></span>
            </div>
            <div class="text-[11.5px] font-bold text-white">${d.title}</div>
            <div class="text-[10.5px] text-slate-400">${d.reason}</div>
            <div class="flex flex-wrap items-center justify-between gap-2 pt-1 mono text-[10px]">
              <span class="text-slate-300">Cần: <strong class="text-[#A7D15A]">${d.qty} ${d.code}</strong> (Kho: <strong class="${stock >= d.qty ? 'text-white' : 'text-red-400'}">${stock}</strong>) • Thưởng: +${d.rewardBudgetB} Tỷ</span>
              <div class="flex items-center gap-1">
                ${d.status === 'IN_TRANSIT' ? `<span class="px-1.5 py-0.5 bg-sky-500/20 text-sky-300 border border-sky-500/40 rounded-[2px]">🚚 ĐANG GIAO</span>` : ''}
                <button onclick="fulfillDirectiveQuick('${d.id}','TRUCK')" class="r-chip active">🚚 ĐIỀU XE TẢI</button>
                <button onclick="fulfillDirectiveQuick('${d.id}','HELI')" class="r-chip warn">🚁 MI-17 GẤP</button>
              </div>
            </div>
          </div>
        `;
      }).join('') + (history.length ? `
        <div class="pt-2 border-t border-[#23272F] space-y-1">
          <div class="mono text-[9.5px] text-slate-500 uppercase">Lịch sử Chỉ thị gần nhất</div>
          ${history.map(h => `
            <div class="flex items-center justify-between mono text-[10px] px-2 py-1 bg-[#0E1015] rounded-[2px]">
              <span class="truncate text-slate-400">[${h.id}] ${h.title}</span>
              <span class="${h.status === 'DONE' ? 'text-[#A7D15A]' : 'text-red-400'} font-bold shrink-0">${h.status === 'DONE' ? '✓ HOÀN THÀNH' : '✕ QUÁ HẠN'}</span>
            </div>
          `).join('')}
        </div>
      ` : '');
    }
  }

  // 2. Bảng Điểm Tập Kết Tiền Phương
  const spBox = document.getElementById('staging-points-list');
  if (spBox) {
    spBox.innerHTML = LOG_C2.stagingPoints.map(s => `
      <div class="border border-[#23272F] bg-[#12151B] rounded-[3px] p-2 space-y-1">
        <div class="flex items-center justify-between mono text-[10.5px]">
          <span class="font-bold text-sky-300">⛺ ${s.code}</span>
          <button onclick="switchView('map'); panMapTo(${s.lat}, ${s.lng})" class="text-[9.5px] text-slate-400 hover:text-white">📍 XEM</button>
        </div>
        <div class="text-[10px] text-slate-400 truncate">${s.name}</div>
        <div class="grid grid-cols-5 gap-1 mono text-[9.5px] text-center pt-1">
          <div class="bg-[#0B0D11] p-1 rounded-[2px]"><div class="text-slate-500">ĐẠN</div><strong class="${s.stock.ammo < 20 ? 'text-red-400' : 'text-white'}">${s.stock.ammo}</strong></div>
          <div class="bg-[#0B0D11] p-1 rounded-[2px]"><div class="text-slate-500">DẦU</div><strong class="${s.stock.fuel < 20 ? 'text-red-400' : 'text-amber-300'}">${s.stock.fuel}</strong></div>
          <div class="bg-[#0B0D11] p-1 rounded-[2px]"><div class="text-slate-500">T.LỬA</div><strong class="${s.stock.missiles < 5 ? 'text-red-400' : 'text-sky-300'}">${s.stock.missiles}</strong></div>
          <div class="bg-[#0B0D11] p-1 rounded-[2px]"><div class="text-slate-500">QUÂN Y</div><strong class="text-[#A7D15A]">${s.stock.med}</strong></div>
          <div class="bg-[#0B0D11] p-1 rounded-[2px]"><div class="text-slate-500">QUÂN</div><strong class="text-teal-300">${s.stock.troops}</strong></div>
        </div>
      </div>
    `).join('');
  }

  // 3. Danh sách Đoàn xe / Chuyến vận tải đang di chuyển
  const convBox = document.getElementById('active-convoys-list');
  if (convBox) {
    if (LOG_C2.convoys.length === 0) {
      convBox.innerHTML = `<div class="p-3 text-center mono text-[10px] text-slate-500">Không có đoàn vận tải nào đang trên đường.</div>`;
    } else {
      convBox.innerHTML = LOG_C2.convoys.map(c => {
        const dist = haversineKm(c.lat, c.lng, c.destLat, c.destLng);
        const etaSec = (dist / Math.max(10, c.speedKmh)) * 3600;
        const ico = c.mode === 'HELI' ? '🚁' : (c.mode === 'SHIP' ? '🚢' : '🚚');
        return `
          <div class="border border-[#23272F] bg-[#12151B] rounded-[3px] p-2 mono text-[10px] space-y-0.5 cursor-pointer hover:border-[#94B94F]" onclick="switchView('map'); panMapTo(${c.lat}, ${c.lng})">
            <div class="flex items-center justify-between">
              <span class="font-bold text-amber-300">${ico} ${c.id} → ${c.targetName}</span>
              <span class="text-[#A7D15A]">ETA ${formatDuration(etaSec)}</span>
            </div>
            <div class="text-slate-300">Hàng: ${c.qty} ${c.cargoCode}${c.troops ? ` + ${c.troops} quân` : ''} • Còn ${dist.toFixed(1)} km</div>
          </div>
        `;
      }).join('');
    }
  }

  // 4. Populate custom dispatch dropdowns if needed
  const selTarget = document.getElementById('disp-target-select');
  if (selTarget && selTarget.options.length === 0) {
    refreshDispatchDropdowns();
  }
}

function refreshDispatchDropdowns() {
  const selTarget = document.getElementById('disp-target-select');
  const selCargo = document.getElementById('disp-cargo-select');
  if (selTarget) {
    const spOpts = LOG_C2.stagingPoints.map(s => `<option value="staging:${s.id}">⛺ ${s.code} — ${s.name}</option>`).join('');
    const unitOpts = UNITS.filter(u => u.side === 'friendly' && u.hp > 0 && u.code !== 'SUP')
      .map(u => `<option value="unit:${u.id}">🎯 ${u.callsign} (${u.code} • Đạn ${Math.round(u.ammoPct)}% / Dầu ${Math.round(u.fuelPct)}%)</option>`).join('');
    selTarget.innerHTML = `<optgroup label="Điểm Tập Kết Tiền Phương">${spOpts}</optgroup><optgroup label="Đơn vị Tiền phương (Giao trực tiếp)">${unitOpts}</optgroup>`;
  }
  if (selCargo) {
    selCargo.innerHTML = WAREHOUSE.map(w => `<option value="${w.code}">${w.code} — ${w.name} (Kho: ${w.stock})</option>`).join('');
  }
}

function submitCustomConvoyForm() {
  const targetVal = document.getElementById('disp-target-select')?.value || '';
  const cargoCode = document.getElementById('disp-cargo-select')?.value || 'LOG-FUEL';
  const qty = parseInt(document.getElementById('disp-qty-input')?.value || '8', 10) || 8;
  const troops = parseInt(document.getElementById('disp-troops-input')?.value || '0', 10) || 0;
  const mode = document.getElementById('disp-mode-select')?.value || 'TRUCK';
  const [targetType, targetId] = targetVal.split(':');
  if (!targetId) { showToast('Hãy chọn Điểm Tập Kết hoặc Đơn vị đích!'); return; }
  dispatchLogisticsConvoy({ originCode: 'DEPOT-HK', targetType, targetId, cargoCode, qty, troops, mode });
}

function renderLogisticsC2All() {
  updateLogisticsHeaderStrip();
  renderFactoriesView();
  renderDispatchView();
  refreshDispatchDropdowns();
}
