// STRATCOM C2 Studio — 10-sandbox.js
// 2-Side Sandbox Mode: freely spawn & command both Friendly (Blue/Green) and Hostile (Red) forces.
// Red side is intentionally streamlined (spawn unit/HQ, move, set target, hold, delete — no detailed logistics/personnel clutter).

const SANDBOX_UNIT_TEMPLATES = {
  HQ:  { nameF: 'Sở Chỉ huy Tiền phương (HQ)', nameH: 'Sở Chỉ huy Đối phương (OPFOR-HQ)', domain: 'land', code: 'HQ',  speedKmh: 35,  radarKm: 60,  weaponRangeKm: 12,  altText: '' },
  INF: { nameF: 'Tiểu đoàn Bộ binh Cơ giới',   nameH: 'Tiểu đoàn Bộ binh Địch',           domain: 'land', code: 'INF', speedKmh: 18,  radarKm: 20,  weaponRangeKm: 10,  altText: '' },
  ARM: { nameF: 'Tiểu đoàn Tăng T-90S',        nameH: 'Cụm Tăng Thiết giáp Địch',         domain: 'land', code: 'ARM', speedKmh: 48,  radarKm: 25,  weaponRangeKm: 14,  altText: '' },
  ART: { nameF: 'Tiểu đoàn Pháo 152mm',        nameH: 'Cụm Pháo binh Địch',               domain: 'land', code: 'ART', speedKmh: 32,  radarKm: 22,  weaponRangeKm: 35,  altText: '' },
  SAM: { nameF: 'Khẩu đội Phòng không S-300',  nameH: 'Tổ hợp Phòng không Địch',          domain: 'land', code: 'SAM', speedKmh: 25,  radarKm: 165, weaponRangeKm: 150, altText: '' },
  AIR: { nameF: 'Biên đội Tiêm kích Su-30MK2', nameH: 'Biên đội Không quân Địch',         domain: 'air',  code: 'AIR', speedKmh: 920, radarKm: 155, weaponRangeKm: 110, altText: '[9000M]' },
  SEA: { nameF: 'Khinh hạm Gepard 3.9',        nameH: 'Khu trục Tên lửa Địch',            domain: 'sea',  code: 'FFG', speedKmh: 50,  radarKm: 145, weaponRangeKm: 120, altText: '[SURF]' },
  SUB: { nameF: 'Tàu ngầm Kilo 636',           nameH: 'Tàu ngầm Tấn công Địch',           domain: 'sub',  code: 'SSK', speedKmh: 34,  radarKm: 85,  weaponRangeKm: 140, altText: '[-180M DEEP]' },
  SUP: { nameF: 'Đoàn xe Tiếp vận LOG',        nameH: 'Đoàn Tiếp vận Địch',               domain: 'land', code: 'SUP', speedKmh: 56,  radarKm: 14,  weaponRangeKm: 2,   altText: '' }
};

let sandboxSeq = 1;

function toggleSandboxMode(forceState) {
  const next = typeof forceState === 'boolean' ? forceState : !SIM.sandboxMode;
  SIM.sandboxMode = next;
  SIM.sandboxSpawnType = null;
  const bar = document.getElementById('sandbox-toolbar');
  const btn = document.getElementById('btn-sandbox-mode');
  if (bar) bar.classList.toggle('hidden', !next);
  if (btn) btn.classList.toggle('active', next);

  if (next) {
    SIM.zombieMode = false;
    SIM.campaignEnded = false;
    SIM.campaignResult = null;
    SIM.layers.fow = false;
    const fowBtn = document.getElementById('btn-layer-fow');
    if (fowBtn) fowBtn.classList.remove('active');
    SIM.scenarioName = 'CHẾ ĐỘ SANDBOX — ĐIỀU KHIỂN 2 PHE TỰ DO';
    document.getElementById('strip-scen-name').textContent = SIM.scenarioName;
    updateSandboxToolbarUI();
    addC2Log('[🎮 SANDBOX] Đã bật chế độ Sandbox 2 phe! Chọn phe (Xanh/Đỏ) & loại đơn vị trên thanh công cụ rồi nhấp lên bản đồ để spawn.');
    showToast('🎮 Đã bật SANDBOX 2 phe! Chọn loại đơn vị và nhấp lên bản đồ để đặt.');
  } else {
    document.getElementById('hud-mode-label').textContent = 'TRACK';
    if (map && map.getCanvas()) map.getCanvas().style.cursor = '';
  }
  renderAllUnitsOnMap();
}

function setSandboxSide(side) {
  SIM.sandboxSide = side === 'hostile' ? 'hostile' : 'friendly';
  updateSandboxToolbarUI();
}

function selectSandboxSpawn(code) {
  SIM.sandboxSpawnType = (SIM.sandboxSpawnType === code) ? null : code;
  updateSandboxToolbarUI();
  const hud = document.getElementById('hud-mode-label');
  if (SIM.sandboxSpawnType) {
    const sideLbl = SIM.sandboxSide === 'hostile' ? 'PHE ĐỎ' : 'PHE XANH';
    if (hud) hud.textContent = `SPAWN ${SIM.sandboxSpawnType} (${sideLbl})`;
    if (map && map.getCanvas()) map.getCanvas().style.cursor = 'crosshair';
    showToast(`Nhấp lên bản đồ để đặt ${SIM.sandboxSpawnType} (${sideLbl}) • ESC để hủy`);
  } else {
    if (hud) hud.textContent = 'SANDBOX';
    if (map && map.getCanvas()) map.getCanvas().style.cursor = '';
  }
}

function updateSandboxToolbarUI() {
  const bF = document.getElementById('sb-side-friendly');
  const bH = document.getElementById('sb-side-hostile');
  if (bF) bF.className = SIM.sandboxSide === 'friendly' ? 'r-chip active px-2' : 'r-chip px-2';
  if (bH) bH.className = SIM.sandboxSide === 'hostile' ? 'r-chip danger px-2' : 'r-chip px-2';
  document.querySelectorAll('.sb-spawn-btn').forEach(el => {
    const isSel = el.dataset.code === SIM.sandboxSpawnType;
    el.classList.toggle('active', isSel && SIM.sandboxSide === 'friendly');
    el.classList.toggle('danger', isSel && SIM.sandboxSide === 'hostile');
  });
}

async function spawnSandboxUnitAt(lat, lng) {
  const code = SIM.sandboxSpawnType;
  const tpl = SANDBOX_UNIT_TEMPLATES[code];
  if (!tpl) return;

  let atSea = isPointAtSea(lat, lng);
  try {
    const ev = await fetch(`/api/dem/elevation?lat=${lat.toFixed(4)}&lng=${lng.toFixed(4)}`).then(r => r.json());
    if (typeof ev.elevation_m === 'number') {
      if (ev.elevation_m > 1.5) atSea = false; // Đất liền thật theo SRTM DEM!
    }
  } catch (e) {}
  if (tpl.domain === 'land' && atSea) {
    showToast(`Không thể đặt đơn vị Lục quân (${code}) ngoài biển!`);
    return;
  }
  if ((tpl.domain === 'sea' || tpl.domain === 'sub') && !atSea) {
    showToast(`Không thể đặt tàu chiến / tàu ngầm (${code}) trên đất liền hoặc bán đảo!`);
    return;
  }

  const isHostile = SIM.sandboxSide === 'hostile';
  const num = sandboxSeq++;
  const callsign = isHostile
    ? (code === 'HQ' ? `RED-HQ${num}` : `RED-${code}${num}`)
    : (code === 'HQ' ? `HQ-${305 + num}` : `VN-${code}${num}`);

  const unit = {
    id: `u-sb-${Date.now()}-${num}`,
    name: isHostile ? `${tpl.nameH} #${num}` : `${tpl.nameF} #${num}`,
    callsign,
    side: isHostile ? 'hostile' : 'friendly',
    domain: tpl.domain,
    code: isHostile && code === 'SEA' ? 'DDG' : tpl.code,
    lat, lng, homeLat: lat, homeLng: lng,
    speedKmh: tpl.speedKmh,
    altText: tpl.altText,
    altLayer: tpl.domain === 'air' ? 'HIGH' : undefined,
    depthLayer: tpl.domain === 'sub' ? 'DEEP' : undefined,
    radarKm: tpl.radarKm,
    weaponRangeKm: tpl.weaponRangeKm,
    roe: 'FREE',
    emcon: tpl.domain === 'sub' ? 'PASSIVE' : 'ACTIVE',
    hp: 100,
    fireCooldownSec: 0,
    detected: true,
    status: isHostile ? 'Sẵn sàng (Phe Đỏ - Sandbox)' : 'Sẵn sàng chiến đấu (Sandbox)',
    order: isHostile ? 'Chờ lệnh Phe Đỏ (Chuột phải di chuyển / Set Target)' : 'Chờ chỉ thị tác chiến',
    target: null,
    attackTargetId: null,
    orderDelaySec: 0,
    prepTotalSec: 0,
    prepRemSec: 0,
    prepStage: '',
    ammoPct: 100,
    fuelPct: 100,
    foodPct: 100,
    medPct: 100,
    burnRate: isHostile ? 'N/A' : 'Chuẩn',
    equipment: isHostile ? ['Khí tài Sandbox Phe Đỏ'] : ['Khí tài tác chiến tiêu chuẩn']
  };

  if (!isHostile) {
    if (UNIT_CMD_POOL.length === 0) regenerateAllCommanders();
    unit.commander = { ...UNIT_CMD_POOL[num % UNIT_CMD_POOL.length] };
  }

  UNITS.push(unit);
  SIM.selectedUnitId = unit.id;
  SFX.ping();
  addC2Log(`[🎮 SANDBOX] Đã đặt ${unit.callsign} (${isHostile ? 'PHE ĐỎ' : 'PHE XANH'} • ${unit.code}) tại ${lat.toFixed(3)}N, ${lng.toFixed(3)}E.`);
  renderAllUnitsOnMap();
}

function deleteSandboxUnit(unitId) {
  const idx = UNITS.findIndex(u => u.id === unitId);
  if (idx < 0) return;
  const u = UNITS[idx];
  UNITS.splice(idx, 1);
  if (SIM.selectedUnitId === unitId) SIM.selectedUnitId = null;
  addC2Log(`[🎮 SANDBOX] Đã xóa đơn vị ${u.callsign} khỏi bản đồ.`);
  renderAllUnitsOnMap();
}

function clearSandboxMap() {
  clearAllProjectiles();
  UNITS = [];
  CONTROL_ZONES = [];
  SIM.selectedUnitId = null;
  SIM.sandboxSpawnType = null;
  updateSandboxToolbarUI();
  renderControlZones();
  renderAllUnitsOnMap();
  addC2Log('[🎮 SANDBOX] Đã xóa sạch toàn bộ đơn vị trên bản đồ.');
  showToast('Đã làm trống bản đồ!');
}
