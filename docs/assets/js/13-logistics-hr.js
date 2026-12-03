// STRATCOM LOGISTICS C2 — 13-logistics-hr.js
// 3-Tier Logistics Personnel & Command Hierarchy:
// Tier 1: Cấp Cục (3 Cục trưởng Tổng cục Hậu cần)
// Tier 2: Cấp Đơn vị (6 Quản đốc Xưởng, 4 Chủ nhiệm Tập kết, 2 Đội trưởng Vận tải/Công binh) + Bổ nhiệm / Cách chức
// Tier 3: Phân bổ Nhân lực (Công nhân/Kỹ sư Xưởng, Tổ lái Vận tải, Đội Công binh)

const LOG_HR = {
  bureaus: [],
  unitManagers: [],
  candidates: [],
  workersTotal: 180,
  driversTotal: 14,
  engineersTotal: 5,
  corruptionTickSec: 0,
  activePersonnelTab: 'hr' // 'hr' | 'roster'
};

const HR_SURNAMES = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Phan', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương', 'Lý', 'Trịnh', 'Đào'];
const HR_MIDS = ['Văn', 'Hữu', 'Đức', 'Minh', 'Quốc', 'Xuân', 'Công', 'Trọng', 'Thanh', 'Ngọc', 'Tiến', 'Anh'];
const HR_GIVENS = ['Hùng', 'Cường', 'Thắng', 'Dũng', 'Kiên', 'Tùng', 'Sơn', 'Bình', 'Toàn', 'Phong', 'Lâm', 'Hải', 'Nam', 'Quân', 'Vinh', 'Khánh', 'Đạt', 'Phúc'];

function _hrRand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function _hrPickName(used) {
  for (let i = 0; i < 40; i++) {
    const n = `${HR_SURNAMES[_hrRand(0, HR_SURNAMES.length - 1)]} ${HR_MIDS[_hrRand(0, HR_MIDS.length - 1)]} ${HR_GIVENS[_hrRand(0, HR_GIVENS.length - 1)]}`;
    if (!used.has(n)) { used.add(n); return n; }
  }
  return `Nguyễn Đức Bình ${_hrRand(10, 99)}`;
}

function _makeOfficer(id, roleTitle, unitId, tier, rank, used, profile = 'BALANCED') {
  const name = _hrPickName(used);
  let skill, discipline, integrity, trait;
  if (profile === 'ELITE') {
    skill = _hrRand(82, 95); discipline = _hrRand(80, 94); integrity = _hrRand(82, 96);
    trait = 'Tinh nhuệ • Liêm chính';
  } else if (profile === 'CORRUPT') {
    skill = _hrRand(48, 66); discipline = _hrRand(45, 62); integrity = _hrRand(28, 46);
    trait = 'Nguy cơ rút ruột / đội chi phí';
  } else {
    skill = _hrRand(66, 84); discipline = _hrRand(65, 84); integrity = _hrRand(68, 88);
    trait = 'Ổn định • Bài bản';
  }
  return { id, roleTitle, unitId, tier, rank, name, skill, discipline, integrity, trait, flagged: false };
}

function initLogisticsHR() {
  const used = new Set();
  // Tầng 1: Cấp Cục (3 Cục trưởng Tổng cục Hậu cần)
  LOG_HR.bureaus = [
    _makeOfficer('BUR-IND', 'Cục trưởng Cục Công nghiệp QP', 'BUREAU_IND', 1, 'Thiếu tướng', used, 'ELITE'),
    _makeOfficer('BUR-TRN', 'Cục trưởng Cục Vận tải Quân sự', 'BUREAU_TRN', 1, 'Đại tá', used, 'BALANCED'),
    _makeOfficer('BUR-QTR', 'Cục trưởng Cục Quân nhu & Kho tàng', 'BUREAU_QTR', 1, 'Đại tá', used, 'BALANCED')
  ];

  // Tầng 2: Cấp Đơn vị (6 Quản đốc Xưởng + 4 Chủ nhiệm Tập kết + 2 Đội trưởng)
  // Cố tình để 2 vị trí có dấu hiệu yếu/thiếu liêm chính để người chơi phát hiện & cách chức!
  LOG_HR.unitManagers = [
    _makeOfficer('MGR-Z111', 'Quản đốc Nhà máy Z111', 'FAC-Z111', 2, 'Thượng tá', used, 'ELITE'),
    _makeOfficer('MGR-Z113', 'Quản đốc Nhà máy Z113', 'FAC-Z113', 2, 'Trung tá', used, 'BALANCED'),
    _makeOfficer('MGR-Z131', 'Quản đốc Nhà máy A31/Z131', 'FAC-Z131', 2, 'Thượng tá', used, 'ELITE'),
    _makeOfficer('MGR-X55',  'Quản đốc Xưởng Z153/X55', 'FAC-X55', 2, 'Trung tá', used, 'CORRUPT'),
    _makeOfficer('MGR-DQ',   'Quản đốc Lọc dầu Dung Quất', 'FAC-DQ', 2, 'Thượng tá', used, 'BALANCED'),
    _makeOfficer('MGR-MED',  'Giám đốc Xưởng Quân y 175', 'FAC-MED', 2, 'Trung tá', used, 'ELITE'),
    _makeOfficer('MGR-HV',   'Chủ nhiệm TK-Hòa Vang', 'FOB-HV', 2, 'Thiếu tá', used, 'ELITE'),
    _makeOfficer('MGR-ST',   'Chủ nhiệm TK-Tiên Sa', 'FOB-ST', 2, 'Trung tá', used, 'BALANCED'),
    _makeOfficer('MGR-QT',   'Chủ nhiệm TK-Đông Hà', 'FOB-QT', 2, 'Thiếu tá', used, 'CORRUPT'),
    _makeOfficer('MGR-QN',   'Chủ nhiệm TK-Quảng Ngãi', 'FOB-QN', 2, 'Thiếu tá', used, 'BALANCED'),
    _makeOfficer('MGR-TRN',  'Đội trưởng Vận tải Chiến lược', 'TEAM-TRN', 2, 'Trung tá', used, 'ELITE'),
    _makeOfficer('MGR-ENG',  'Đội trưởng Công binh Cầu đường', 'TEAM-ENG', 2, 'Trung tá', used, 'BALANCED')
  ];

  // Cán bộ Dự nguồn (để bổ nhiệm thay thế khi cách chức)
  LOG_HR.candidates = [
    _makeOfficer('CAND-1', 'Kỹ sư trưởng Dự nguồn', null, 0, 'Trung tá', used, 'ELITE'),
    _makeOfficer('CAND-2', 'Phó Chủ nhiệm Hậu cần', null, 0, 'Thiếu tá', used, 'ELITE'),
    _makeOfficer('CAND-3', 'Trưởng phòng Kỹ thuật', null, 0, 'Thượng tá', used, 'BALANCED'),
    _makeOfficer('CAND-4', 'Phó Đội trưởng Công binh', null, 0, 'Thiếu tá', used, 'ELITE')
  ];

  LOG_HR.workersTotal = 180;
  LOG_HR.driversTotal = 14;
  LOG_HR.engineersTotal = 5;
  LOG_HR.corruptionTickSec = 0;

  renderLogisticsHRView();
}

// ==================== HỆ SỐ TÁC ĐỘNG THỰC TẾ CỦA CẤP QUẢN LÝ ====================
function getBureau(id) { return LOG_HR.bureaus.find(b => b.id === id); }
function getUnitManager(unitId) { return LOG_HR.unitManagers.find(m => m.unitId === unitId); }

function getAllocatedWorkersTotal() {
  if (typeof LOG_C2 === 'undefined') return 0;
  return LOG_C2.factories.reduce((s, f) => s + (f.workers || 0), 0);
}

function getFreeWorkers() {
  return Math.max(0, LOG_HR.workersTotal - getAllocatedWorkersTotal());
}

function getBusyDrivers() {
  if (typeof LOG_C2 === 'undefined') return 0;
  return LOG_C2.convoys.reduce((s, c) => s + (c.mode === 'TRAIN' ? 2 : 1), 0);
}

function getFreeDrivers() {
  return Math.max(0, LOG_HR.driversTotal - getBusyDrivers());
}

function getBusyEngineers() {
  if (typeof LOG_C2 === 'undefined') return 0;
  const brgBusy = (LOG_C2.railBridges || []).filter(b => b.repairing).length;
  const facBusy = (LOG_C2.factories || []).filter(f => f.repairing).length;
  return brgBusy + facBusy;
}

function getFreeEngineers() {
  return Math.max(0, LOG_HR.engineersTotal - getBusyEngineers());
}

function getFactorySpeedMult(facId) {
  const bur = getBureau('BUR-IND');
  const mgr = getUnitManager(facId);
  const fac = typeof LOG_C2 !== 'undefined' ? LOG_C2.factories.find(f => f.id === facId) : null;
  const workers = fac ? (fac.workers || 25) : 25;
  const workerMult = Math.max(0.35, Math.min(1.65, workers / 30)); // 30 thợ = 1.0x, 50 thợ = 1.65x
  const burMult = bur ? (0.80 + (bur.skill / 100) * 0.35) : 1.0;
  const mgrMult = mgr ? (0.75 + (mgr.skill / 100) * 0.45) : 1.0;
  return +(workerMult * burMult * mgrMult).toFixed(2);
}

function getFactoryCostMult(facId) {
  const bur = getBureau('BUR-IND');
  const mgr = getUnitManager(facId);
  let mult = 1.0;
  if (bur) mult *= (1.12 - (bur.integrity / 100) * 0.20);
  if (mgr && mgr.integrity < 55) mult *= 1.25; // Quản đốc thiếu liêm chính gây đội chi phí +25%!
  return +mult.toFixed(2);
}

function getConvoySpeedMult() {
  const bur = getBureau('BUR-TRN');
  const mgr = getUnitManager('TEAM-TRN');
  const bM = bur ? (0.85 + (bur.skill / 100) * 0.25) : 1.0;
  const mM = mgr ? (0.85 + (mgr.skill / 100) * 0.28) : 1.0;
  return +(bM * mM).toFixed(2);
}

function getImportDiscountMult() {
  const bur = getBureau('BUR-QTR');
  if (!bur) return 1.0;
  return +(1.10 - (bur.integrity / 100) * 0.18).toFixed(2);
}

function getEngineerRepairSpeedMult() {
  const mgr = getUnitManager('TEAM-ENG');
  return mgr ? +(0.75 + (mgr.skill / 100) * 0.55).toFixed(2) : 1.0;
}

function getStagingCamoMult(stagingId) {
  const mgr = getUnitManager(stagingId);
  return mgr ? +(1.2 - (mgr.discipline / 100) * 0.5).toFixed(2) : 1.0;
}

// ==================== THAO TÁC PHÂN BỔ NHÂN LỰC & CÁCH CHỨC / BỔ NHIỆM ====================
function adjustFactoryWorkers(facId, delta) {
  if (typeof LOG_C2 === 'undefined') return;
  const fac = LOG_C2.factories.find(f => f.id === facId);
  if (!fac) return;
  if (delta > 0) {
    const avail = getFreeWorkers();
    const add = Math.min(delta, avail, 60 - (fac.workers || 0));
    if (add <= 0) { showToast('Hết công nhân kỹ thuật dự trữ! Hãy rút từ xưởng rảnh hoặc tuyển thêm.'); return; }
    fac.workers = (fac.workers || 0) + add;
  } else {
    const sub = Math.min(Math.abs(delta), Math.max(0, (fac.workers || 0) - 10));
    if (sub <= 0) { showToast('Mỗi xưởng cần duy trì tối thiểu 10 công nhân trực dây chuyền!'); return; }
    fac.workers -= sub;
  }
  if (typeof renderFactoriesView === 'function') renderFactoriesView();
  renderLogisticsHRView();
}

function recruitLogisticsCrew(kind) {
  const cfg = {
    workers: { cost: 22, add: 20, label: '+20 Công nhân / Kỹ sư xưởng' },
    drivers: { cost: 18, add: 3,  label: '+3 Tổ lái Xe tải / Tổ bay vận tải' },
    engineers: { cost: 25, add: 1, label: '+1 Đội Công binh Cầu đường' }
  }[kind];
  if (!cfg) return;
  if (SIM.budgetB < cfg.cost) { showToast(`Cần ${cfg.cost} Tỷ VNĐ để tuyển ${cfg.label}!`); return; }
  SIM.budgetB = Math.round((SIM.budgetB - cfg.cost) * 10) / 10;
  if (kind === 'workers') LOG_HR.workersTotal += cfg.add;
  else if (kind === 'drivers') LOG_HR.driversTotal += cfg.add;
  else if (kind === 'engineers') LOG_HR.engineersTotal += cfg.add;

  addC2Log(`[NHÂN SỰ HẬU CẦN] Tuyển mới ${cfg.label} (-${cfg.cost} Tỷ VNĐ).`);
  showToast(`Đã bổ sung ${cfg.label}!`);
  updateBudgetUI();
  renderLogisticsHRView();
}

function replaceLogisticsOfficer(officerId) {
  if (LOG_HR.candidates.length === 0) {
    // Tạo thêm cán bộ dự nguồn mới
    const used = new Set([...LOG_HR.bureaus, ...LOG_HR.unitManagers].map(x => x.name));
    LOG_HR.candidates.push(_makeOfficer('CAND-' + Date.now(), 'Cán bộ Dự nguồn', null, 0, 'Trung tá', used, 'ELITE'));
  }
  const cand = LOG_HR.candidates.shift();
  const list = LOG_HR.bureaus.some(b => b.id === officerId) ? LOG_HR.bureaus : LOG_HR.unitManagers;
  const idx = list.findIndex(o => o.id === officerId);
  if (idx === -1) return;
  const old = list[idx];
  const cost = old.tier === 1 ? 30 : 15;
  if (SIM.budgetB < cost) {
    LOG_HR.candidates.unshift(cand);
    showToast(`Cần ${cost} Tỷ VNĐ chi phí luân chuyển / bổ nhiệm cán bộ mới!`);
    return;
  }
  SIM.budgetB = Math.round((SIM.budgetB - cost) * 10) / 10;
  list[idx] = {
    ...cand,
    id: old.id,
    roleTitle: old.roleTitle,
    unitId: old.unitId,
    tier: old.tier,
    rank: old.rank,
    flagged: false
  };
  // Bổ sung 1 ứng viên mới vào bể dự nguồn
  const used = new Set([...LOG_HR.bureaus, ...LOG_HR.unitManagers, ...LOG_HR.candidates].map(x => x.name));
  LOG_HR.candidates.push(_makeOfficer('CAND-' + _hrRand(100, 999), 'Cán bộ Dự nguồn', null, 0, 'Thiếu tá', used, Math.random() < 0.7 ? 'ELITE' : 'BALANCED'));

  addC2Log(`[BỔ NHIỆM CÁN BỘ] Cách chức ${old.rank} ${old.name} (${old.roleTitle}) — Bổ nhiệm ${list[idx].rank} ${list[idx].name} (Chuyên môn ${list[idx].skill}, Liêm chính ${list[idx].integrity}).`);
  showToast(`Đã thay ${old.name} bằng ${list[idx].name}!`);
  updateBudgetUI();
  renderLogisticsHRView();
  if (typeof renderFactoriesView === 'function') renderFactoriesView();
}

function tickLogisticsHR(dtSec) {
  // Kiểm tra sự cố thất thoát do quản đốc / chủ nhiệm thiếu liêm chính (< 55)
  LOG_HR.corruptionTickSec += dtSec;
  if (LOG_HR.corruptionTickSec < 3600) return; // Mỗi 1 giờ mô phỏng
  LOG_HR.corruptionTickSec = 0;

  LOG_HR.unitManagers.forEach(m => {
    if (m.integrity < 55 && Math.random() < 0.45) {
      m.flagged = true;
      const leakB = _hrRand(6, 16);
      SIM.budgetB = Math.max(0, Math.round((SIM.budgetB - leakB) * 10) / 10);
      addC2Log(`[THANH TRA PHÁT HIỆN] ${m.roleTitle} (${m.rank} ${m.name}, Liêm chính ${m.integrity}) gây thất thoát -${leakB} Tỷ VNĐ! Khuyến nghị CÁCH CHỨC ngay tại tab [INT/HR].`);
      showToast(`CẢNH BÁO THẤT THOÁT: ${m.roleTitle} (-${leakB}T)! Vào tab Nhân sự để cách chức.`);
      updateBudgetUI();
    }
  });
}

// ==================== GIAO DIỆN QUẢN TRỊ NHÂN SỰ & CẤP QUẢN LÝ HẬU CẦN ====================
function switchPersonnelSubTab(tab) {
  LOG_HR.activePersonnelTab = tab;
  const hrPane = document.getElementById('pane-logistics-hr');
  const rosterPane = document.getElementById('pane-frontline-roster');
  const b1 = document.getElementById('btn-subtab-hr');
  const b2 = document.getElementById('btn-subtab-roster');
  if (hrPane) hrPane.classList.toggle('hidden', tab !== 'hr');
  if (rosterPane) rosterPane.classList.toggle('hidden', tab !== 'roster');
  if (b1) b1.classList.toggle('active', tab === 'hr');
  if (b2) b2.classList.toggle('active', tab === 'roster');
  if (tab === 'hr') renderLogisticsHRView();
  else if (typeof applyPersonnelFilters === 'function') applyPersonnelFilters();
}

function _renderOfficerCard(o) {
  const warn = o.integrity < 55 || o.flagged;
  return `
    <div class="border ${warn ? 'border-red-500/70 bg-red-950/20' : 'border-[#23272F] bg-[#12151B]'} rounded-[3px] p-2.5 flex flex-col gap-1.5">
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0">
          <div class="mono text-[9.5px] font-bold ${warn ? 'text-red-400' : 'text-[#A7D15A]'} uppercase truncate">${o.roleTitle}</div>
          <div class="text-xs font-bold text-white truncate">${o.rank} ${o.name}</div>
          <div class="text-[10px] ${warn ? 'text-red-300' : 'text-slate-400'}">${warn ? '⚠ ' : ''}${o.trait}</div>
        </div>
        <button onclick="replaceLogisticsOfficer('${o.id}')" class="r-chip ${warn ? 'danger' : ''} shrink-0" title="Cách chức & bổ nhiệm cán bộ dự nguồn">
          ${warn ? '🚫 CÁCH CHỨC' : '🔄 THAY'}
        </button>
      </div>
      <div class="grid grid-cols-3 gap-1 mono text-[9.5px] text-center">
        <div class="bg-[#0B0D11] p-1 rounded-[2px]"><span class="text-slate-500">CHUYÊN MÔN</span><div class="font-bold ${o.skill >= 80 ? 'text-[#A7D15A]' : 'text-slate-200'}">${o.skill}</div></div>
        <div class="bg-[#0B0D11] p-1 rounded-[2px]"><span class="text-slate-500">KỶ LUẬT</span><div class="font-bold text-sky-300">${o.discipline}</div></div>
        <div class="bg-[#0B0D11] p-1 rounded-[2px]"><span class="text-slate-500">LIÊM CHÍNH</span><div class="font-bold ${o.integrity < 55 ? 'text-red-400' : 'text-teal-300'}">${o.integrity}</div></div>
      </div>
    </div>
  `;
}

function renderLogisticsHRView() {
  const poolBox = document.getElementById('hr-crew-pools');
  if (poolBox) {
    const freeW = getFreeWorkers();
    const freeD = getFreeDrivers();
    const freeE = getFreeEngineers();
    const res = typeof LOG_C2 !== 'undefined' ? LOG_C2.reservistPool : 0;
    const resReason = typeof LOG_C2 !== 'undefined' ? (LOG_C2.reservistStatusNote || 'Theo tình hình mặt trận') : '';
    poolBox.innerHTML = `
      <div class="tac-card p-2.5 flex items-center justify-between gap-2">
        <div>
          <div class="mono text-[9.5px] text-slate-400">👷 CÔNG NHÂN / KỸ SƯ XƯỞNG</div>
          <div class="mono text-sm font-bold text-[#A7D15A]">${getAllocatedWorkersTotal()} / ${LOG_HR.workersTotal} <span class="text-[10px] text-slate-400">(Rảnh: ${freeW})</span></div>
        </div>
        <button onclick="recruitLogisticsCrew('workers')" class="r-chip active">+20 THỢ (-22T)</button>
      </div>
      <div class="tac-card p-2.5 flex items-center justify-between gap-2">
        <div>
          <div class="mono text-[9.5px] text-slate-400">🚚 TỔ LÁI XE / TỔ BAY VẬN TẢI</div>
          <div class="mono text-sm font-bold text-amber-300">${freeD} / ${LOG_HR.driversTotal} <span class="text-[10px] text-slate-400">sẵn sàng</span></div>
        </div>
        <button onclick="recruitLogisticsCrew('drivers')" class="r-chip warn">+3 TỔ LÁI (-18T)</button>
      </div>
      <div class="tac-card p-2.5 flex items-center justify-between gap-2">
        <div>
          <div class="mono text-[9.5px] text-slate-400">🔧 ĐỘI CÔNG BINH CẦU ĐƯỜNG</div>
          <div class="mono text-sm font-bold text-sky-300">${freeE} / ${LOG_HR.engineersTotal} <span class="text-[10px] text-slate-400">sẵn sàng</span></div>
        </div>
        <button onclick="recruitLogisticsCrew('engineers')" class="r-chip">+1 ĐỘI (-25T)</button>
      </div>
      <div class="tac-card p-2.5 flex items-center justify-between gap-2">
        <div class="min-w-0">
          <div class="mono text-[9.5px] text-slate-400">🪖 QUÂN DỰ BỊ (THEO THỰC TẾ)</div>
          <div class="mono text-sm font-bold text-teal-300">${res.toLocaleString('vi-VN')} <span class="text-[9.5px] text-slate-400">chiến sĩ</span></div>
          <div class="text-[9.5px] text-slate-400 truncate">${resReason}</div>
        </div>
      </div>
    `;
  }

  const burBox = document.getElementById('hr-bureaus-grid');
  if (burBox) burBox.innerHTML = LOG_HR.bureaus.map(_renderOfficerCard).join('');

  const mgrBox = document.getElementById('hr-managers-grid');
  if (mgrBox) mgrBox.innerHTML = LOG_HR.unitManagers.map(_renderOfficerCard).join('');
}
