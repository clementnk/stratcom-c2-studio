// STRATCOM C2 Studio — 07-zombie.js
// Classic script (not a module): all files share one global scope and load in numeric order.
// Top-level code must only *declare* things; cross-file calls happen later (events / window.onload).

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

  // Remove old hostiles and keep/restore friendly forces
  if (SIM.sandboxMode && typeof toggleSandboxMode === 'function') toggleSandboxMode(false);
  SIM.layers.alife = true;
  UNITS = UNITS.filter(u => u.side !== 'hostile');
  if (UNITS.length === 0) {
    UNITS = JSON.parse(JSON.stringify(DEFAULT_FRIENDLY_TEMPLATE.filter(u => u.side === 'friendly')));
  }
  setSpeed(1);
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
