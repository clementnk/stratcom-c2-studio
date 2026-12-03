// STRATCOM LOGISTICS C2 — 12-logistics-c2.js (v11.0 Full Logistics & Defense Industry)
// 1. Raw Materials -> Finished Goods Chain + Sea Blockade Impact
// 2. 3 Regional Depots (KHO-BAC, KHO-TRUNG, KHO-NAM) + Inter-Regional Rail/Sea/Road Logistics
// 3. North-South Military Railway (TRAIN) + 3 Railway Bridges + Engineer Repair
// 4. Auto-Restock Recurring Supply Lines
// 5. Enemy Logistics Raids + Convoy Protection (STANDARD / NIGHT_CAMO / ESCORT)
// 6. Dynamic Situation-Dependent Reservist Pool

const LOG_C2 = {
  trustPct: 85,
  directivesCompleted: 0,
  directivesFailed: 0,
  convoysDelivered: 0,
  convoysLost: 0,
  reservistPool: 420,
  reservistStatusNote: 'Động viên ổn định theo kiểm soát địa bàn',
  reservistTickSec: 0,
  blockadePct: 15,
  nextDirectiveId: 1,
  nextConvoyId: 1,
  nextAutoRouteId: 1,
  directiveTimerSec: 90,
  stagingFeedTimerSec: 0,
  raidTimerSec: 1800,
  selectedDepotTab: 'KHO-TRUNG',
  rawMaterials: {},
  rawShipments: [],
  depots: {},
  factories: [],
  stagingPoints: [],
  railBridges: [],
  directives: [],
  convoys: [],
  autoRoutes: []
};

const RAW_MATERIAL_DEFS = [
  { code: 'RAW-STEEL', name: 'Thép hợp kim & Kim loại',  unit: 'tấn', baseCostB: 0.45, initStock: 160, etaSec: 2400 },
  { code: 'RAW-CHEM',  name: 'Thuốc phóng & Hóa chất nổ', unit: 'tấn', baseCostB: 0.60, initStock: 130, etaSec: 2700 },
  { code: 'RAW-CHIP',  name: 'Chip & Linh kiện Điện tử',  unit: 'bộ',  baseCostB: 1.40, initStock: 55,  etaSec: 4200 },
  { code: 'RAW-CRUDE', name: 'Dầu thô Chiến lược',        unit: 'lô',  baseCostB: 0.50, initStock: 140, etaSec: 3000 }
];

const REGIONAL_DEPOT_DEFS = [
  { id: 'KHO-BAC',   code: 'KHO BẮC',   name: 'Tổng kho Miền Bắc (Hà Nội / Hải Phòng)', lat: 21.028, lng: 105.840, railIdx: 0 },
  { id: 'KHO-TRUNG', code: 'KHO TRUNG', name: 'Tổng kho Miền Trung (Hòa Khánh - ĐN)',   lat: 16.058, lng: 108.152, railIdx: 7 },
  { id: 'KHO-NAM',   code: 'KHO NAM',   name: 'Tổng kho Miền Nam (Biên Hòa - Cát Lái)', lat: 10.957, lng: 106.842, railIdx: 15 }
];

const RAIL_CORRIDOR_PTS = [
  [21.03, 105.84], [20.25, 105.97], [19.81, 105.78], [18.68, 105.68],
  [17.47, 106.62], [16.82, 107.10], [16.46, 107.59], [16.06, 108.15],
  [15.57, 108.47], [15.12, 108.79], [13.78, 109.22], [13.10, 109.32],
  [12.24, 109.19], [11.56, 108.99], [10.93, 108.10], [10.96, 106.84]
];

const RAIL_BRIDGE_TEMPLATES = [
  { id: 'RBRG-HR', name: 'Cầu ĐS Hàm Rồng (Thanh Hóa)', corridor: 'NORTH_CENTRAL', lat: 19.84, lng: 105.79, hp: 100, repairing: false, repairRemSec: 0 },
  { id: 'RBRG-BH', name: 'Cầu ĐS Bạch Hổ (TP. Huế)',    corridor: 'NORTH_CENTRAL', lat: 16.46, lng: 107.58, hp: 100, repairing: false, repairRemSec: 0 },
  { id: 'RBRG-KL', name: 'Cầu ĐS Kỳ Lam (Quảng Nam)',   corridor: 'SOUTH_CENTRAL', lat: 15.84, lng: 108.25, hp: 100, repairing: false, repairRemSec: 0 }
];

const FACTORY_TEMPLATES = [
  {
    id: 'FAC-Z111', code: 'Z111', name: 'Nhà máy Z111 (Vũ khí & Đạn Bộ binh)',
    province: 'Thanh Hóa', depotId: 'KHO-BAC', lat: 19.81, lng: 105.78, hp: 100, shift: 'NORMAL', workers: 30, repairing: false,
    recipes: [
      { code: 'INF-STV',  name: 'Cơ số Súng & Đạn STV',     qty: 40, costB: 8,  buildSec: 2400, mats: { 'RAW-STEEL': 10, 'RAW-CHEM': 6 } },
      { code: 'INF-ATGM', name: 'Tổ hợp Chống tăng ATGM',   qty: 6,  costB: 6,  buildSec: 3600, mats: { 'RAW-STEEL': 6,  'RAW-CHEM': 8, 'RAW-CHIP': 2 } }
    ]
  },
  {
    id: 'FAC-Z113', code: 'Z113', name: 'Nhà máy Z113 (Đạn Pháo & Thuốc nổ)',
    province: 'Phú Thọ', depotId: 'KHO-BAC', lat: 21.32, lng: 105.40, hp: 100, shift: 'NORMAL', workers: 30, repairing: false,
    recipes: [
      { code: 'ART-152',  name: 'Cơ số Đạn Pháo 152mm',     qty: 10, costB: 16, buildSec: 3000, mats: { 'RAW-STEEL': 12, 'RAW-CHEM': 14 } }
    ]
  },
  {
    id: 'FAC-Z131', code: 'Z131', name: 'Nhà máy A31 / Z131 (Tên lửa PK & Không quân)',
    province: 'Hà Nội', depotId: 'KHO-BAC', lat: 21.08, lng: 105.84, hp: 100, shift: 'NORMAL', workers: 30, repairing: false,
    recipes: [
      { code: 'SAM-48N6', name: 'Đạn Tên lửa S-300 48N6E2', qty: 4,  costB: 45, buildSec: 5400, mats: { 'RAW-STEEL': 8,  'RAW-CHEM': 10, 'RAW-CHIP': 8 } },
      { code: 'AIR-R77',  name: 'Tên lửa Đối không R-77',   qty: 6,  costB: 40, buildSec: 4500, mats: { 'RAW-STEEL': 6,  'RAW-CHEM': 8,  'RAW-CHIP': 6 } },
      { code: 'AIR-KH31', name: 'Tên lửa Diệt hạm Kh-31A',  qty: 4,  costB: 44, buildSec: 5000, mats: { 'RAW-STEEL': 8,  'RAW-CHEM': 10, 'RAW-CHIP': 7 } }
    ]
  },
  {
    id: 'FAC-X55', code: 'X55', name: 'Xưởng Z153 / X55 (Thiết giáp & Hải quân)',
    province: 'Đà Nẵng', depotId: 'KHO-TRUNG', lat: 16.06, lng: 108.13, hp: 100, shift: 'NORMAL', workers: 30, repairing: false,
    recipes: [
      { code: 'ARM-BMP',  name: 'Xe BMP-2 & Phụ tùng Tăng', qty: 2,  costB: 38, buildSec: 5400, mats: { 'RAW-STEEL': 18, 'RAW-CHIP': 4 } },
      { code: 'SEA-KH35', name: 'Tên lửa Chống hạm Kh-35',  qty: 4,  costB: 36, buildSec: 4800, mats: { 'RAW-STEEL': 8,  'RAW-CHEM': 8, 'RAW-CHIP': 6 } }
    ]
  },
  {
    id: 'FAC-DQ', code: 'DUNG QUẤT', name: 'Lọc dầu Dung Quất (Nhiên liệu Quân sự)',
    province: 'Quảng Ngãi', depotId: 'KHO-TRUNG', lat: 15.38, lng: 108.81, hp: 100, shift: 'NORMAL', workers: 30, repairing: false,
    recipes: [
      { code: 'LOG-FUEL', name: 'Bồn Nhiên liệu Diesel / Jet A-1', qty: 18, costB: 6, buildSec: 1800, mats: { 'RAW-CRUDE': 14 } }
    ]
  },
  {
    id: 'FAC-MED', code: 'QY-175', name: 'Xưởng Dược & Quân y Dã chiến',
    province: 'Đà Nẵng', depotId: 'KHO-TRUNG', lat: 16.01, lng: 108.19, hp: 100, shift: 'NORMAL', workers: 30, repairing: false,
    recipes: [
      { code: 'LOG-MED',  name: 'Cơ số Vật tư Quân y & Sửa chữa', qty: 20, costB: 5, buildSec: 1800, mats: { 'RAW-CHEM': 4, 'RAW-CRUDE': 4 } }
    ]
  }
];

const STAGING_TEMPLATES = [
  { id: 'FOB-HV', code: 'TK-HÒA VANG',   name: 'Tập kết Hòa Vang (Tuyến Đà Nẵng)',       lat: 15.985, lng: 108.145, radiusKm: 45, stock: { ammo: 60, fuel: 65, med: 55, missiles: 12, troops: 140 } },
  { id: 'FOB-ST', code: 'TK-TIÊN SA',    name: 'Tập kết Cảng Tiên Sa (Hải quân & PK)',   lat: 16.122, lng: 108.221, radiusKm: 55, stock: { ammo: 50, fuel: 70, med: 45, missiles: 16, troops: 100 } },
  { id: 'FOB-QT', code: 'TK-ĐÔNG HÀ',    name: 'Tập kết Bắc Miền Trung (Quảng Trị-Huế)', lat: 16.460, lng: 107.590, radiusKm: 75, stock: { ammo: 45, fuel: 50, med: 40, missiles: 8,  troops: 110 } },
  { id: 'FOB-QN', code: 'TK-QUẢNG NGÃI', name: 'Tập kết Nam Miền Trung (Tam Kỳ-Chu Lai)',lat: 15.573, lng: 108.474, radiusKm: 75, stock: { ammo: 40, fuel: 55, med: 40, missiles: 8,  troops: 90 } }
];

const TRANSPORT_MODES = {
  TRUCK: { id: 'TRUCK', label: '🚚 Xe tải Kamaz (Đường bộ OSM)', short: 'XE TẢI',     speedKmh: 54,  capacity: 30, costB: 1.2, crews: 1, color: '#F59E0B' },
  TRAIN: { id: 'TRAIN', label: '🚂 Tàu hỏa Quân sự (ĐS Bắc–Nam)', short: 'TÀU HỎA',    speedKmh: 68,  capacity: 90, costB: 1.5, crews: 2, color: '#A78BFA' },
  HELI:  { id: 'HELI',  label: '🚁 Trực thăng Mi-17 (Khẩn cấp)',  short: 'TRỰC THĂNG', speedKmh: 240, capacity: 12, costB: 5.5, crews: 1, color: '#38BDF8' },
  SHIP:  { id: 'SHIP',  label: '🚢 Tàu Vận tải Ven bờ (Biển)',    short: 'TÀU BIỂN',   speedKmh: 38,  capacity: 60, costB: 2.6, crews: 1, color: '#2DD4BF' }
};

const PROTECTION_MODES = {
  STANDARD:   { id: 'STANDARD',   label: 'Chuẩn (100% tốc độ)',         speedMult: 1.00, extraCostB: 0,   raidRiskMult: 1.00, dmgMult: 1.00 },
  NIGHT_CAMO: { id: 'NIGHT_CAMO', label: 'Ngụy trang / Chạy đêm (+1T)', speedMult: 0.72, extraCostB: 1.0, raidRiskMult: 0.28, dmgMult: 0.70 },
  ESCORT:     { id: 'ESCORT',     label: 'Hộ tống PK / HQ (+4.5T)',     speedMult: 0.95, extraCostB: 4.5, raidRiskMult: 0.45, dmgMult: 0.18 }
};

function warehouseCodeToSupplyBucket(code) {
  if (code === 'LOG-FUEL') return 'fuel';
  if (code === 'LOG-MED') return 'med';
  if (code === 'SAM-48N6' || code === 'AIR-R77' || code === 'AIR-KH31' || code === 'SEA-KH35') return 'missiles';
  return 'ammo';
}

function syncWarehouseTotalsFromDepots() {
  WAREHOUSE.forEach(w => {
    let sum = 0;
    Object.values(LOG_C2.depots).forEach(d => { sum += (d.stock[w.code] || 0); });
    w.stock = sum;
  });
}

function getDepotStock(depotId, code) {
  const d = LOG_C2.depots[depotId];
  return d ? (d.stock[code] || 0) : 0;
}

function addDepotStock(depotId, code, qty) {
  const d = LOG_C2.depots[depotId] || LOG_C2.depots['KHO-TRUNG'];
  if (!d) return;
  d.stock[code] = Math.max(0, (d.stock[code] || 0) + qty);
  syncWarehouseTotalsFromDepots();
}

function initLogisticsC2() {
  LOG_C2.trustPct = 85;
  LOG_C2.directivesCompleted = 0;
  LOG_C2.directivesFailed = 0;
  LOG_C2.convoysDelivered = 0;
  LOG_C2.convoysLost = 0;
  LOG_C2.reservistPool = 420;
  LOG_C2.reservistStatusNote = 'Động viên ổn định theo kiểm soát địa bàn';
  LOG_C2.reservistTickSec = 0;
  LOG_C2.blockadePct = 15;
  LOG_C2.nextDirectiveId = 1;
  LOG_C2.nextConvoyId = 1;
  LOG_C2.nextAutoRouteId = 1;
  LOG_C2.directiveTimerSec = 90;
  LOG_C2.stagingFeedTimerSec = 0;
  LOG_C2.raidTimerSec = 1800;

  // Khởi tạo Nguyên liệu thô
  LOG_C2.rawMaterials = {};
  RAW_MATERIAL_DEFS.forEach(r => { LOG_C2.rawMaterials[r.code] = { ...r, stock: r.initStock }; });
  LOG_C2.rawShipments = [];

  // Chia đều tồn kho ban đầu vào 3 Tổng kho Miền (Bắc 35% - Trung 40% - Nam 25%)
  LOG_C2.depots = {};
  REGIONAL_DEPOT_DEFS.forEach(def => {
    LOG_C2.depots[def.id] = { ...def, stock: {} };
  });
  WAREHOUSE.forEach(w => {
    const b = Math.floor(w.stock * 0.35);
    const t = Math.floor(w.stock * 0.40);
    const n = Math.max(0, w.stock - b - t);
    LOG_C2.depots['KHO-BAC'].stock[w.code] = b;
    LOG_C2.depots['KHO-TRUNG'].stock[w.code] = t;
    LOG_C2.depots['KHO-NAM'].stock[w.code] = n;
  });
  syncWarehouseTotalsFromDepots();

  LOG_C2.factories = FACTORY_TEMPLATES.map(f => ({
    ...f,
    recipes: f.recipes.map(r => ({ ...r, mats: { ...r.mats } })),
    queue: [],
    activeJob: null
  }));
  LOG_C2.stagingPoints = STAGING_TEMPLATES.map(s => ({ ...s, stock: { ...s.stock } }));
  LOG_C2.railBridges = RAIL_BRIDGE_TEMPLATES.map(b => ({ ...b }));
  LOG_C2.directives = [];
  LOG_C2.convoys = [];
  LOG_C2.autoRoutes = [
    {
      id: 'AUTO-01', enabled: true,
      originDepot: 'KHO-TRUNG', targetType: 'staging', targetId: 'FOB-HV', targetName: 'TK-HÒA VANG',
      cargoCode: 'LOG-FUEL', qty: 8, mode: 'TRUCK', protection: 'STANDARD',
      intervalSec: 7200, remSec: 3600, thresholdPct: 45
    }
  ];

  if (typeof initLogisticsHR === 'function') initLogisticsHR();
  issueInitialDirectives();
  renderLogisticsC2All();
}

function issueInitialDirectives() {
  LOG_C2.directives.push({
    id: `DIR-${String(LOG_C2.nextDirectiveId++).padStart(2, '0')}`,
    priority: 'KHẨN CẤP',
    from: 'BCH Sư đoàn 305 (Tiền phương)',
    title: 'Tiếp ứng Nhiên liệu cho Điểm Tập Kết Hòa Vang',
    reason: 'Các tiểu đoàn bộ binh & tăng thiết giáp đang cơ động chốt chặn hướng QL14B.',
    targetType: 'staging', targetId: 'FOB-HV', targetName: 'TK-HÒA VANG',
    code: 'LOG-FUEL', itemName: 'Bồn nhiên liệu Quân sự (10.000L)',
    qty: 10, deliveredQty: 0, deadlineSec: 5400, totalDeadlineSec: 5400, rewardBudgetB: 65, status: 'OPEN'
  });
  LOG_C2.directives.push({
    id: `DIR-${String(LOG_C2.nextDirectiveId++).padStart(2, '0')}`,
    priority: 'CAO',
    from: 'Bộ Tư lệnh Phòng không - Hải quân',
    title: 'Bổ sung Tên lửa S-300 cho cụm Tiên Sa',
    reason: 'Radar cảnh giới phát hiện biên đội tiêm kích & khu trục địch áp sát Sơn Trà.',
    targetType: 'staging', targetId: 'FOB-ST', targetName: 'TK-TIÊN SA',
    code: 'SAM-48N6', itemName: 'Đạn tên lửa S-300 48N6E2',
    qty: 4, deliveredQty: 0, deadlineSec: 7200, totalDeadlineSec: 7200, rewardBudgetB: 140, status: 'OPEN'
  });
}

// ==================== 1. PHONG TỎA BIỂN & NHẬP NGUYÊN LIỆU THÔ ====================
function computeBlockadeMetrics() {
  const hostiles = UNITS.filter(u => u.side === 'hostile' && u.hp > 0);
  let threat = 0;
  hostiles.forEach(h => {
    if (h.domain === 'sea' || h.domain === 'sub') threat += 26;
    else if (h.domain === 'air') threat += 18;
    else threat += 8;
  });
  LOG_C2.blockadePct = Math.min(95, Math.max(0, threat));
  const disc = typeof getImportDiscountMult === 'function' ? getImportDiscountMult() : 1.0;
  return {
    pct: LOG_C2.blockadePct,
    priceMult: +((1 + (LOG_C2.blockadePct / 100) * 1.15) * disc).toFixed(2),
    etaMult: +(1 + (LOG_C2.blockadePct / 100) * 1.25).toFixed(2)
  };
}

function orderRawMaterial(code, qty = 40) {
  const mat = LOG_C2.rawMaterials[code];
  if (!mat) return;
  const blk = computeBlockadeMetrics();
  const cost = Math.round(mat.baseCostB * qty * blk.priceMult * 10) / 10;
  if (SIM.budgetB < cost) {
    showToast(`Cần ${cost} Tỷ VNĐ để nhập ${qty} ${mat.unit} ${mat.name} (Phong tỏa ${blk.pct}% làm tăng giá x${blk.priceMult})!`);
    return;
  }
  SIM.budgetB = Math.max(0, Math.round((SIM.budgetB - cost) * 10) / 10);
  const eta = Math.round(mat.etaSec * blk.etaMult);
  LOG_C2.rawShipments.push({ id: `RAW-${Math.floor(100 + Math.random() * 899)}`, code, name: mat.name, qty, etaSec: eta });
  addC2Log(`[NHẬP NGUYÊN LIỆU] Đặt +${qty} ${mat.unit} ${mat.name} (-${cost} Tỷ • ETA ${formatDuration(eta)} • Phong tỏa ${blk.pct}%).`);
  showToast(`Đặt nhập +${qty} ${mat.code} (-${cost}T, ETA ${Math.round(eta / 60)}p)!`);
  updateBudgetUI();
  renderFactoriesView();
}

function tickRawShipments(dtSec) {
  let changed = false;
  for (let i = LOG_C2.rawShipments.length - 1; i >= 0; i--) {
    const s = LOG_C2.rawShipments[i];
    s.etaSec -= dtSec;
    if (s.etaSec <= 0) {
      if (LOG_C2.rawMaterials[s.code]) LOG_C2.rawMaterials[s.code].stock += s.qty;
      addC2Log(`[CẬP CẢNG NGUYÊN LIỆU] Lô ${s.id}: +${s.qty} ${s.name} đã vào kho nguyên liệu.`);
      LOG_C2.rawShipments.splice(i, 1);
      changed = true;
    }
  }
  if (changed && SIM.activeView === 'factories') renderFactoriesView();
}

// ==================== 2. XƯỞNG SẢN XUẤT (TIÊU THỤ NGUYÊN LIỆU + NHẬP KHO MIỀN) ====================
function queueFactoryProduction(factoryId, recipeCode) {
  const fac = LOG_C2.factories.find(f => f.id === factoryId);
  if (!fac) return;
  if (fac.hp < 25) { showToast(`${fac.code} hư hại nặng (${fac.hp}% HP) — cần điều Công binh sửa chữa!`); return; }
  const rec = fac.recipes.find(r => r.code === recipeCode);
  if (!rec) return;

  // Kiểm tra Nguyên liệu thô
  for (const [mCode, mNeed] of Object.entries(rec.mats || {})) {
    const cur = LOG_C2.rawMaterials[mCode] ? LOG_C2.rawMaterials[mCode].stock : 0;
    if (cur < mNeed) {
      showToast(`Thiếu nguyên liệu ${mCode} (cần ${mNeed}, còn ${cur})! Hãy nhập nguyên liệu ở thanh trên.`);
      return;
    }
  }

  const hrCostMult = typeof getFactoryCostMult === 'function' ? getFactoryCostMult(fac.id) : 1.0;
  const shiftMult = fac.shift === 'OVERTIME' ? 1.35 : 1.0;
  const cost = Math.round(rec.costB * shiftMult * hrCostMult * 10) / 10;
  if (SIM.budgetB < cost) { showToast(`Không đủ Ngân sách (${cost} Tỷ VNĐ) cho ${fac.code}!`); return; }

  // Trừ Ngân sách & Nguyên liệu thô
  SIM.budgetB = Math.max(0, Math.round((SIM.budgetB - cost) * 10) / 10);
  for (const [mCode, mNeed] of Object.entries(rec.mats || {})) {
    LOG_C2.rawMaterials[mCode].stock -= mNeed;
  }

  const job = { code: rec.code, name: rec.name, qty: rec.qty, totalSec: rec.buildSec, remSec: rec.buildSec };
  if (!fac.activeJob) fac.activeJob = job;
  else fac.queue.push(job);

  if (typeof SFX !== 'undefined' && SFX.click) SFX.click();
  addC2Log(`[XƯỞNG ${fac.code}] Chạy lô +${rec.qty} ${rec.name} (-${cost}T, xuất vào ${fac.depotId}).`);
  showToast(`${fac.code}: Đã khởi chạy lô +${rec.qty} ${rec.code}!`);
  updateBudgetUI();
  renderFactoriesView();
}

function toggleFactoryShift(factoryId) {
  const fac = LOG_C2.factories.find(f => f.id === factoryId);
  if (!fac) return;
  fac.shift = fac.shift === 'NORMAL' ? 'OVERTIME' : 'NORMAL';
  showToast(`${fac.code}: ${fac.shift === 'OVERTIME' ? 'TĂNG CA 3 CA (1.75x tốc độ)' : 'CA THƯỜNG (1.0x)'}`);
  renderFactoriesView();
}

function repairFactory(factoryId) {
  const fac = LOG_C2.factories.find(f => f.id === factoryId);
  if (!fac || fac.hp >= 100 || fac.repairing) return;
  if (typeof getFreeEngineers === 'function' && getFreeEngineers() <= 0) {
    showToast('Hết Đội Công binh rảnh! Hãy chờ đội khác xong hoặc tuyển thêm ở tab Nhân sự.');
    return;
  }
  const cost = 20;
  if (SIM.budgetB < cost) { showToast(`Cần ${cost} Tỷ VNĐ vật tư sửa chữa ${fac.code}!`); return; }
  SIM.budgetB = Math.round((SIM.budgetB - cost) * 10) / 10;
  fac.repairing = true;
  fac.repairRemSec = 2400;
  addC2Log(`[CÔNG BINH] Điều 1 Đội Công binh sửa chữa ${fac.name} (-${cost}T).`);
  showToast(`Đội Công binh đang khôi phục ${fac.code}!`);
  updateBudgetUI();
  renderFactoriesView();
}

function tickFactories(dtSec) {
  let changed = false;
  const engSpd = typeof getEngineerRepairSpeedMult === 'function' ? getEngineerRepairSpeedMult() : 1.0;

  LOG_C2.factories.forEach(fac => {
    if (fac.repairing) {
      fac.repairRemSec -= dtSec * engSpd;
      if (fac.repairRemSec <= 0) {
        fac.repairing = false;
        fac.hp = Math.min(100, fac.hp + 45);
        addC2Log(`[CÔNG BINH] Đã khôi phục ${fac.code} lên ${fac.hp}% HP.`);
        changed = true;
      }
    }
    if (fac.hp < 25) return;
    if (!fac.activeJob && fac.queue.length > 0) { fac.activeJob = fac.queue.shift(); changed = true; }
    if (!fac.activeJob) return;

    const hrSpd = typeof getFactorySpeedMult === 'function' ? getFactorySpeedMult(fac.id) : 1.0;
    const speedMult = (fac.shift === 'OVERTIME' ? 1.75 : 1.0) * (fac.hp / 100) * hrSpd;
    fac.activeJob.remSec -= dtSec * speedMult;

    if (fac.shift === 'OVERTIME') {
      const mgr = typeof getUnitManager === 'function' ? getUnitManager(fac.id) : null;
      const wearDiv = mgr ? (14000 + mgr.discipline * 120) : 18000;
      if (Math.random() < (dtSec / wearDiv)) fac.hp = Math.max(40, fac.hp - 1);
    }

    if (fac.activeJob.remSec <= 0) {
      const done = fac.activeJob;
      addDepotStock(fac.depotId, done.code, done.qty);
      addC2Log(`[XUẤT XƯỞNG ${fac.code}] +${done.qty} ${done.name} → Nhập ${fac.depotId}.`);
      showToast(`${fac.code}: +${done.qty} ${done.code} đã vào ${fac.depotId}!`);
      fac.activeJob = fac.queue.length > 0 ? fac.queue.shift() : null;
      changed = true;
    }
  });
  if (changed && (SIM.activeView === 'factories' || SIM.activeView === 'logistics')) renderLogisticsC2All();
}

// ==================== 3. ĐƯỜNG SẮT BẮC-NAM & CÔNG BINH SỬA CẦU ====================
function isRailCorridorBlocked(fromDepot, toDepot) {
  const needsNorth = (fromDepot === 'KHO-BAC' || toDepot === 'KHO-BAC');
  const needsSouth = (fromDepot === 'KHO-NAM' || toDepot === 'KHO-NAM');
  for (const b of LOG_C2.railBridges) {
    if (b.hp <= 0) {
      if (needsNorth && b.corridor === 'NORTH_CENTRAL') return b;
      if (needsSouth && b.corridor === 'SOUTH_CENTRAL') return b;
    }
  }
  return null;
}

function dispatchEngineerToRailBridge(bridgeId) {
  const b = LOG_C2.railBridges.find(x => x.id === bridgeId);
  if (!b || b.hp >= 100 || b.repairing) return;
  if (typeof getFreeEngineers === 'function' && getFreeEngineers() <= 0) {
    showToast('Không còn Đội Công binh rảnh! Tuyển thêm ở tab Nhân sự [INT/HR].');
    return;
  }
  const cost = 18;
  if (SIM.budgetB < cost) { showToast(`Cần ${cost} Tỷ VNĐ vật liệu bắc cầu tạm!`); return; }
  SIM.budgetB = Math.round((SIM.budgetB - cost) * 10) / 10;
  b.repairing = true;
  b.repairRemSec = 3000;
  addC2Log(`[CÔNG BINH ĐƯỜNG SẮT] Đang khẩn trương khôi phục ${b.name} (-${cost}T).`);
  showToast(`Đội Công binh đang sửa ${b.name}!`);
  updateBudgetUI();
  renderDispatchView();
}

function tickRailBridges(dtSec) {
  const engSpd = typeof getEngineerRepairSpeedMult === 'function' ? getEngineerRepairSpeedMult() : 1.0;
  let changed = false;
  LOG_C2.railBridges.forEach(b => {
    if (!b.repairing) return;
    b.repairRemSec -= dtSec * engSpd;
    if (b.repairRemSec <= 0) {
      b.repairing = false;
      b.hp = 100;
      addC2Log(`[THÔNG TÀU ĐƯỜNG SẮT] Công binh đã sửa xong ${b.name}! Tuyến Đường sắt Bắc–Nam hoạt động trở lại.`);
      showToast(`ĐÃ THÔNG TÀU: ${b.name} hoạt động trở lại!`);
      changed = true;
    }
  });
  if (changed) renderLogisticsC2All();
}

// ==================== 4. ĐIỀU PHỐI VẬN TẢI 3 CẤP + BẢO VỆ HỘ TỐNG ====================
async function dispatchLogisticsConvoy(opts) {
  const {
    originDepot = 'KHO-TRUNG',
    targetType = 'staging', // 'depot' | 'staging' | 'unit'
    targetId,
    cargoCode,
    qty = 8,
    troops = 0,
    mode = 'TRUCK',
    protection = 'STANDARD',
    directiveId = null,
    silent = false
  } = opts;

  const tm = TRANSPORT_MODES[mode] || TRANSPORT_MODES.TRUCK;
  const pm = PROTECTION_MODES[protection] || PROTECTION_MODES.STANDARD;
  const wx = getCurrentWeather();

  if (mode === 'HELI' && wx.airHazard) {
    if (!silent) showToast('Bão cấp 12+ — Cấm bay Mi-17! Hãy dùng Xe tải hoặc Tàu hỏa.');
    return false;
  }

  // Kiểm tra Tổ lái / Tổ bay vận tải
  if (typeof getFreeDrivers === 'function' && getFreeDrivers() < tm.crews) {
    if (!silent) showToast(`Hết Tổ lái vận tải rảnh (cần ${tm.crews} tổ)! Chờ chuyến cũ về hoặc tuyển thêm ở tab Nhân sự.`);
    return false;
  }

  // Kiểm tra tuyến Đường sắt nếu dùng TRAIN
  if (mode === 'TRAIN') {
    if (targetType !== 'depot') {
      if (!silent) showToast('Tàu hỏa Quân sự chỉ chạy nối giữa 3 Tổng kho Miền (Bắc ↔ Trung ↔ Nam)!');
      return false;
    }
    const blockedBrg = isRailCorridorBlocked(originDepot, targetId);
    if (blockedBrg) {
      if (!silent) showToast(`ĐƯỜNG SẮT BỊ TẮC: ${blockedBrg.name} đã bị đánh sập! Hãy điều Công binh sửa cầu.`);
      return false;
    }
  }

  const orig = LOG_C2.depots[originDepot] || LOG_C2.depots['KHO-TRUNG'];
  let destLat, destLng, destName;
  if (targetType === 'depot') {
    const d = LOG_C2.depots[targetId];
    if (!d || d.id === orig.id) { if (!silent) showToast('Kho đích phải khác Kho xuất phát!'); return false; }
    destLat = d.lat; destLng = d.lng; destName = d.code;
  } else if (targetType === 'staging') {
    const sp = LOG_C2.stagingPoints.find(s => s.id === targetId);
    if (!sp) return false;
    destLat = sp.lat; destLng = sp.lng; destName = sp.code;
  } else {
    const u = UNITS.find(x => x.id === targetId && x.hp > 0);
    if (!u) return false;
    destLat = u.lat; destLng = u.lng; destName = u.callsign;
  }

  const actualQty = cargoCode ? Math.max(0, Math.min(qty, tm.capacity)) : 0;
  if (actualQty > 0) {
    const avail = getDepotStock(orig.id, cargoCode);
    if (avail < actualQty) {
      if (!silent) showToast(`${orig.code} chỉ còn ${avail} ${cargoCode} (cần ${actualQty}). Hãy kéo hàng từ Kho Bắc/Nam bằng Tàu hỏa hoặc sản xuất thêm!`);
      return false;
    }
  }
  const actualTroops = Math.min(troops || 0, LOG_C2.reservistPool);
  if (actualQty === 0 && actualTroops === 0) {
    if (!silent) showToast('Chưa chọn hàng hóa hoặc quân dự bị để vận chuyển!');
    return false;
  }

  const totalCost = Math.round((tm.costB + pm.extraCostB) * 10) / 10;
  if (SIM.budgetB < totalCost) {
    if (!silent) showToast(`Cần ${totalCost} Tỷ VNĐ chi phí vận tải + bảo vệ!`);
    return false;
  }

  SIM.budgetB = Math.max(0, Math.round((SIM.budgetB - totalCost) * 10) / 10);
  if (actualQty > 0) addDepotStock(orig.id, cargoCode, -actualQty);
  if (actualTroops > 0) LOG_C2.reservistPool -= actualTroops;

  const wh = WAREHOUSE.find(w => w.code === cargoCode);
  const convId = `CONV-${String(LOG_C2.nextConvoyId++).padStart(2, '0')}`;
  let waypoints = [[destLat, destLng]];

  if (mode === 'TRAIN' && targetType === 'depot') {
    const dDest = LOG_C2.depots[targetId];
    const i1 = orig.railIdx, i2 = dDest.railIdx;
    const slice = i1 < i2 ? RAIL_CORRIDOR_PTS.slice(i1 + 1, i2 + 1) : RAIL_CORRIDOR_PTS.slice(i2, i1).reverse();
    if (slice.length > 0) waypoints = slice;
  } else if (mode === 'TRUCK' && typeof fetchOsmRoadRoute === 'function') {
    try {
      const r = await fetchOsmRoadRoute(orig.lat, orig.lng, destLat, destLng);
      if (r && Array.isArray(r.waypoints) && r.waypoints.length >= 2) waypoints = r.waypoints.slice(1);
    } catch (_) {}
  }

  const hrSpd = typeof getConvoySpeedMult === 'function' ? getConvoySpeedMult() : 1.0;
  const totalDistKm = Math.max(1, haversineKm(orig.lat, orig.lng, destLat, destLng));
  LOG_C2.convoys.push({
    id: convId, originDepot: orig.id, originName: orig.code,
    targetType, targetId, targetName: destName,
    cargoCode: cargoCode || 'TROOPS', cargoName: wh ? wh.name : 'Quân dự bị',
    qty: actualQty, troops: actualTroops, mode, protection,
    speedKmh: Math.round(tm.speedKmh * pm.speedMult * hrSpd),
    lat: orig.lat, lng: orig.lng, destLat, destLng, totalDistKm,
    routeWaypoints: waypoints, hp: 100, directiveId
  });

  if (directiveId) {
    const d = LOG_C2.directives.find(x => x.id === directiveId);
    if (d && d.status === 'OPEN') d.status = 'IN_TRANSIT';
  }

  if (!silent && typeof SFX !== 'undefined' && SFX.ping) SFX.ping();
  addC2Log(`[VẬN TẢI ${convId}] ${tm.short}${protection !== 'STANDARD' ? ' [' + protection + ']' : ''}: ${orig.code} → ${destName} (${actualQty} ${cargoCode}${actualTroops ? ' +' + actualTroops + ' quân' : ''}).`);
  if (!silent) showToast(`Xuất phát ${convId} (${tm.short}) từ ${orig.code} → ${destName}!`);
  updateBudgetUI();
  renderLogisticsC2All();
  renderConvoysOnMap();
  return true;
}

function fulfillDirectiveQuick(directiveId, mode = 'TRUCK') {
  const d = LOG_C2.directives.find(x => x.id === directiveId);
  if (!d || d.status === 'DONE' || d.status === 'FAILED') return;
  const needQty = Math.max(1, d.qty - (d.deliveredQty || 0));
  // Ưu tiên xuất từ Kho Trung, nếu thiếu thì thử Kho Bắc hoặc Kho Nam
  let originDepot = 'KHO-TRUNG';
  if (getDepotStock('KHO-TRUNG', d.code) < needQty) {
    if (getDepotStock('KHO-BAC', d.code) >= needQty) originDepot = 'KHO-BAC';
    else if (getDepotStock('KHO-NAM', d.code) >= needQty) originDepot = 'KHO-NAM';
  }
  dispatchLogisticsConvoy({
    originDepot, targetType: d.targetType, targetId: d.targetId,
    cargoCode: d.code, qty: needQty, mode, directiveId: d.id
  });
}

function quickSupplyToUnit(unitId, mode = 'TRUCK') {
  const u = UNITS.find(x => x.id === unitId && x.hp > 0);
  if (!u) return;
  let code = 'LOG-FUEL';
  if (u.ammoPct <= u.fuelPct && u.ammoPct < 75) {
    code = u.code === 'SAM' ? 'SAM-48N6' : (u.code === 'AIR' ? 'AIR-R77' : (u.code === 'FFG' || u.code === 'SSK' ? 'SEA-KH35' : 'ART-152'));
  } else if (u.hp < 75 || u.medPct < 60) code = 'LOG-MED';
  const qty = code.startsWith('LOG') ? 8 : 4;
  dispatchLogisticsConvoy({
    originDepot: 'KHO-TRUNG', targetType: 'unit', targetId: u.id,
    cargoCode: code, qty, troops: u.hp < 80 ? Math.min(50, LOG_C2.reservistPool) : 0, mode
  });
}

function tickConvoys(dtSec) {
  if (LOG_C2.convoys.length === 0) return;
  const wx = getCurrentWeather();
  const dtHrs = dtSec / 3600;
  let anyChanged = false;

  for (let i = LOG_C2.convoys.length - 1; i >= 0; i--) {
    const c = LOG_C2.convoys[i];
    if (c.hp <= 0) {
      LOG_C2.convoysLost += 1;
      LOG_C2.convoys.splice(i, 1);
      anyChanged = true;
      continue;
    }
    if (c.targetType === 'unit') {
      const u = UNITS.find(x => x.id === c.targetId && x.hp > 0);
      if (u && c.routeWaypoints.length === 1) {
        c.routeWaypoints[0] = [u.lat, u.lng]; c.destLat = u.lat; c.destLng = u.lng;
      }
    }
    const wp = c.routeWaypoints[0];
    if (!wp) { LOG_C2.convoys.splice(i, 1); continue; }

    const wxMult = c.mode === 'HELI' ? (wx.airHazard ? 0.15 : wx.airSpd)
      : (c.mode === 'SHIP' ? wx.seaSpd : (c.mode === 'TRAIN' ? 0.96 : wx.landSpd));
    const stepKm = c.speedKmh * wxMult * dtHrs;
    const distKm = haversineKm(c.lat, c.lng, wp[0], wp[1]);

    if (distKm <= Math.max(0.25, stepKm)) {
      c.lat = wp[0]; c.lng = wp[1];
      if (c.routeWaypoints.length > 1) c.routeWaypoints.shift();
      else {
        completeConvoyDelivery(c);
        LOG_C2.convoys.splice(i, 1);
        anyChanged = true;
      }
    } else {
      const r = stepKm / distKm;
      c.lat += (wp[0] - c.lat) * r;
      c.lng += (wp[1] - c.lng) * r;
    }
  }
  if (anyChanged) { renderLogisticsC2All(); updateBudgetUI(); }
}

function completeConvoyDelivery(c) {
  LOG_C2.convoysDelivered += 1;
  const bucket = warehouseCodeToSupplyBucket(c.cargoCode);

  if (c.targetType === 'depot') {
    if (c.qty > 0) addDepotStock(c.targetId, c.cargoCode, c.qty);
  } else if (c.targetType === 'staging') {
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
      dirMsg = ` — HOÀN THÀNH ${matchDir.id} (+${matchDir.rewardBudgetB}T, +4% Tín nhiệm)!`;
    }
  }
  addC2Log(`[GIAO HÀNG ${c.id}] Cập bến ${c.targetName} (+${c.qty} ${c.cargoCode}${c.troops ? ' +' + c.troops + ' quân' : ''})${dirMsg}`);
}

// ==================== 5. ĐỊNH TUYẾN TỰ ĐỘNG (AUTO-RESTOCK) ====================
function addAutoRestockRule() {
  const originDepot = document.getElementById('disp-origin-select')?.value || 'KHO-TRUNG';
  const targetVal = document.getElementById('disp-target-select')?.value || '';
  const cargoCode = document.getElementById('disp-cargo-select')?.value || 'LOG-FUEL';
  const qty = parseInt(document.getElementById('disp-qty-input')?.value || '8', 10) || 8;
  const mode = document.getElementById('disp-mode-select')?.value || 'TRUCK';
  const protection = document.getElementById('disp-prot-select')?.value || 'STANDARD';
  const [targetType, targetId] = targetVal.split(':');
  if (!targetId || targetType === 'unit') {
    showToast('Tuyến tự động chỉ áp dụng cho Tổng kho Miền hoặc Điểm Tập Kết!');
    return;
  }
  const destObj = targetType === 'depot' ? LOG_C2.depots[targetId] : LOG_C2.stagingPoints.find(s => s.id === targetId);
  if (!destObj) return;
  const id = `AUTO-${String(LOG_C2.nextAutoRouteId++).padStart(2, '0')}`;
  LOG_C2.autoRoutes.push({
    id, enabled: true, originDepot, targetType, targetId, targetName: destObj.code,
    cargoCode, qty, mode, protection, intervalSec: 7200, remSec: 1200, thresholdPct: 45
  });
  addC2Log(`[AUTO-RESTOCK ${id}] Đã lập tuyến định kỳ 2h/chuyến: ${originDepot} → ${destObj.code} (${qty} ${cargoCode}, ${mode}).`);
  showToast(`Đã lưu tuyến tự động ${id}!`);
  renderDispatchView();
}

function toggleAutoRestock(id) {
  const r = LOG_C2.autoRoutes.find(x => x.id === id);
  if (r) { r.enabled = !r.enabled; renderDispatchView(); }
}

function deleteAutoRestock(id) {
  LOG_C2.autoRoutes = LOG_C2.autoRoutes.filter(x => x.id !== id);
  renderDispatchView();
}

function tickAutoRoutes(dtSec) {
  LOG_C2.autoRoutes.forEach(r => {
    if (!r.enabled) return;
    r.remSec -= dtSec;
    if (r.remSec > 0) return;
    r.remSec = r.intervalSec;
    // Nếu là Điểm tập kết, chỉ chạy khi tồn kho dưới ngưỡng
    if (r.targetType === 'staging') {
      const sp = LOG_C2.stagingPoints.find(s => s.id === r.targetId);
      const b = warehouseCodeToSupplyBucket(r.cargoCode);
      if (sp && (sp.stock[b] || 0) >= 85) return;
    }
    dispatchLogisticsConvoy({
      originDepot: r.originDepot, targetType: r.targetType, targetId: r.targetId,
      cargoCode: r.cargoCode, qty: r.qty, mode: r.mode, protection: r.protection, silent: true
    });
  });
}

// ==================== 6. ĐỊCH TẬP KÍCH ĐOÀN XE, NHÀ MÁY & CẦU ĐƯỜNG SẮT ====================
function tickEnemyLogisticsRaids(dtSec) {
  const hostiles = UNITS.filter(u => u.side === 'hostile' && u.hp > 0);
  if (hostiles.length === 0) return;
  LOG_C2.raidTimerSec -= dtSec;
  if (LOG_C2.raidTimerSec > 0) return;
  LOG_C2.raidTimerSec = 2400 + Math.floor(Math.random() * 2400); // 40-80 phút mô phỏng

  const roll = Math.random();
  // 1. Tập kích đoàn xe đang chạy (50%)
  if (roll < 0.50 && LOG_C2.convoys.length > 0) {
    const c = LOG_C2.convoys[Math.floor(Math.random() * LOG_C2.convoys.length)];
    const pm = PROTECTION_MODES[c.protection] || PROTECTION_MODES.STANDARD;
    if (Math.random() > pm.raidRiskMult) {
      addC2Log(`[NGỤY TRANG THÀNH CÔNG] ${c.id} (${c.protection}) đã tránh được đợt trinh sát không kích của địch!`);
      return;
    }
    const rawDmg = 35 + Math.floor(Math.random() * 35);
    const dmg = Math.round(rawDmg * pm.dmgMult);
    c.hp = Math.max(0, c.hp - dmg);
    if (c.protection === 'ESCORT') {
      addC2Log(`[HỘ TỐNG ĐÁNH CHẶN] Biên đội hộ tống ${c.id} bắn hạ tên lửa địch! Đoàn chỉ hư nhẹ (-${dmg}% HP).`);
      showToast(`Hộ tống ${c.id} đánh chặn thành công không kích địch!`);
    } else if (c.hp <= 0) {
      addC2Log(`[TỔN THẤT VẬN TẢI] ${c.id} chở ${c.qty} ${c.cargoCode} bị không kích địch phá hủy hoàn toàn!`);
      showToast(`CẢNH BÁO: Đoàn vận tải ${c.id} đã bị địch phá hủy!`);
    } else {
      addC2Log(`[TẬP KÍCH ĐOÀN XE] ${c.id} trúng đạn không kích địch (-${dmg}% HP, còn ${c.hp}% HP).`);
    }
    return;
  }

  // 2. Tập kích Cầu Đường sắt (25%)
  if (roll < 0.75) {
    const intact = LOG_C2.railBridges.filter(b => b.hp > 0);
    if (intact.length > 0 && Math.random() < 0.35) {
      const b = intact[Math.floor(Math.random() * intact.length)];
      b.hp = 0;
      addC2Log(`[ĐÁNH SẬP CẦU ĐƯỜNG SẮT] Tên lửa hành trình địch đánh sập ${b.name}! Tuyến Tàu hỏa Bắc–Nam tạm tắc cho đến khi Công binh sửa xong.`);
      showToast(`KHẨN CẤP: ${b.name} bị đánh sập! Hãy điều Công binh sửa cầu!`);
      renderDispatchView();
      return;
    }
  }

  // 3. Tập kích Xưởng tiền phương (Dung Quất / X55) (25%)
  const frontFacs = LOG_C2.factories.filter(f => (f.id === 'FAC-DQ' || f.id === 'FAC-X55') && f.hp > 30);
  if (frontFacs.length > 0 && Math.random() < 0.35) {
    const f = frontFacs[Math.floor(Math.random() * frontFacs.length)];
    const dmg = 18 + Math.floor(Math.random() * 18);
    f.hp = Math.max(15, f.hp - dmg);
    addC2Log(`[KHÔNG KÍCH NHÀ MÁY] Tên lửa địch đánh trúng ${f.name} (-${dmg}% HP, còn ${f.hp}% HP). Hãy điều Công binh khắc phục!`);
    showToast(`CẢNH BÁO: ${f.code} bị tên lửa địch tập kích (còn ${f.hp}% HP)!`);
    renderFactoriesView();
  }
}

// ==================== 7. QUÂN DỰ BỊ ĐỘNG THEO TÌNH HÌNH THỰC TẾ ====================
function tickDynamicReservists(dtSec) {
  LOG_C2.reservistTickSec += dtSec;
  if (LOG_C2.reservistTickSec < 1800) return; // Cập nhật mỗi 30 phút mô phỏng
  LOG_C2.reservistTickSec = 0;

  const avgCtrl = CONTROL_ZONES.reduce((a, b) => a + b.controlPct, 0) / Math.max(1, CONTROL_ZONES.length);
  const kia = SIM.losses ? (SIM.losses.milKia || 0) : 0;
  const light = SIM.losses ? (SIM.losses.milLight || 0) : 0;

  // Nguồn tăng thực tế: kiểm soát địa bàn + tín nhiệm HQ + thương binh nhẹ bình phục
  const ctrlGain = Math.round((avgCtrl / 100) * (LOG_C2.trustPct / 100) * 42);
  const rehabGain = Math.min(25, Math.round(light * 0.08));
  // Suy giảm khi thương vong nặng hoặc mất địa bàn
  const attritionDrag = avgCtrl < 50 ? 18 : (kia > 300 ? 10 : 0);
  const netDelta = ctrlGain + rehabGain - attritionDrag;

  // Trần dự bị thực tế phụ thuộc địa bàn kiểm soát (300..1600)
  const cap = Math.round(300 + (avgCtrl / 100) * 1300);
  LOG_C2.reservistPool = Math.max(0, Math.min(cap, LOG_C2.reservistPool + netDelta));

  if (avgCtrl < 50) LOG_C2.reservistStatusNote = `Khó động viên (Kiểm soát ${Math.round(avgCtrl)}% thấp)`;
  else if (LOG_C2.trustPct < 55) LOG_C2.reservistStatusNote = `Chậm tập trung (Tín nhiệm HQ ${LOG_C2.trustPct}%)`;
  else LOG_C2.reservistStatusNote = `+${Math.max(0, netDelta)} quân/30p (Địa bàn ${Math.round(avgCtrl)}% • Trần ${cap})`;
}

// ==================== 8. PHÂN PHỐI TẬP KẾT & CHỈ THỊ TỰ ĐỘNG ====================
function tickStagingDistribution(dtSec) {
  LOG_C2.stagingFeedTimerSec += dtSec;
  if (LOG_C2.stagingFeedTimerSec < 600) return;
  LOG_C2.stagingFeedTimerSec = 0;

  UNITS.forEach(u => {
    if (u.side !== 'friendly' || u.hp <= 0 || u.code === 'SUP') return;
    let nearest = null, bestD = Infinity;
    LOG_C2.stagingPoints.forEach(sp => {
      const d = haversineKm(u.lat, u.lng, sp.lat, sp.lng);
      if (d <= sp.radiusKm && d < bestD) { bestD = d; nearest = sp; }
    });
    if (!nearest) return;
    if (u.fuelPct < 70 && nearest.stock.fuel >= 4) { nearest.stock.fuel -= 4; u.fuelPct = Math.min(100, u.fuelPct + 16); }
    const isMsl = u.code === 'SAM' || u.code === 'AIR' || u.code === 'FFG' || u.code === 'SSK';
    if (u.ammoPct < 70) {
      if (isMsl && nearest.stock.missiles >= 2) { nearest.stock.missiles -= 2; u.ammoPct = Math.min(100, u.ammoPct + 18); }
      else if (!isMsl && nearest.stock.ammo >= 4) { nearest.stock.ammo -= 4; u.ammoPct = Math.min(100, u.ammoPct + 18); }
    }
    if ((u.hp < 85 || u.medPct < 70) && nearest.stock.med >= 3) {
      nearest.stock.med -= 3; u.medPct = Math.min(100, u.medPct + 18); u.hp = Math.min(100, u.hp + 6);
    }
  });
}

function tickDirectives(dtSec) {
  let changed = false;
  LOG_C2.directives.forEach(d => {
    if (d.status !== 'OPEN' && d.status !== 'IN_TRANSIT') return;
    d.deadlineSec -= dtSec;
    if (d.deadlineSec <= 0) {
      d.deadlineSec = 0; d.status = 'FAILED';
      LOG_C2.directivesFailed += 1;
      LOG_C2.trustPct = Math.max(0, LOG_C2.trustPct - 8);
      addC2Log(`[QUÁ HẠN ${d.id}] Không kịp tiếp ứng ${d.itemName} cho ${d.targetName} (-8% Tín nhiệm HQ)!`);
      changed = true;
    }
  });
  LOG_C2.directiveTimerSec -= dtSec;
  const openCnt = LOG_C2.directives.filter(d => d.status === 'OPEN' || d.status === 'IN_TRANSIT').length;
  if (LOG_C2.directiveTimerSec <= 0 && openCnt < 4) {
    LOG_C2.directiveTimerSec = 1800 + Math.floor(Math.random() * 1800);
    generateDynamicDirective();
    changed = true;
  }
  if (changed) renderLogisticsC2All();
}

function generateDynamicDirective() {
  const lowSp = [...LOG_C2.stagingPoints].sort((a, b) => (a.stock.ammo + a.stock.fuel) - (b.stock.ammo + b.stock.fuel))[0];
  if (!lowSp) return;
  const codes = ['LOG-FUEL', 'ART-152', 'LOG-MED', 'INF-ATGM', 'SAM-48N6'];
  const code = codes[Math.floor(Math.random() * codes.length)];
  const wh = WAREHOUSE.find(w => w.code === code) || WAREHOUSE[0];
  const qty = code.startsWith('LOG') ? 10 : 5;
  const id = `DIR-${String(LOG_C2.nextDirectiveId++).padStart(2, '0')}`;
  LOG_C2.directives.unshift({
    id, priority: Math.random() < 0.35 ? 'KHẨN CẤP' : 'CAO',
    from: 'Bộ Tư lệnh Tiền phương (NPC HQ)',
    title: `Tiếp ứng ${qty} ${wh.name} đến ${lowSp.code}`,
    reason: `Dự trữ ${lowSp.code} đang giảm nhanh do cường độ giao tranh tuyến đầu.`,
    targetType: 'staging', targetId: lowSp.id, targetName: lowSp.code,
    code: wh.code, itemName: wh.name, qty, deliveredQty: 0,
    deadlineSec: 5400, totalDeadlineSec: 5400,
    rewardBudgetB: Math.max(45, Math.round(wh.unitCost * qty * 1.35)), status: 'OPEN'
  });
  addC2Log(`[CHỈ THỊ MỚI ${id}] Cần ${qty} ${wh.code} tại ${lowSp.code}.`);
}

function runLogisticsC2Engine(dtSec) {
  computeBlockadeMetrics();
  tickRawShipments(dtSec);
  tickFactories(dtSec);
  tickRailBridges(dtSec);
  tickConvoys(dtSec);
  tickAutoRoutes(dtSec);
  tickStagingDistribution(dtSec);
  tickDirectives(dtSec);
  tickEnemyLogisticsRaids(dtSec);
  tickDynamicReservists(dtSec);
  if (typeof tickLogisticsHR === 'function') tickLogisticsHR(dtSec);
  renderConvoysOnMap();
  updateLogisticsHeaderStrip();
}

// ==================== 9. VẼ BẢN ĐỒ (3 KHO MIỀN, 6 XƯỞNG, 4 TẬP KẾT, CẦU ĐS, ĐOÀN XE) ====================
const logisticsMapMarkers = {};
function renderConvoysOnMap() {
  if (!map || !mapLoaded) return;
  const srcLine = map.getSource('logistics-routes');
  const srcPts = map.getSource('logistics-nodes');
  if (!srcLine || !srcPts) return;

  const lineFeats = [], ptFeats = [], activeIds = new Set();
  const upsertMarker = (id, lng, lat, html, onClick) => {
    activeIds.add(id);
    if (!logisticsMapMarkers[id]) {
      const el = document.createElement('div');
      el.style.cssText = 'cursor:pointer;white-space:nowrap;font-family:"IBM Plex Mono",monospace;font-size:9.5px;font-weight:700;padding:1px 5px;border-radius:3px;background:rgba(10,13,18,0.88);border:1px solid rgba(148,185,79,0.55);color:#F8FAFC;box-shadow:0 1px 4px rgba(0,0,0,0.65);';
      el.innerHTML = html;
      if (onClick) el.addEventListener('click', (ev) => { ev.stopPropagation(); onClick(); });
      logisticsMapMarkers[id] = new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, -7] }).setLngLat([lng, lat]).addTo(map);
    } else {
      logisticsMapMarkers[id].setLngLat([lng, lat]);
      const el = logisticsMapMarkers[id].getElement();
      if (el.innerHTML !== html) el.innerHTML = html;
    }
  };

  const upsertNatoStamp = (id, lng, lat, branch, echelon, label, stackCount, onClick) => {
    activeIds.add(id);
    const png = typeof createNatoRasterPng === 'function' ? createNatoRasterPng(branch, 'logistics', echelon, label, stackCount || 1) : null;
    if (!logisticsMapMarkers[id]) {
      const el = document.createElement('img');
      if (png) el.src = png;
      el.alt = label;
      el.style.cssText = 'width:66px;height:49px;cursor:pointer;user-select:none;-webkit-user-drag:none;display:block;';
      if (onClick) el.addEventListener('click', (ev) => { ev.stopPropagation(); onClick(); });
      logisticsMapMarkers[id] = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([lng, lat]).addTo(map);
    } else {
      logisticsMapMarkers[id].setLngLat([lng, lat]);
      const el = logisticsMapMarkers[id].getElement();
      if (png && el.tagName === 'IMG' && el.src !== png) el.src = png;
    }
  };

  // Gom các Xưởng / Điểm Tập Kết / Đoàn xe cùng loại trong bán kính 25km thành 1 ký hiệu + số chấm đen trên đầu
  const clusterLogNodes = (items, radiusKm = 25) => {
    const out = [];
    items.forEach(it => {
      const found = out.find(c => c.branch === it.branch && haversineKm(c.lat, c.lng, it.lat, it.lng) <= radiusKm);
      if (found) {
        const n = found.count + 1;
        found.lat = (found.lat * found.count + it.lat) / n;
        found.lng = (found.lng * found.count + it.lng) / n;
        found.count = n;
      } else {
        out.push({ ...it, count: 1 });
      }
    });
    return out;
  };

  const logItems = [
    ...Object.values(LOG_C2.depots).map(d => ({
      id: d.id, lat: d.lat, lng: d.lng, branch: 'DEPOT', echelon: 'XXX', label: d.code,
      onClick: () => { LOG_C2.selectedDepotTab = d.id; switchView('factories'); }
    })),
    ...LOG_C2.factories.map(f => ({
      id: f.id, lat: f.lat, lng: f.lng, branch: 'FAC', echelon: '', label: f.code,
      onClick: () => switchView('factories')
    })),
    ...LOG_C2.stagingPoints.map(s => ({
      id: s.id, lat: s.lat, lng: s.lng, branch: 'SUP', echelon: 'II', label: s.code.replace('TK-', ''),
      onClick: () => switchView('logistics')
    }))
  ];

  clusterLogNodes(logItems, 25).forEach(n => {
    upsertNatoStamp(n.id, n.lng, n.lat, n.branch, n.echelon, n.count > 1 ? `${n.label}` : n.label, n.count, n.onClick);
  });

  LOG_C2.railBridges.forEach(b => {
    if (b.hp <= 0) {
      upsertMarker(b.id, b.lng, b.lat, `<span style="color:#B91C1C;background:#FEF2F2;padding:1px 4px;border:1px solid #B91C1C">CẦU SẬP: ${b.name}</span>`, () => switchView('logistics'));
    }
  });

  const convoyNodes = [];
  LOG_C2.convoys.forEach(c => {
    const tm = TRANSPORT_MODES[c.mode] || TRANSPORT_MODES.TRUCK;
    const coords = [[c.lng, c.lat], ...c.routeWaypoints.map(w => [w[1], w[0]])];
    if (coords.length >= 2) lineFeats.push({ type: 'Feature', properties: { color: tm.color }, geometry: { type: 'LineString', coordinates: coords } });
    ptFeats.push({ type: 'Feature', properties: { kind: 'convoy', color: tm.color }, geometry: { type: 'Point', coordinates: [c.lng, c.lat] } });
    convoyNodes.push({ id: c.id, lat: c.lat, lng: c.lng, branch: 'SUP', echelon: 'I', label: c.id, onClick: () => switchView('logistics') });
  });
  clusterLogNodes(convoyNodes, 25).forEach(n => {
    upsertNatoStamp(`CV-${n.id}`, n.lng, n.lat, 'SUP', 'I', n.label, n.count, n.onClick);
  });

  Object.keys(logisticsMapMarkers).forEach(id => {
    if (!activeIds.has(id)) { logisticsMapMarkers[id].remove(); delete logisticsMapMarkers[id]; }
  });
  srcLine.setData({ type: 'FeatureCollection', features: lineFeats });
  srcPts.setData({ type: 'FeatureCollection', features: ptFeats });
}

// ==================== 10. RENDER GIAO DIỆN [FAC] & [LOG] ====================
function updateLogisticsHeaderStrip() {
  const openDirs = LOG_C2.directives.filter(d => d.status === 'OPEN' || d.status === 'IN_TRANSIT').length;
  const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setT('ls-trust-val', `${LOG_C2.trustPct}%`);
  setT('ls-dir-val', `${openDirs}`);
  setT('ls-conv-val', `${LOG_C2.convoys.length}`);
  setT('dir-badge-cnt', `${openDirs}`);
}

function selectDepotTab(depotId) {
  LOG_C2.selectedDepotTab = depotId;
  renderFactoriesView();
}

function renderFactoriesView() {
  const blk = computeBlockadeMetrics();
  const resEl = document.getElementById('fac-reservist-cnt');
  if (resEl) resEl.textContent = `${LOG_C2.reservistPool.toLocaleString('vi-VN')} (${LOG_C2.reservistStatusNote})`;
  const blkEl = document.getElementById('fac-blockade-badge');
  if (blkEl) {
    blkEl.textContent = `PHONG TỎA BIỂN: ${blk.pct}% (GIÁ NHẬP x${blk.priceMult} • ETA x${blk.etaMult})`;
    blkEl.className = `px-2 py-1 mono text-[10px] font-bold rounded-[3px] border ${blk.pct >= 40 ? 'bg-red-950/50 border-red-500/70 text-red-300' : 'bg-amber-950/30 border-amber-500/40 text-amber-300'}`;
  }

  // 1. Thanh Nguyên liệu thô
  const rawBox = document.getElementById('raw-materials-bar');
  if (rawBox) {
    rawBox.innerHTML = Object.values(LOG_C2.rawMaterials).map(m => {
      const cost40 = Math.round(m.baseCostB * 40 * blk.priceMult * 10) / 10;
      const incoming = LOG_C2.rawShipments.filter(s => s.code === m.code).reduce((a, b) => a + b.qty, 0);
      return `
        <div class="tac-card p-2 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="mono text-[10px] font-bold text-slate-200 truncate">${m.name}</div>
            <div class="mono text-[10px] text-slate-400">Tồn: <strong class="${m.stock < 25 ? 'text-red-400' : 'text-[#A7D15A]'}">${m.stock} ${m.unit}</strong>${incoming ? ` (+${incoming} đang về)` : ''}</div>
          </div>
          <button onclick="orderRawMaterial('${m.code}', 40)" class="r-chip active shrink-0">+40 (-${cost40}T)</button>
        </div>
      `;
    }).join('');
  }

  // 2. 6 Xưởng Sản xuất (có phân bổ công nhân & chỉ số Quản đốc)
  const grid = document.getElementById('factories-grid');
  if (grid) {
    grid.innerHTML = LOG_C2.factories.map(f => {
      const job = f.activeJob;
      const pct = job ? Math.min(100, Math.round(((job.totalSec - job.remSec) / Math.max(1, job.totalSec)) * 100)) : 0;
      const mgr = typeof getUnitManager === 'function' ? getUnitManager(f.id) : null;
      const spdMult = typeof getFactorySpeedMult === 'function' ? getFactorySpeedMult(f.id) : 1.0;
      const costMult = typeof getFactoryCostMult === 'function' ? getFactoryCostMult(f.id) : 1.0;
      return `
        <div class="tac-card p-2.5 flex flex-col gap-1.5">
          <div class="flex items-start justify-between gap-1.5">
            <div class="min-w-0">
              <div class="mono text-[11px] font-bold text-[#A7D15A] truncate">🏭 ${f.name}</div>
              <div class="mono text-[9.5px] text-slate-400">${f.province} → <strong class="text-amber-300">${f.depotId}</strong> • HP <strong class="${f.hp >= 70 ? 'text-[#A7D15A]' : 'text-red-400'}">${f.hp}%</strong> • Tốc x${spdMult}</div>
              ${mgr ? `<div class="mono text-[9px] ${mgr.integrity < 55 ? 'text-red-400' : 'text-slate-400'}">Quản đốc: ${mgr.name} (CM ${mgr.skill} • LC ${mgr.integrity}${mgr.integrity < 55 ? ' ⚠' : ''})</div>` : ''}
            </div>
            <div class="flex items-center gap-1 shrink-0">
              <button onclick="toggleFactoryShift('${f.id}')" class="r-chip ${f.shift === 'OVERTIME' ? 'warn' : ''}">${f.shift === 'OVERTIME' ? '⚡ 3 CA' : '⏱ 1 CA'}</button>
              ${f.hp < 100 ? `<button onclick="repairFactory('${f.id}')" class="r-chip active">${f.repairing ? '🔧 ĐANG SỬA' : '🔧 SỬA'}</button>` : ''}
            </div>
          </div>
          <div class="flex items-center justify-between bg-[#0D1015] border border-[#23272F] px-2 py-1 rounded-[3px] mono text-[9.5px]">
            <span class="text-slate-400">👷 Công nhân: <strong class="text-white">${f.workers}</strong> (Rảnh: ${typeof getFreeWorkers === 'function' ? getFreeWorkers() : 0})</span>
            <div class="flex gap-1">
              <button onclick="adjustFactoryWorkers('${f.id}', -10)" class="px-1.5 bg-[#1B202A] hover:bg-red-900/50 rounded-[2px]">−10</button>
              <button onclick="adjustFactoryWorkers('${f.id}', 10)" class="px-1.5 bg-[#1B202A] hover:bg-[#94B94F]/40 rounded-[2px]">+10</button>
            </div>
          </div>
          <div class="bg-[#0D1015] border border-[#23272F] rounded-[3px] p-1.5">
            ${job ? `
              <div class="flex justify-between mono text-[9.5px]"><span class="text-slate-200 font-bold">+${job.qty} ${job.code}</span><span class="text-[#A7D15A]">${pct}% • ${formatDuration(job.remSec)}</span></div>
              <div class="w-full h-1.5 bg-[#1B1F27] rounded-full overflow-hidden mt-1"><div class="h-full bg-[#94B94F]" style="width:${pct}%"></div></div>
            ` : `<div class="mono text-[9.5px] text-slate-500">Dây chuyền rảnh (Hàng chờ: ${f.queue.length})</div>`}
          </div>
          <div class="space-y-1">
            ${f.recipes.map(r => {
              const cost = Math.round(r.costB * (f.shift === 'OVERTIME' ? 1.35 : 1.0) * costMult * 10) / 10;
              const matTxt = Object.entries(r.mats || {}).map(([k, v]) => `${k.replace('RAW-', '')}:${v}`).join(' • ');
              return `
                <div class="flex items-center justify-between gap-1.5 px-2 py-1 bg-[#13161C] border border-[#23272F] rounded-[3px]">
                  <div class="min-w-0">
                    <div class="text-[10.5px] font-semibold text-slate-200 truncate">${r.name} (+${r.qty})</div>
                    <div class="mono text-[9px] text-slate-400">Cần: ${matTxt} • ${f.depotId}: <strong>${getDepotStock(f.depotId, r.code)}</strong></div>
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

  // 3. Bảng 3 Tổng kho Miền (Bắc - Trung - Nam)
  const depBox = document.getElementById('regional-depots-summary');
  if (depBox) {
    depBox.innerHTML = Object.values(LOG_C2.depots).map(d => {
      const active = LOG_C2.selectedDepotTab === d.id;
      const totalItems = Object.values(d.stock).reduce((a, b) => a + b, 0);
      return `
        <button onclick="selectDepotTab('${d.id}')" class="r-chip ${active ? 'active' : ''} px-2.5 py-1">
          🏛 ${d.code} (${totalItems.toLocaleString('vi-VN')})
        </button>
      `;
    }).join('');
  }
}

function renderDispatchView() {
  // 1. Chỉ thị từ Bộ Tư lệnh
  const dirBox = document.getElementById('directives-list');
  if (dirBox) {
    const active = LOG_C2.directives.filter(d => d.status === 'OPEN' || d.status === 'IN_TRANSIT');
    dirBox.innerHTML = active.length === 0
      ? `<div class="p-4 text-center mono text-[10.5px] text-slate-500">Chưa có Chỉ thị khẩn mới từ Bộ Tư lệnh.</div>`
      : active.map(d => {
        const stTrung = getDepotStock('KHO-TRUNG', d.code);
        const stTotal = WAREHOUSE.find(w => w.code === d.code)?.stock || 0;
        const priCls = d.priority === 'KHẨN CẤP' ? 'border-red-500/70 bg-red-950/20' : 'border-amber-500/50 bg-amber-950/15';
        return `
          <div class="border ${priCls} rounded-[3px] p-2 space-y-1">
            <div class="flex justify-between mono text-[9.5px]">
              <span class="font-bold ${d.priority === 'KHẨN CẤP' ? 'text-red-400' : 'text-amber-300'}">[${d.id}] ${d.priority}</span>
              <span class="text-slate-300">Hạn: <strong>${formatDuration(d.deadlineSec)}</strong></span>
            </div>
            <div class="text-[11px] font-bold text-white">${d.title}</div>
            <div class="mono text-[9.5px] text-slate-300">Cần: <strong class="text-[#A7D15A]">${d.qty} ${d.code}</strong> • Kho Trung: <strong>${stTrung}</strong> (Tổng 3 miền: ${stTotal})</div>
            <div class="flex flex-wrap gap-1 pt-0.5">
              <button onclick="fulfillDirectiveQuick('${d.id}','TRUCK')" class="r-chip active">🚚 XE TẢI</button>
              <button onclick="fulfillDirectiveQuick('${d.id}','HELI')" class="r-chip warn">🚁 MI-17</button>
            </div>
          </div>
        `;
      }).join('');
  }

  // 2. Cầu Đường sắt Bắc–Nam & Công binh
  const railBox = document.getElementById('rail-bridges-list');
  if (railBox) {
    railBox.innerHTML = LOG_C2.railBridges.map(b => `
      <div class="flex items-center justify-between gap-2 px-2 py-1.5 rounded-[3px] border ${b.hp <= 0 ? 'border-red-500/70 bg-red-950/25' : 'border-[#23272F] bg-[#12151B]'} mono text-[10px]">
        <div class="min-w-0">
          <div class="font-bold ${b.hp <= 0 ? 'text-red-400' : 'text-slate-200'} truncate">🚂 ${b.name}</div>
          <div class="text-[9px] text-slate-400">${b.hp > 0 ? '✓ THÔNG TÀU (100%)' : (b.repairing ? `🔧 Công binh đang sửa (${formatDuration(b.repairRemSec)})` : '💥 BỊ ĐÁNH SẬP — TẮC ĐƯỜNG SẮT')}</div>
        </div>
        ${b.hp <= 0 && !b.repairing ? `<button onclick="dispatchEngineerToRailBridge('${b.id}')" class="r-chip active shrink-0">🔧 SỬA (-18T)</button>` : ''}
      </div>
    `).join('');
  }

  // 3. Tuyến Tự động (Auto-Restock)
  const autoBox = document.getElementById('auto-routes-list');
  if (autoBox) {
    autoBox.innerHTML = LOG_C2.autoRoutes.length === 0
      ? `<div class="mono text-[10px] text-slate-500 p-2 text-center">Chưa có tuyến định kỳ. Chọn cấu hình bên trên rồi bấm "+ LƯU TUYẾN TỰ ĐỘNG".</div>`
      : LOG_C2.autoRoutes.map(r => `
        <div class="flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-[3px] border border-[#23272F] bg-[#12151B] mono text-[9.5px]">
          <div class="min-w-0">
            <div class="font-bold ${r.enabled ? 'text-[#A7D15A]' : 'text-slate-500'} truncate">[${r.id}] ${r.originDepot} → ${r.targetName}</div>
            <div class="text-slate-400">${r.qty} ${r.cargoCode} (${r.mode}) • Sau ${formatDuration(r.remSec)}</div>
          </div>
          <div class="flex gap-1 shrink-0">
            <button onclick="toggleAutoRestock('${r.id}')" class="r-chip ${r.enabled ? 'active' : ''}">${r.enabled ? 'BẬT' : 'TẮT'}</button>
            <button onclick="deleteAutoRestock('${r.id}')" class="r-chip danger">✕</button>
          </div>
        </div>
      `).join('');
  }

  // 4. Điểm Tập Kết Tiền Phương
  const spBox = document.getElementById('staging-points-list');
  if (spBox) {
    spBox.innerHTML = LOG_C2.stagingPoints.map(s => {
      const mgr = typeof getUnitManager === 'function' ? getUnitManager(s.id) : null;
      return `
        <div class="border border-[#23272F] bg-[#12151B] rounded-[3px] p-2 space-y-1">
          <div class="flex items-center justify-between mono text-[10px]">
            <span class="font-bold text-sky-300">⛺ ${s.code}</span>
            <span class="text-[9px] text-slate-400">${mgr ? mgr.name : ''}</span>
          </div>
          <div class="grid grid-cols-5 gap-1 mono text-[9px] text-center">
            <div class="bg-[#0B0D11] p-1 rounded-[2px]"><div class="text-slate-500">ĐẠN</div><strong class="${s.stock.ammo < 20 ? 'text-red-400' : 'text-white'}">${s.stock.ammo}</strong></div>
            <div class="bg-[#0B0D11] p-1 rounded-[2px]"><div class="text-slate-500">DẦU</div><strong class="${s.stock.fuel < 20 ? 'text-red-400' : 'text-amber-300'}">${s.stock.fuel}</strong></div>
            <div class="bg-[#0B0D11] p-1 rounded-[2px]"><div class="text-slate-500">T.LỬA</div><strong class="text-sky-300">${s.stock.missiles}</strong></div>
            <div class="bg-[#0B0D11] p-1 rounded-[2px]"><div class="text-slate-500">Y TẾ</div><strong class="text-[#A7D15A]">${s.stock.med}</strong></div>
            <div class="bg-[#0B0D11] p-1 rounded-[2px]"><div class="text-slate-500">QUÂN</div><strong class="text-teal-300">${s.stock.troops}</strong></div>
          </div>
        </div>
      `;
    }).join('');
  }

  // 5. Đoàn vận tải đang chạy (có thanh tiến độ % & km còn lại)
  const convBox = document.getElementById('active-convoys-list');
  const drvEl = document.getElementById('log-driver-summary');
  const freeD = typeof getFreeDrivers === 'function' ? getFreeDrivers() : 10;
  const totD = typeof LOG_HR !== 'undefined' ? LOG_HR.driversTotal : 14;
  if (drvEl) drvEl.textContent = `Tổ lái: ${freeD}/${totD} • Đã giao: ${LOG_C2.convoysDelivered}`;

  if (convBox) {
    convBox.innerHTML = LOG_C2.convoys.length === 0
      ? `<div class="p-4 text-center mono text-[10.5px] text-slate-500">Chưa có đoàn vận tải nào đang chạy.<br/>Bấm <b>🚚 XE TẢI</b> ở Chỉ thị hoặc sang tab <b>🚀 LẬP CHUYẾN</b> để điều xe!</div>`
      : LOG_C2.convoys.map(c => {
        const dist = haversineKm(c.lat, c.lng, c.destLat, c.destLng);
        const tot = c.totalDistKm || Math.max(dist, 1);
        const pct = Math.max(2, Math.min(99, Math.round((1 - dist / tot) * 100)));
        const etaSec = (dist / Math.max(10, c.speedKmh)) * 3600;
        const ico = c.mode === 'TRAIN' ? '🚂' : (c.mode === 'HELI' ? '🚁' : (c.mode === 'SHIP' ? '🚢' : '🚚'));
        return `
          <div class="border border-[#C4B89E] bg-[#F1EBDD] rounded-[4px] p-2.5 mono text-[10px] space-y-1.5 cursor-pointer hover:border-[#2E5233]" onclick="switchView('map'); panMapTo(${c.lat}, ${c.lng})">
            <div class="flex items-center justify-between gap-2">
              <span class="font-bold text-[#1F2A22]">${ico} ${c.id}: ${c.originName} → ${c.targetName}</span>
              <span class="font-bold text-[#2E5233]">${pct}% • ETA ${formatDuration(etaSec)}</span>
            </div>
            <div class="w-full h-2 bg-[#DED6C3] rounded-full overflow-hidden">
              <div class="h-full bg-[#2E5233]" style="width:${pct}%"></div>
            </div>
            <div class="flex items-center justify-between text-[9.5px] text-[#556157]">
              <span>Hàng: <strong>${c.qty} ${c.cargoCode}</strong>${c.troops ? ` + ${c.troops} quân` : ''}</span>
              <span>Còn ${dist.toFixed(1)} km • HP ${c.hp}%</span>
            </div>
          </div>
        `;
      }).join('');
  }
}

function switchLogisticsSubTab(tab) {
  ['active', 'dispatch', 'infra'].forEach(t => {
    const pane = document.getElementById('log-tab-' + t);
    const btn = document.getElementById('btn-logtab-' + t);
    if (pane) pane.classList.toggle('hidden', t !== tab);
    if (btn) btn.classList.toggle('active', t === tab);
  });
  if (tab === 'dispatch') refreshDispatchDropdowns(true);
  renderDispatchView();
}

function refreshDispatchDropdowns(force = false) {
  const selOrig = document.getElementById('disp-origin-select');
  const selTarget = document.getElementById('disp-target-select');
  const selCargo = document.getElementById('disp-cargo-select');
  // Không ghi đè dropdown khi người dùng đang tương tác trên điện thoại/máy tính!
  const activeTag = document.activeElement ? document.activeElement.tagName : '';
  if (!force && (activeTag === 'SELECT' || activeTag === 'INPUT')) return;
  if (!force && selTarget && selTarget.options.length > 0 && selCargo && selCargo.options.length > 0) return;

  const origId = selOrig ? selOrig.value || 'KHO-TRUNG' : 'KHO-TRUNG';

  if (selTarget) {
    const cur = selTarget.value;
    const spOpts = LOG_C2.stagingPoints.map(s => `<option value="staging:${s.id}">⛺ ${s.code} — ${s.name}</option>`).join('');
    const depOpts = Object.values(LOG_C2.depots).map(d => `<option value="depot:${d.id}">🏛 ${d.code} — Chuyển kho Liên miền</option>`).join('');
    const unitOpts = UNITS.filter(u => u.side === 'friendly' && u.hp > 0 && u.code !== 'SUP')
      .map(u => `<option value="unit:${u.id}">🎯 ${u.callsign} (Đạn ${Math.round(u.ammoPct)}% / Dầu ${Math.round(u.fuelPct)}%)</option>`).join('');
    selTarget.innerHTML = `<optgroup label="Điểm Tập Kết Tiền Phương">${spOpts}</optgroup><optgroup label="Tổng kho Liên miền (Dùng Tàu hỏa / Tàu biển)">${depOpts}</optgroup><optgroup label="Đơn vị Tiền phương">${unitOpts}</optgroup>`;
    if (cur) selTarget.value = cur;
  }
  if (selCargo) {
    const cur = selCargo.value;
    selCargo.innerHTML = WAREHOUSE.map(w => `<option value="${w.code}">${w.code} — ${w.name} (${origId}: ${getDepotStock(origId, w.code)})</option>`).join('');
    if (cur) selCargo.value = cur;
  }
}

async function submitCustomConvoyForm() {
  const originDepot = document.getElementById('disp-origin-select')?.value || 'KHO-TRUNG';
  const targetVal = document.getElementById('disp-target-select')?.value || '';
  const cargoCode = document.getElementById('disp-cargo-select')?.value || 'LOG-FUEL';
  const qty = parseInt(document.getElementById('disp-qty-input')?.value || '8', 10) || 8;
  const troops = parseInt(document.getElementById('disp-troops-input')?.value || '0', 10) || 0;
  const mode = document.getElementById('disp-mode-select')?.value || 'TRUCK';
  const protection = document.getElementById('disp-prot-select')?.value || 'STANDARD';
  const [targetType, targetId] = targetVal.split(':');
  if (!targetId) { showToast('Hãy chọn Điểm đến!'); return; }
  const ok = await dispatchLogisticsConvoy({ originDepot, targetType, targetId, cargoCode, qty, troops, mode, protection });
  if (ok) switchLogisticsSubTab('active');
}

function renderLogisticsC2All() {
  updateLogisticsHeaderStrip();
  renderFactoriesView();
  renderDispatchView();
  refreshDispatchDropdowns();
  if (typeof renderLogisticsHRView === 'function') renderLogisticsHRView();
}
