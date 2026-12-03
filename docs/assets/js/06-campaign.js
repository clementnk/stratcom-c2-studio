// STRATCOM C2 Studio — 06-campaign.js
// Classic script (not a module): all files share one global scope and load in numeric order.
// Top-level code must only *declare* things; cross-file calls happen later (events / window.onload).

// ==================== ĐÁNH GIÁ ĐIỀU KIỆN THẮNG / THUA ĐA CHIỀU ====================
function evaluateCampaignObjectives() {
  if (SIM.campaignEnded || SIM.sandboxMode || UNITS.length === 0) return;
  const avgControl = Math.round(CONTROL_ZONES.reduce((a, b) => a + b.controlPct, 0) / Math.max(1, CONTROL_ZONES.length));
  const hostilesAlive = UNITS.filter(u => u.side === 'hostile' && u.hp > 0).length;
  const coreFriendlyAlive = UNITS.filter(u => u.side === 'friendly' && u.code !== 'SUP' && u.hp > 0).length;
  const civTotal = SIM.losses.civDead + SIM.losses.civInjured;
  const elapsedDays = (SIM.timeMs - SIM.startMs) / (1000 * 3600 * 24);
  const r = SIM.rules;

  // 1. Kiểm tra các điều kiện THUA (DEFEAT)
  if (r.loseOnCoreWipe && coreFriendlyAlive === 0) {
    SIM.campaignEnded = true;
    SIM.campaignResult = 'DEFEAT';
    SIM.defeatReason = 'Toàn bộ lực lượng tác chiến chủ lực Quân Ta đã bị tiêu diệt.';
    SIM.speed = 0;
    setSpeed(0);
    SFX.alert();
    addC2Log(`[THẤT BẠI CHIẾN DỊCH] ${SIM.defeatReason}`);
    openObjectivesModal('DEFEAT');
    return;
  }

  if (r.maxCivLoss > 0 && civTotal >= r.maxCivLoss) {
    SIM.campaignEnded = true;
    SIM.campaignResult = 'DEFEAT';
    SIM.defeatReason = `Thương vong thường dân (${civTotal}) đã vượt ngưỡng cho phép (${r.maxCivLoss}).`;
    SIM.speed = 0;
    setSpeed(0);
    SFX.alert();
    addC2Log(`[THẤT BẠI CHIẾN DỊCH] ${SIM.defeatReason}`);
    openObjectivesModal('DEFEAT');
    return;
  }

  if (elapsedDays >= SIM.durationDays && avgControl < r.minControlPct) {
    SIM.campaignEnded = true;
    SIM.campaignResult = 'DEFEAT';
    SIM.defeatReason = `Hết thời hạn ${SIM.durationDays} ngày nhưng tỷ lệ kiểm soát địa bàn chỉ đạt ${avgControl}% (yêu cầu >= ${r.minControlPct}%).`;
    SIM.speed = 0;
    setSpeed(0);
    SFX.alert();
    addC2Log(`[THẤT BẠI CHIẾN DỊCH] ${SIM.defeatReason}`);
    openObjectivesModal('DEFEAT');
    return;
  }

  // 2. Kiểm tra các điều kiện THẮNG (VICTORY)
  if ((r.winByElimination && hostilesAlive === 0) || (elapsedDays >= SIM.durationDays && avgControl >= r.minControlPct)) {
    SIM.campaignEnded = true;
    SIM.campaignResult = 'VICTORY';
    SIM.defeatReason = '';
    SIM.speed = 0;
    setSpeed(0);
    SFX.ping();
    addC2Log(`[CHIẾN THẮNG CHIẾN DỊCH] Đã hoàn thành mục tiêu chiến lược "${SIM.scenarioName}"!`);
    openObjectivesModal('VICTORY');
  }
}

function openObjectivesModal(endStatus = null) {
  const status = endStatus || SIM.campaignResult;
  const avgControl = Math.round(CONTROL_ZONES.reduce((a, b) => a + b.controlPct, 0) / Math.max(1, CONTROL_ZONES.length));
  const hostilesAlive = UNITS.filter(u => u.side === 'hostile' && u.hp > 0).length;
  const coreFriendlyAlive = UNITS.filter(u => u.side === 'friendly' && u.code !== 'SUP' && u.hp > 0).length;
  const civTotal = SIM.losses.civDead + SIM.losses.civInjured;
  const elapsedDays = Math.max(0, (SIM.timeMs - SIM.startMs) / (1000 * 3600 * 24));
  const r = SIM.rules;

  let bannerHtml = '';
  if (status === 'VICTORY') {
    bannerHtml = `<div class="p-3 bg-[#94B94F]/20 border border-[#94B94F] text-[#A7D15A] mono font-bold text-xs rounded-[3px]">MISSION ACCOMPLISHED (CHIẾN THẮNG) — ĐÃ ĐẨY LÙI LỰC LƯỢNG ĐỐI PHƯƠNG & GIỮ VỮNG CHỦ QUYỀN!</div>`;
  } else if (status === 'DEFEAT') {
    bannerHtml = `<div class="p-3 bg-red-950/60 border border-red-500 text-red-300 mono text-xs rounded-[3px] space-y-1">
      <div class="font-bold text-red-400">MISSION FAILED (THẤT BẠI CHIẾN DỊCH)</div>
      <div>Lý do: ${SIM.defeatReason}</div>
    </div>`;
  }

  document.getElementById('objectives-body').innerHTML = `
    ${bannerHtml}
    <div class="border border-[#23272F] bg-[#0D0F13] p-3 rounded-[3px] space-y-1.5 text-[11px]">
      <div class="font-bold text-slate-100">Chiến dịch: ${SIM.scenarioName}</div>
      <div class="text-slate-400">Đối phương: ${SIM.enemyNation} • Thời gian: ${elapsedDays.toFixed(1)} / ${SIM.durationDays} ngày</div>
      <div class="mono text-slate-300">1. Kiểm soát địa bàn chiến lược: <strong class="${avgControl >= r.minControlPct ? 'text-[#A7D15A]' : 'text-red-400'}">${avgControl}%</strong> (Yêu cầu >= ${r.minControlPct}%)</div>
      <div class="mono text-slate-300">2. Lực lượng đối phương còn lại: <strong class="text-red-400">${hostilesAlive} cụm</strong> ${r.winByElimination ? '(Diệt hết = Thắng ngay)' : '(Theo thời hạn)'}</div>
      <div class="mono text-slate-300">3. Lực lượng chủ lực Quân Ta: <strong class="text-[#A7D15A]">${coreFriendlyAlive} đơn vị</strong> ${r.loseOnCoreWipe ? '(Về 0 = Thua ngay)' : ''}</div>
      <div class="mono text-slate-300">4. Giới hạn thương vong thường dân: <strong class="text-[#D4A74A]">${civTotal} / ${r.maxCivLoss === 0 ? 'Không giới hạn' : r.maxCivLoss}</strong></div>
    </div>
  `;
  document.getElementById('modal-objectives').classList.add('open');
}

// ==================== LƯU / TẢI BỀN VỮNG SQLITE & XUẤT JSON ====================
// Save format versioning. Bump SAVE_SCHEMA when the payload shape changes and add a step to migrateSave().
// Saves without a `format` block are legacy v9.x saves = schema 1.
const SAVE_SCHEMA = 1;
let APP_VERSION_STR = 'v9.7';
function saveFormatBlock() {
  return { schema: SAVE_SCHEMA, app: APP_VERSION_STR, savedAt: new Date().toISOString() };
}
function migrateSave(data) {
  const schema = (data && data.format && data.format.schema) || 1;
  if (schema > SAVE_SCHEMA) {
    const from = (data.format && data.format.app) || 'phiên bản mới hơn';
    throw new Error(`Bản lưu tạo bởi ${from} (định dạng #${schema}) — bản ${APP_VERSION_STR} chỉ đọc được tới định dạng #${SAVE_SCHEMA}. Hãy cập nhật ứng dụng.`);
  }
  // (future) if (schema < 2) { ...upgrade data in place... }
  if (!data.sim || !Array.isArray(data.units) || !Array.isArray(data.zones)) {
    throw new Error('Dữ liệu không đúng định dạng Snapshot của STRATCOM');
  }
  return data;
}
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
    const info = meta ? `${meta.scenario_name} • ${meta.sim_time} (Lưu: ${meta.saved_at} • ${meta.app_version || '≤v9.6'})` : 'Ô lưu SQLite trống';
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
    format: saveFormatBlock(),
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
    const res = await fetch(`/api/saves/${slot}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `HTTP ${res.status}`);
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
    const data = migrateSave(await res.json());
    applyLoadedSnapshotData(data);
    closeModal('modal-save');
    showToast(`Đã khôi phục chiến dịch từ SQLite Slot #${slot}`);
  } catch (e) {
    showToast('Lỗi tải SQLite: ' + e.message);
  }
}

function applyLoadedSnapshotData(data) {
  clearAllProjectiles();
  SIM.timeMs = data.sim.timeMs || SIM.timeMs;
  SIM.startMs = data.sim.startMs || SIM.startMs;
  SIM.durationDays = data.sim.durationDays || SIM.durationDays;
  SIM.budgetB = data.sim.budgetB ?? SIM.budgetB;
  SIM.scenarioName = data.sim.scenarioName || SIM.scenarioName;
  SIM.enemyNation = data.sim.enemyNation || SIM.enemyNation;
  SIM.campaignEnded = !!data.sim.campaignEnded;
  SIM.campaignResult = data.sim.campaignResult || null;
  SIM.defeatReason = data.sim.defeatReason || '';
  if (data.sim.rules) SIM.rules = { ...SIM.rules, ...data.sim.rules };
  if (data.sim.weather) SIM.weather = { ...SIM.weather, ...data.sim.weather };
  SIM.losses = data.sim.losses || SIM.losses;
  SIM.lootItems = data.sim.lootItems || [];
  UNITS = data.units;
  CONTROL_ZONES = data.zones;

  if (Array.isArray(data.alifeStates)) {
    data.alifeStates.forEach(st => {
      const az = ALIFE_ZONES.find(x => x.id === st.id);
      if (az) {
        az.mobilized = !!st.mobilized;
        if (typeof st.pop === 'number') az.pop = st.pop;
        if (typeof st.evacPct === 'number') az.evacPct = st.evacPct;
      }
    });
  }
  if (Array.isArray(data.warehouse)) {
    data.warehouse.forEach(w => {
      const cur = WAREHOUSE.find(x => x.code === w.code);
      if (cur) cur.stock = w.stock;
    });
  }

  document.getElementById('strip-scen-name').textContent = SIM.scenarioName;
  document.getElementById('strip-budget').textContent = SIM.budgetB.toLocaleString('vi-VN') + ' TỶ';
  updateWeatherUI();
  renderWeatherZoneOnMap();
  updateLossStripUI();
  renderControlZones();
  renderALifeZones();
  renderAllUnitsOnMap();
  if (SIM.activeView === 'logistics') renderLogisticsTable();
}

function downloadSaveSnapshot() {
  const payload = {
    format: saveFormatBlock(),
    sim: SIM,
    units: UNITS,
    zones: CONTROL_ZONES,
    alifeStates: ALIFE_ZONES.map(az => ({ id: az.id, mobilized: az.mobilized, pop: az.pop, evacPct: az.evacPct })),
    warehouse: WAREHOUSE
  };
  triggerDownload('stratcom_snapshot.json', JSON.stringify(payload, null, 2));
}

function importSaveSnapshot(inputEl) {
  const file = inputEl.files && inputEl.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = migrateSave(JSON.parse(e.target.result));
      applyLoadedSnapshotData(data);
      closeModal('modal-save');
      addC2Log(`[SNAPSHOT] Đã khôi phục thành công chiến dịch "${SIM.scenarioName}" từ tệp ${file.name}.`);
      showToast(`Đã nạp thành công Snapshot: ${file.name}`);
    } catch (err) {
      showToast('Lỗi đọc tệp Snapshot JSON: ' + err.message);
    } finally {
      inputEl.value = '';
    }
  };
  reader.readAsText(file);
}

function openExportModal() {
  const spec = {
    project: `STRATCOM C2 STUDIO ${APP_VERSION_STR}`,
    architecture: 'CMO (Sensors, ROE/EMCON, Ballistic/SAM Combat & Point Defense) x CO2 (Order Delay, Prep Time, HQ Auto-Planning, Requisition) + Dynamic Weather/Disasters',
    mapSpec: { provider: 'ESRI World Imagery IR & World Topography 2026', offlineTarget: 'MapLibre GL + Vietnam 2026 PMTiles + SRTM DEM' },
    campaignRules: SIM.rules,
    weatherSystem: { current: SIM.weather, profiles: WEATHER_PROFILES },
    simulationState: { time: formatSimTime(SIM.timeMs), scenario: SIM.scenarioName, budgetB: SIM.budgetB, losses: SIM.losses },
    strategicBases: STRATEGIC_BASES,
    units: UNITS,
    controlZones: CONTROL_ZONES,
    alifeAndMilitiaZones: ALIFE_ZONES,
    warehouse: WAREHOUSE,
    personnelCount: SQLITE_TOTAL_SOLDIERS
  };
  document.getElementById('export-json-text').value = JSON.stringify(spec, null, 2);
  document.getElementById('modal-export').classList.add('open');
}

function copyExportJSON() {
  const ta = document.getElementById('export-json-text');
  ta.select();
  document.execCommand('copy');
  showToast('Đã sao chép đặc tả JSON vào bộ nhớ tạm!');
}

function downloadExportJSON() {
  triggerDownload('stratcom_v88_antigravity.json', document.getElementById('export-json-text').value);
}

function triggerDownload(filename, content) {
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ==================== TIỆN ÍCH CHUNG, ĐIỀU HƯỚNG & ĐỒNG HỒ ====================
function toggleViewDropdown() {
  document.getElementById('view-dropdown-panel').classList.toggle('open');
}

function switchView(view) {
  SIM.activeView = view;
  const ddPanel = document.getElementById('view-dropdown-panel');
  if (ddPanel) ddPanel.classList.remove('open');
  ['map', 'factories', 'logistics', 'personnel'].forEach(v => {
    const el = document.getElementById('view-' + v);
    if (el) el.classList.toggle('hidden', v !== view);
  });
  document.querySelectorAll('.nav-dd-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.view === view);
  });
  const labels = {
    map: '[COP] BẢN ĐỒ & VẬN TẢI',
    factories: '[FAC] XƯỞNG & ĐẶT MUA',
    logistics: '[LOG] CHỈ THỊ & ĐIỀU PHỐI',
    personnel: '[INT] MẶT TRẬN & QUÂN SỐ'
  };
  const lblEl = document.getElementById('cur-view-label');
  if (lblEl) lblEl.textContent = labels[view] || '[COP] BẢN ĐỒ & VẬN TẢI';
  if (view === 'map' && map) {
    setTimeout(() => { map.resize(); layoutATCLabels(); if (typeof renderConvoysOnMap === 'function') renderConvoysOnMap(); }, 80);
  } else if (view === 'factories') {
    if (typeof renderFactoriesView === 'function') renderFactoriesView();
    renderLogisticsTable();
    renderShipmentList();
  } else if (view === 'logistics') {
    if (typeof renderDispatchView === 'function') renderDispatchView();
    if (typeof refreshDispatchDropdowns === 'function') refreshDispatchDropdowns();
  } else if (view === 'personnel') {
    if (typeof renderLogisticsHRView === 'function') renderLogisticsHRView();
    if (typeof LOG_HR !== 'undefined' && LOG_HR.activePersonnelTab === 'roster') applyPersonnelFilters();
  }
}

function setSpeed(spd) {
  SIM.speed = spd;
  document.querySelectorAll('.speed-btn').forEach(b => {
    const active = parseInt(b.dataset.spd, 10) === spd;
    b.className = active
      ? 'speed-btn px-1.5 py-0.5 text-[9.5px] mono font-bold bg-[#94B94F]/20 text-[#A7D15A] border border-[#94B94F]/50 rounded-[2px]'
      : 'speed-btn px-1.5 py-0.5 text-[9.5px] mono font-bold text-slate-400 hover:text-white';
  });
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

function addC2Log(msg, skipPersist = false) {
  const box = document.getElementById('c2-log-list');
  if (!box) return;
  const d = new Date(SIM.timeMs);
  const ts = d.toTimeString().slice(0, 8);
  const row = document.createElement('div');
  row.innerHTML = `<span class="text-slate-500">[${ts}]</span> ${msg}`;
  box.prepend(row);
  while (box.children.length > 80) box.removeChild(box.lastChild);
  if (!skipPersist) {
    c2LogQueue.push({ sim_time: formatSimTime(SIM.timeMs), message: msg });
  }
}

// Battle logs are persisted in batches (one HTTP request + one SQLite transaction every few seconds)
// instead of one request per log line.
function flushC2Logs(onUnload = false) {
  if (c2LogQueue.length === 0) return;
  const body = JSON.stringify({ entries: c2LogQueue.splice(0, c2LogQueue.length) });
  if (onUnload && navigator.sendBeacon) {
    navigator.sendBeacon('/api/logs/batch', new Blob([body], { type: 'application/json' }));
    return;
  }
  fetch('/api/logs/batch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body
  }).catch(() => {});
}
setInterval(flushC2Logs, 3000);
window.addEventListener('pagehide', () => flushC2Logs(true));

// Liveness heartbeat: lets the desktop launcher exit when this page is closed (default-browser mode)
function sendHeartbeat() { fetch('/api/heartbeat', { method: 'POST' }).catch(() => {}); }
setInterval(sendHeartbeat, 15000);
window.addEventListener('pageshow', sendHeartbeat);
window.addEventListener('pagehide', () => { if (navigator.sendBeacon) navigator.sendBeacon('/api/bye', ''); });

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.style.display = 'none'; }, 3200);
}

let lastClockSec = -1;
function updateClockDisplay() {
  // Runs every frame: only touch the DOM when the displayed second changes
  const sec = Math.floor(SIM.timeMs / 1000);
  if (sec === lastClockSec) return;
  lastClockSec = sec;
  const d = new Date(SIM.timeMs);
  const el1 = document.getElementById('sim-clock');
  const el2 = document.getElementById('hud-time-big');
  if (el1) el1.textContent = formatSimTime(SIM.timeMs);
  if (el2) el2.textContent = d.toTimeString().slice(0, 8);
}

function formatSimTime(ms) {
  const d = new Date(ms);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy} ${d.toTimeString().slice(0, 8)}`;
}

function formatDuration(sec) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

document.addEventListener('click', (e) => {
  const dd = document.getElementById('view-dropdown');
  if (dd && !dd.contains(e.target)) {
    document.getElementById('view-dropdown-panel').classList.remove('open');
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'F1') { e.preventDefault(); switchView('map'); }
  else if (e.key === 'F2') { e.preventDefault(); switchView('factories'); }
  else if (e.key === 'F3') { e.preventDefault(); switchView('logistics'); }
  else if (e.key === 'F4') { e.preventDefault(); switchView('personnel'); }
  else if (e.key === 'Escape') {
    hideContextMenu();
    if (SIM.losMode) toggleLosTool();
  }
});
