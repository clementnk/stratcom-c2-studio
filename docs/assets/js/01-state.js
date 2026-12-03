// STRATCOM C2 Studio — 01-state.js
// Classic script (not a module): all files share one global scope and load in numeric order.
// Top-level code must only *declare* things; cross-file calls happen later (events / window.onload).

// ==================== TRẠNG THÁI MÔ PHỎNG TOÀN CỤC ====================
const SIM = {
  timeMs: new Date('2026-12-01T08:00:00+07:00').getTime(),
  startMs: new Date('2026-12-01T08:00:00+07:00').getTime(),
  durationDays: 7,
  speed: 0,
  activeView: 'map',
  selectedUnitId: null,
  targetingMode: false,
  losMode: false,
  losFirstPoint: null,
  mapVisualMode: 'ir', // 'ir' | 'topo'
  layers: { radar: true, roads: true, zones: true, alife: false, fow: true },
  budgetB: 12500,
  scenarioName: 'BẢN ĐỒ TRỐNG — CHỌN KỊCH BẢN HOẶC SANDBOX',
  enemyNation: '',
  sandboxMode: false,
  sandboxSide: 'friendly',
  sandboxSpawnType: null,
  campaignEnded: false,
  campaignResult: null, // 'VICTORY' | 'DEFEAT' | null
  defeatReason: '',
  rules: {
    minControlPct: 60,
    maxCivLoss: 250,
    winByElimination: true,
    loseOnCoreWipe: true
  },
  sfxMuted: false,
  zombieMode: false,
  hqCommanderId: 'hq-quan',
  hqAutoAI: true,
  hqPlanCooldownSec: 0,
  promoTimerSec: 0,
  pendingPromotions: [],
  zombieStats: { level: 2, theater: 'central', avgInfectionPct: 0, totalKilled: 0, hivesDestroyed: 0, spawnTimerSec: 0 },

  // Hệ thống Thời tiết & Thiên tai Toàn cục
  weather: {
    state: 'CLEAR',
    autoCycle: true,
    nextChangeSec: 18000, // 5 giờ mô phỏng
    stormCenter: null,    // { lat, lng, radiusKm } khi có bão/lũ
    disasterTickSec: 0
  },

  // Toàn bộ tổn thất khởi đầu ở mức 0
  losses: {
    civDead: 0, civInjured: 0, civLogs: [],
    milKia: 0, milHeavy: 0, milLight: 0,
    vehLand: 0, vehAir: 0, vehSea: 0, vehLogs: [],
    enemyKia: 0, enemyWia: 0, enemyVeh: 0, enemyLogs: []
  },
  lootItems: [],
  shipments: [
    { id: 'SHP-01', code: 'SAM-48N6', name: 'Đạn tên lửa S-300 48N6E2', qty: 8, etaSec: 5400 },
    { id: 'SHP-02', code: 'LOG-FUEL', name: 'Bồn nhiên liệu Quân sự (10.000L)', qty: 12, etaSec: 3600 }
  ],
  hqRequests: [
    {
      id: 'REQ-01',
      from: 'HQ-305 (BCH Sư đoàn 305)',
      title: 'Chi viện cơ số phòng không & chống tăng tuyến Đà Nẵng - Hòa Vang',
      reason: 'Phát hiện biên đội tàu khu trục & máy bay trinh sát địch áp sát vùng biển Sơn Trà.',
      items: [
        { code: 'SAM-48N6', name: 'Đạn tên lửa S-300 48N6E2', reqQty: 6, approvedQty: 6 },
        { code: 'INF-ATGM', name: 'Tổ hợp tên lửa chống tăng', reqQty: 4, approvedQty: 4 },
        { code: 'LOG-FUEL', name: 'Bồn nhiên liệu Quân sự (10.000L)', reqQty: 6, approvedQty: 6 }
      ]
    }
  ],
  budgetAccrualTimerSec: 0,
  hqCheckTimerSec: 0
};

// ==================== HỆ THỐNG THỜI TIẾT & THIÊN TAI THỰC TẾ ====================
const WEATHER_PROFILES = {
  CLEAR: {
    id: 'CLEAR', code: 'CLEAR', name: 'Quang đãng', severity: 'NORMAL',
    color: '#A7D15A', overlayCls: '', tempC: 28, windKmh: 12, visKm: '15+ km',
    landSpd: 1.0, airSpd: 1.0, seaSpd: 1.0, radarMult: 1.0, accMult: 1.0,
    fuelMult: 1.0, prepMult: 1.0, supplyMult: 1.0, airHazard: false, seaHazard: false, landHazard: false,
    desc: 'Điều kiện khí tượng lý tưởng cho tác chiến hiệp đồng binh chủng, trinh sát quang học và không kích chính xác.'
  },
  OVERCAST: {
    id: 'OVERCAST', code: 'OVCST', name: 'Nhiều mây / Gió mùa', severity: 'NORMAL',
    color: '#CBD5E1', overlayCls: '', tempC: 24, windKmh: 26, visKm: '10 km',
    landSpd: 0.95, airSpd: 0.94, seaSpd: 0.92, radarMult: 0.94, accMult: 0.95,
    fuelMult: 1.06, prepMult: 1.05, supplyMult: 0.95, airHazard: false, seaHazard: false, landHazard: false,
    desc: 'Mây thấp và gió mùa tăng nhẹ. Ảnh hưởng không đáng kể đến cơ động nhưng tiêu hao nhiên liệu tăng nhẹ.'
  },
  FOG: {
    id: 'FOG', code: 'FOG', name: 'Sương mù dày đặc', severity: 'WARN',
    color: '#FCD34D', overlayCls: 'wx-fog', tempC: 19, windKmh: 9, visKm: '0.8 km',
    landSpd: 0.80, airSpd: 0.84, seaSpd: 0.82, radarMult: 0.65, accMult: 0.80,
    fuelMult: 1.08, prepMult: 1.15, supplyMult: 0.85, airHazard: false, seaHazard: false, landHazard: false,
    desc: 'Tầm nhìn hạn chế cực mạnh, suy giảm tín hiệu trinh sát & Radar (-35%), giảm độ chính xác hỏa lực (-20%).'
  },
  HEAVY_RAIN: {
    id: 'HEAVY_RAIN', code: 'RAIN', name: 'Mưa lớn kéo dài', severity: 'WARN',
    color: '#38BDF8', overlayCls: 'wx-rain', tempC: 22, windKmh: 42, visKm: '3.0 km',
    landSpd: 0.70, airSpd: 0.76, seaSpd: 0.82, radarMult: 0.76, accMult: 0.84,
    fuelMult: 1.25, prepMult: 1.25, supplyMult: 0.75, airHazard: false, seaHazard: false, landHazard: false,
    desc: 'Mặt đất lầy lội làm chậm bộ binh & xe tăng (-30%), thời gian triển khai lâu hơn và tiêu hao nhiên liệu tăng +25%.'
  },
  TYPHOON: {
    id: 'TYPHOON', code: 'TYPHOON', name: 'Bão cấp 12+ (Thiên tai)', severity: 'DISASTER',
    color: '#F87171', overlayCls: 'wx-typhoon', tempC: 23, windKmh: 135, visKm: '0.5 km',
    landSpd: 0.58, airSpd: 0.45, seaSpd: 0.48, radarMult: 0.52, accMult: 0.62,
    fuelMult: 1.55, prepMult: 1.55, supplyMult: 0.55, airHazard: true, seaHazard: true, landHazard: false,
    desc: 'THIÊN TAI NGUY HIỂM: Cấm xuất kích Không quân (máy bay đang bay tự RTB tránh bão), sóng biển dữ dội gây hư hại tàu nổi, Radar nhiễu nặng (-48%).'
  },
  FLASH_FLOOD: {
    id: 'FLASH_FLOOD', code: 'FLOOD', name: 'Lũ quét & Ngập lụt (Thiên tai)', severity: 'DISASTER',
    color: '#FB923C', overlayCls: 'wx-flood', tempC: 21, windKmh: 48, visKm: '2.0 km',
    landSpd: 0.40, airSpd: 0.78, seaSpd: 0.85, radarMult: 0.78, accMult: 0.82,
    fuelMult: 1.60, prepMult: 1.50, supplyMult: 0.50, airHazard: false, seaHazard: false, landHazard: true,
    desc: 'THIÊN TAI MẶT ĐẤT: Chia cắt giao thông, tốc độ Lục quân & Tiếp vận giảm mạnh (-60%), nguy cơ hư hại khí tài cơ giới và phát sinh thương vong dân sự.'
  }
};

function getCurrentWeather() {
  return WEATHER_PROFILES[SIM.weather.state] || WEATHER_PROFILES.CLEAR;
}

let weatherZoneCircle = null;

function setWeatherState(stateKey, isAuto = false) {
  if (!WEATHER_PROFILES[stateKey]) return;
  const prev = SIM.weather.state;
  SIM.weather.state = stateKey;
  SIM.weather.nextChangeSec = 14400 + Math.floor(Math.random() * 14400); // 4 - 8 giờ mô phỏng
  const wx = getCurrentWeather();

  // Tạo vùng tâm bão/lũ trên bản đồ nếu là thiên tai
  if (wx.severity === 'DISASTER') {
    const refZone = CONTROL_ZONES[0];
    const lat = refZone ? refZone.coords.reduce((s, p) => s + p[0], 0) / refZone.coords.length : 16.05;
    const lng = refZone ? refZone.coords.reduce((s, p) => s + p[1], 0) / refZone.coords.length : 108.25;
    SIM.weather.stormCenter = { lat, lng, radiusKm: stateKey === 'TYPHOON' ? 95 : 55 };
  } else {
    SIM.weather.stormCenter = null;
  }

  updateWeatherUI();
  renderWeatherZoneOnMap();
  refreshRoadsAndBridges().then(() => {
    if (prev !== stateKey && (stateKey === 'FLASH_FLOOD' || prev === 'FLASH_FLOOD')) {
      rerouteMovingLandUnits();
    }
  });
  renderAllUnitsOnMap();

  if (prev !== stateKey) {
    if (wx.severity === 'DISASTER') {
      SFX.alert();
      addC2Log(`[CẢNH BÁO THIÊN TAI] ${wx.name.toUpperCase()} đang quét qua chiến trường! Gió ${wx.windKmh} km/h — ${wx.desc}`);
      showToast(`CẢNH BÁO THIÊN TAI: ${wx.name}!`);
    } else {
      addC2Log(`[KHÍ TƯỢNG${isAuto ? ' TỰ ĐỘNG' : ''}] Thời tiết chuyển sang ${wx.name} (${wx.tempC}°C • Gió ${wx.windKmh} km/h • Tầm nhìn ${wx.visKm}).`);
      if (!isAuto) showToast(`Thời tiết đã chuyển sang: ${wx.name}`);
    }
  }
}

function updateWeatherUI() {
  const wx = getCurrentWeather();
  const overlay = document.getElementById('wx-map-overlay');
  if (overlay) {
    overlay.className = wx.overlayCls || '';
  }

  const stripLbl = document.getElementById('ls-wx-label');
  const stripSub = document.getElementById('ls-wx-sub');
  if (stripLbl) {
    stripLbl.textContent = wx.name.toUpperCase();
    stripLbl.style.color = wx.color;
  }
  if (stripSub) {
    stripSub.textContent = `(${wx.tempC}°C • ${wx.windKmh}K)`;
  }

  const hudBtn = document.getElementById('btn-hud-wx');
  if (hudBtn) {
    hudBtn.textContent = `WX: ${wx.code} • ${wx.tempC}°C • ${wx.windKmh}K`;
    hudBtn.style.color = wx.color;
    hudBtn.style.borderColor = wx.severity === 'DISASTER' ? 'rgba(248, 113, 113, 0.75)' : 'rgba(255, 255, 255, 0.2)';
  }

  const autoChk = document.getElementById('wx-auto-toggle');
  if (autoChk) autoChk.checked = SIM.weather.autoCycle;
}

function renderWeatherZoneOnMap() {
  if (!map || !mapLoaded) return;
  const src = map.getSource('weather-zone');
  if (!src) return;
  const sc = SIM.weather.stormCenter;
  const wx = getCurrentWeather();
  if (!sc || wx.severity !== 'DISASTER') {
    src.setData({ type: 'FeatureCollection', features: [] });
    return;
  }
  src.setData({
    type: 'FeatureCollection',
    features: [{
      type: 'Feature',
      properties: { color: wx.color },
      geometry: { type: 'Polygon', coordinates: [makeGeoCircleRing(sc.lat, sc.lng, sc.radiusKm, 48)] }
    }]
  });
}

function runWeatherEngine(dtSec) {
  // 1. Tự động luân chuyển thời tiết theo chu kỳ
  if (SIM.weather.autoCycle) {
    SIM.weather.nextChangeSec -= dtSec;
    if (SIM.weather.nextChangeSec <= 0) {
      const r = Math.random();
      let next = 'CLEAR';
      if (r < 0.30) next = 'CLEAR';
      else if (r < 0.55) next = 'OVERCAST';
      else if (r < 0.70) next = 'FOG';
      else if (r < 0.85) next = 'HEAVY_RAIN';
      else if (r < 0.93) next = 'TYPHOON';
      else next = 'FLASH_FLOOD';
      setWeatherState(next, true);
    }
  }

  // 2. Tác động tiêu cực của Thiên tai (Bão cấp 12+ / Lũ quét)
  const wx = getCurrentWeather();
  if (wx.severity === 'DISASTER') {
    SIM.weather.disasterTickSec += dtSec;
    if (SIM.weather.disasterTickSec >= 1800) { // Mỗi 30 phút mô phỏng trong thiên tai
      SIM.weather.disasterTickSec = 0;

      UNITS.forEach(u => {
        if (u.hp <= 0) return;
        if (wx.airHazard && u.domain === 'air' && u.prepRemSec === 0) {
          // Bão lớn buộc Không quân RTB khẩn cấp & gây hư hại nếu đang bay
          if (!u._rtb && u.side === 'friendly') {
            const base = findNearestBase(u.lat, u.lng, 'air');
            u._rtb = true;
            u.attackTargetId = null;
            u.target = base ? { lat: base.lat, lng: base.lng } : { lat: u.homeLat, lng: u.homeLng };
            u.order = `RTB khẩn cấp tránh ${wx.name}`;
            u.status = 'Bay thoát bão về sân bay (RTB)';
            addC2Log(`[KHÍ TƯỢNG] ${u.callsign} buộc phải RTB khẩn cấp do ${wx.name}!`);
          } else {
            u.hp = Math.max(15, u.hp - 4);
          }
        }
        if (wx.seaHazard && u.domain === 'sea') {
          u.hp = Math.max(20, u.hp - 3);
        }
        if (wx.landHazard && u.domain === 'land' && u.target) {
          u.hp = Math.max(25, u.hp - 3);
        }
      });

      // Thiên tai ảnh hưởng trực tiếp tới dân cư A-Life
      const az = ALIFE_ZONES[Math.floor(Math.random() * Math.min(4, ALIFE_ZONES.length))];
      if (az) {
        az.evacPct = Math.min(85, az.evacPct + 3);
        if (Math.random() < 0.45) {
          const d = Math.floor(Math.random() * 2);
          const inj = 1 + Math.floor(Math.random() * 4);
          SIM.losses.civDead += d;
          SIM.losses.civInjured += inj;
          SIM.losses.civLogs.unshift({
            time: formatSimTime(SIM.timeMs),
            zone: az.name,
            detail: `Thiệt hại do thiên tai ${wx.name} (+${d} thiệt mạng, +${inj} bị thương • Sơ tán ${az.evacPct}%)`
          });
          flashLossCell('loss-cell-civ');
          updateLossStripUI();
        }
      }
    }
  }
}

function toggleWeatherAuto(enabled) {
  SIM.weather.autoCycle = enabled;
  showToast(enabled ? 'Đã bật tự động biến đổi thời tiết theo chu kỳ.' : 'Đã khóa trạng thái thời tiết hiện tại.');
}

function openWeatherModal() {
  const wx = getCurrentWeather();
  const box = document.getElementById('weather-modal-body');
  const pct = v => `${Math.round(v * 100)}%`;

  box.innerHTML = `
    <div class="border border-[#23272F] bg-[#0D0F13] p-3 rounded-[3px] space-y-2">
      <div class="flex items-center justify-between">
        <div>
          <div class="mono text-[10px] text-slate-500">TRẠNG THÁI KHÍ TƯỢNG HIỆN TẠI</div>
          <div class="text-sm font-bold mono" style="color:${wx.color}">${wx.name.toUpperCase()}</div>
        </div>
        <div class="text-right mono text-[10.5px] text-slate-300">
          <div>${wx.tempC}°C • GIÓ ${wx.windKmh} KM/H</div>
          <div class="text-slate-500">TẦM NHÌN: ${wx.visKm}</div>
        </div>
      </div>
      <div class="text-[11px] text-slate-300 leading-relaxed">${wx.desc}</div>
    </div>

    <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 mono text-[10px]">
      <div class="border border-[#23272F] bg-[#14171D] p-2 rounded-[3px]">
        <div class="text-slate-500">TỐC ĐỘ ĐẤT</div>
        <div class="text-xs font-bold ${wx.landSpd < 0.7 ? 'text-red-400' : 'text-[#A7D15A]'}">${pct(wx.landSpd)}</div>
      </div>
      <div class="border border-[#23272F] bg-[#14171D] p-2 rounded-[3px]">
        <div class="text-slate-500">TỐC ĐỘ KHÔNG</div>
        <div class="text-xs font-bold ${wx.airSpd < 0.7 ? 'text-red-400' : 'text-[#A7D15A]'}">${pct(wx.airSpd)}${wx.airHazard ? ' (CẤM)' : ''}</div>
      </div>
      <div class="border border-[#23272F] bg-[#14171D] p-2 rounded-[3px]">
        <div class="text-slate-500">TỐC ĐỘ BIỂN</div>
        <div class="text-xs font-bold ${wx.seaSpd < 0.7 ? 'text-red-400' : 'text-[#A7D15A]'}">${pct(wx.seaSpd)}</div>
      </div>
      <div class="border border-[#23272F] bg-[#14171D] p-2 rounded-[3px]">
        <div class="text-slate-500">TẦM RADAR</div>
        <div class="text-xs font-bold ${wx.radarMult < 0.7 ? 'text-red-400' : 'text-[#A7D15A]'}">${pct(wx.radarMult)}</div>
      </div>
      <div class="border border-[#23272F] bg-[#14171D] p-2 rounded-[3px]">
        <div class="text-slate-500">CHÍNH XÁC BẮN</div>
        <div class="text-xs font-bold ${wx.accMult < 0.75 ? 'text-red-400' : 'text-[#A7D15A]'}">${pct(wx.accMult)}</div>
      </div>
      <div class="border border-[#23272F] bg-[#14171D] p-2 rounded-[3px]">
        <div class="text-slate-500">TIÊU HAO DẦU</div>
        <div class="text-xs font-bold ${wx.fuelMult > 1.2 ? 'text-[#FCD34D]' : 'text-slate-200'}">x${wx.fuelMult.toFixed(2)}</div>
      </div>
      <div class="border border-[#23272F] bg-[#14171D] p-2 rounded-[3px]">
        <div class="text-slate-500">THỜI GIAN PREP</div>
        <div class="text-xs font-bold ${wx.prepMult > 1.2 ? 'text-[#FCD34D]' : 'text-slate-200'}">x${wx.prepMult.toFixed(2)}</div>
      </div>
      <div class="border border-[#23272F] bg-[#14171D] p-2 rounded-[3px]">
        <div class="text-slate-500">NHẬP KHO ETA</div>
        <div class="text-xs font-bold ${wx.supplyMult < 0.7 ? 'text-red-400' : 'text-[#A7D15A]'}">${pct(wx.supplyMult)}</div>
      </div>
    </div>

    <div class="border border-[#23272F] bg-[#0D0F13] p-2.5 rounded-[3px] space-y-2">
      <div class="mono text-[9.5px] font-bold text-slate-400 uppercase">Chuyển nhanh / Mô phỏng Kịch bản Khí tượng & Thiên tai</div>
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
        ${Object.values(WEATHER_PROFILES).map(p => `
          <button onclick="setWeatherState('${p.id}', false); openWeatherModal();" class="r-chip ${p.id === wx.id ? 'active' : (p.severity === 'DISASTER' ? 'danger' : '')}">
            ${p.name}
          </button>
        `).join('')}
      </div>
    </div>
  `;
  document.getElementById('wx-auto-toggle').checked = SIM.weather.autoCycle;
  document.getElementById('modal-weather').classList.add('open');
}

// ==================== ÂM THANH RADAR TỐI GIẢN (WEB AUDIO API) ====================
let audioCtx = null;
function getAudioCtx() {
  if (SIM.sfxMuted) return null;
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

const SFX = {
  ping() {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1180, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(860, ctx.currentTime + 0.16);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + 0.19);
  },
  launch() {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(640, ctx.currentTime + 0.22);
    gain.gain.setValueAtTime(0.04, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + 0.26);
  },
  alert() {
    const ctx = getAudioCtx();
    if (!ctx) return;
    [0, 0.14].forEach(offset => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(740, ctx.currentTime + offset);
      gain.gain.setValueAtTime(0.055, ctx.currentTime + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.1);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(ctx.currentTime + offset);
      osc.stop(ctx.currentTime + offset + 0.11);
    });
  }
};

function toggleAudioMute() {
  SIM.sfxMuted = !SIM.sfxMuted;
  const btn = document.getElementById('btn-sfx-toggle');
  if (btn) {
    btn.textContent = SIM.sfxMuted ? 'MUTED' : 'SFX ON';
    btn.classList.toggle('active', !SIM.sfxMuted);
  }
  if (!SIM.sfxMuted) SFX.ping();
}

// ==================== CĂN CỨ CHIẾN LƯỢC (SÂN BAY / QUÂN CẢNG / TỔNG KHO KIÊN CỐ) ====================
const STRATEGIC_BASES = [
  { code: 'AB-DAD',   name: 'Sân bay Quân sự Đà Nẵng',          type: 'air',   lat: 16.043, lng: 108.199, hp: 100 },
  { code: 'NB-TSA',   name: 'Quân cảng Tiên Sa - Sơn Trà',      type: 'sea',   lat: 16.122, lng: 108.221, hp: 100 },
  { code: 'DEPOT-HK', name: 'Tổng kho Hậu cần Hòa Khánh',       type: 'depot', lat: 16.062, lng: 108.148, hp: 100 },
  { code: 'AB-KEP',   name: 'Sân bay Quân sự Kép (Bắc Giang)',  type: 'air',   lat: 21.397, lng: 106.266, hp: 100 },
  { code: 'NB-HPH',   name: 'Quân cảng Hải Phòng (Vùng 1 HQ)',  type: 'sea',   lat: 20.844, lng: 106.795, hp: 100 },
  { code: 'AB-BHA',   name: 'Sân bay Quân sự Biên Hòa',         type: 'air',   lat: 10.976, lng: 106.818, hp: 100 },
  { code: 'NB-CRN',   name: 'Căn cứ Liên hợp Cam Ranh',         type: 'both',  lat: 11.998, lng: 109.219, hp: 100 }
];

function findNearestBase(lat, lng, domain) {
  const want = domain === 'air' ? 'air' : 'sea';
  const list = STRATEGIC_BASES.filter(b => (b.type === want || b.type === 'both') && (b.hp === undefined || b.hp > 0));
  let best = null, bestDist = Infinity;
  list.forEach(b => {
    const d = haversineKm(lat, lng, b.lat, b.lng);
    if (d < bestDist) { bestDist = d; best = b; }
  });
  return best;
}

// ==================== KIỂM TRA RANH GIỚI ĐẤT / BIỂN VIỆT NAM (28 ĐIỂM BỜ BIỂN CHÍNH XÁC) ====================
const VN_COASTLINE_LNG = [
  [21.48, 108.08], [21.18, 107.65], [20.95, 107.18], [20.72, 107.08], [20.55, 106.72],
  [20.00, 106.18], [19.65, 105.95], [18.80, 105.82], [18.30, 106.15], [17.85, 106.52],
  [17.45, 106.72], [16.95, 107.20], [16.55, 107.72], [16.25, 108.15], [16.13, 108.35],
  [15.95, 108.34], [15.55, 108.66], [15.20, 108.95], [14.55, 109.12], [13.80, 109.32],
  [12.88, 109.47], [12.22, 109.28], [11.95, 109.26], [11.55, 109.18], [10.95, 108.35],
  [10.35, 107.16], [9.60, 106.65],  [8.60, 105.22]
];

function getCoastLngAtLat(lat) {
  if (lat >= VN_COASTLINE_LNG[0][0]) return VN_COASTLINE_LNG[0][1];
  const last = VN_COASTLINE_LNG[VN_COASTLINE_LNG.length - 1];
  if (lat <= last[0]) return last[1];
  for (let i = 0; i < VN_COASTLINE_LNG.length - 1; i++) {
    const [lat1, lng1] = VN_COASTLINE_LNG[i];
    const [lat2, lng2] = VN_COASTLINE_LNG[i + 1];
    if (lat <= lat1 && lat >= lat2) {
      const t = (lat1 - lat) / (lat1 - lat2);
      return lng1 + t * (lng2 - lng1);
    }
  }
  return 108.35;
}

function isPointAtSea(lat, lng) {
  // Phía bắc Móng Cái (lat > 21.48) là đất liền biên giới, không phải biển
  if (lat > 21.48) return false;
  const coastLng = getCoastLngAtLat(lat);
  if (lng > coastLng + 0.05) return true;
  // Vịnh Thái Lan phía Tây Cà Mau / Kiên Giang
  if (lat < 10.25 && lat > 8.2 && lng < 104.55) return true;
  return false;
}

function clampPointToSea(lat, lng) {
  const safeLat = Math.min(21.15, Math.max(8.5, lat));
  const coastLng = getCoastLngAtLat(safeLat);
  const safeLng = Math.max(lng, coastLng + 0.14);
  return { lat: safeLat, lng: safeLng };
}

// Chọn điểm cơ động hợp lệ cho AI Đối phương theo đúng ranh giới Đất / Biển
function pickValidEnemyTarget(u) {
  const candidates = [];
  CONTROL_ZONES.forEach(cz => {
    const avgLat = cz.coords.reduce((s, p) => s + p[0], 0) / cz.coords.length;
    const avgLng = cz.coords.reduce((s, p) => s + p[1], 0) / cz.coords.length;
    const pts = [[avgLat, avgLng], ...cz.coords];
    pts.forEach(([lat, lng]) => {
      const atSea = isPointAtSea(lat, lng);
      if (u.domain === 'air') candidates.push({ lat, lng });
      else if (u.domain === 'land' && !atSea) candidates.push({ lat, lng });
      else if ((u.domain === 'sea' || u.domain === 'sub') && atSea) candidates.push({ lat, lng });
    });
  });

  if (candidates.length > 0) {
    return candidates[Math.floor(Math.random() * candidates.length)];
  }
  const fallbackLat = u.homeLat + (Math.random() - 0.5) * 0.25;
  const fallbackLng = u.homeLng + (Math.random() - 0.5) * 0.25;
  if (u.domain === 'sea' || u.domain === 'sub') {
    return clampPointToSea(fallbackLat, fallbackLng);
  }
  return { lat: fallbackLat, lng: fallbackLng };
}

// ==================== KHO VŨ TRANG & NGÂN SÁCH ====================
const WAREHOUSE = [
  { code: 'INF-STV',  name: 'Súng trường tiến công STV-380',       cat: 'Bộ binh',          stock: 3400, unitCost: 0.04 },
  { code: 'INF-ATGM', name: 'Tổ hợp tên lửa chống tăng',           cat: 'Bộ binh',          stock: 64,   unitCost: 1.5  },
  { code: 'ARM-T90',  name: 'Xe tăng chiến đấu chủ lực T-90S',     cat: 'Thiết giáp',       stock: 22,   unitCost: 110  },
  { code: 'ARM-BMP',  name: 'Xe chiến đấu bộ binh BMP-2',          cat: 'Thiết giáp',       stock: 36,   unitCost: 42   },
  { code: 'ART-152',  name: 'Lựu pháo 152mm D-20 & cơ số đạn',     cat: 'Pháo & PK',        stock: 48,   unitCost: 18   },
  { code: 'SAM-48N6', name: 'Đạn tên lửa S-300 48N6E2',            cat: 'Pháo & PK',        stock: 32,   unitCost: 26   },
  { code: 'AIR-SU30', name: 'Tiêm kích đa năng Su-30MK2',          cat: 'Không quân',       stock: 6,    unitCost: 1250 },
  { code: 'AIR-R77',  name: 'Tên lửa không đối không R-77',        cat: 'Không quân',       stock: 44,   unitCost: 16   },
  { code: 'AIR-KH31', name: 'Tên lửa diệt hạm siêu âm Kh-31A',     cat: 'Không quân',       stock: 28,   unitCost: 22   },
  { code: 'SEA-KH35', name: 'Tên lửa chống hạm Kh-35UE Uran-E',    cat: 'Hải quân',         stock: 36,   unitCost: 19   },
  { code: 'LOG-FUEL', name: 'Bồn nhiên liệu Quân sự (10.000L)',    cat: 'Hậu cần & Quân y', stock: 180,  unitCost: 0.8  },
  { code: 'LOG-MED',  name: 'Cơ số Vật tư Quân y & Sửa chữa',      cat: 'Hậu cần & Quân y', stock: 240,  unitCost: 0.5  }
];

// ==================== DỮ LIỆU ĐƠN VỊ (MẪU KHỞI TẠO CHIẾN DỊCH — MẶC ĐỊNH BẢN ĐỒ TRỐNG) ====================
const DEFAULT_FRIENDLY_TEMPLATE = [
  {
    id: 'u-hq305', name: 'BCH Sư đoàn Bộ binh 305 (HQ)', callsign: 'HQ-305',
    side: 'friendly', domain: 'land', code: 'HQ',
    lat: 16.035, lng: 108.175, homeLat: 16.035, homeLng: 108.175,
    speedKmh: 35, altText: '', radarKm: 55, weaponRangeKm: 12,
    roe: 'TIGHT', emcon: 'ACTIVE', hp: 100, fireCooldownSec: 0,
    status: 'Trực chỉ huy tác chiến (CO2 AI)', order: 'Điều phối phòng thủ tuyến Đà Nẵng - Quảng Nam',
    target: null, attackTargetId: null, orderDelaySec: 0, prepTotalSec: 0, prepRemSec: 0, prepStage: '',
    ammoPct: 92, fuelPct: 88, foodPct: 94, medPct: 90, burnRate: 'Thấp (0.6%/h)',
    equipment: ['Xe chỉ huy tham mưu bọc thép', 'Đài thông tin vệ tinh & vô tuyến sóng ngắn', 'Tổ trinh sát & tác chiến điện tử']
  },
  {
    id: 'u-bb1', name: 'Tiểu đoàn Bộ binh 1 (Trung đoàn 1)', callsign: 'RONG-1',
    side: 'friendly', domain: 'land', code: 'INF',
    lat: 15.985, lng: 108.145, homeLat: 15.985, homeLng: 108.145,
    speedKmh: 4.5, altText: '', radarKm: 16, weaponRangeKm: 8,
    roe: 'FREE', emcon: 'ACTIVE', hp: 100, fireCooldownSec: 0,
    status: 'Đang chuẩn bị triển khai', order: 'Cơ động chốt chặn tuyến Hòa Vang - QL14B',
    target: { lat: 15.945, lng: 108.185 }, attackTargetId: null, orderDelaySec: 0, prepTotalSec: 1200, prepRemSec: 420,
    prepStage: 'Kiểm tra cơ số đạn & triển khai đội hình hành quân bộ',
    ammoPct: 84, fuelPct: 82, foodPct: 88, medPct: 79, burnRate: 'Trung bình (1.9%/h)',
    equipment: ['540 súng trường STV-380', '14 xe tải Kamaz-4326', '6 súng cối 82mm', 'Tổ chống tăng B41 / SPG-9']
  },
  {
    id: 'u-arm1', name: 'Tiểu đoàn Tăng Thiết giáp T-90S', callsign: 'THEP-301',
    side: 'friendly', domain: 'land', code: 'ARM',
    lat: 15.930, lng: 108.205, homeLat: 15.930, homeLng: 108.205,
    speedKmh: 48, altText: '', radarKm: 22, weaponRangeKm: 12,
    roe: 'FREE', emcon: 'ACTIVE', hp: 100, fireCooldownSec: 0,
    status: 'Sẵn sàng phản kích cơ động', order: 'Chờ lệnh phản đột kích hướng Điện Bàn',
    target: null, attackTargetId: null, orderDelaySec: 0, prepTotalSec: 0, prepRemSec: 0, prepStage: '',
    ammoPct: 90, fuelPct: 85, foodPct: 91, medPct: 88, burnRate: 'Cao (3.4%/h)',
    equipment: ['31 Xe tăng chiến đấu chủ lực T-90S', '10 Xe chiến đấu bộ binh BMP-2', 'Hệ thống phòng vệ chủ động Shtora-1']
  },
  {
    id: 'u-sam1', name: 'Tiểu đoàn Tên lửa Phòng không S-300PMU1', callsign: 'SAM-300',
    side: 'friendly', domain: 'land', code: 'SAM',
    lat: 16.075, lng: 108.155, homeLat: 16.075, homeLng: 108.155,
    speedKmh: 25, altText: '', radarKm: 165, weaponRangeKm: 150,
    roe: 'FREE', emcon: 'ACTIVE', hp: 100, fireCooldownSec: 0,
    status: 'Trực chiến phòng không khu vực', order: 'Bảo vệ vùng trời Đà Nẵng - Sơn Trà (Tự động đánh chặn)',
    target: null, attackTargetId: null, orderDelaySec: 0, prepTotalSec: 0, prepRemSec: 0, prepStage: '',
    ammoPct: 96, fuelPct: 91, foodPct: 95, medPct: 94, burnRate: 'Thấp (0.5%/h)',
    equipment: ['6 Xe phóng tự hành 5P85SE', '24 Đạn tên lửa 48N6E2', 'Radar cảnh giới 64N6E & dẫn bắn 30N6E1']
  },
  {
    id: 'u-log1', name: 'Đại đội Vận tải Hậu cần Cơ động', callsign: 'LOG-01',
    side: 'friendly', domain: 'land', code: 'SUP',
    lat: 16.052, lng: 108.130, homeLat: 16.052, homeLng: 108.130,
    speedKmh: 56, altText: '', radarKm: 12, weaponRangeKm: 2,
    roe: 'HOLD', emcon: 'PASSIVE', hp: 100, fireCooldownSec: 0,
    status: 'Sẵn sàng tiếp vận', order: 'Trực tiếp vận cơ động tuyến sau tại Tổng kho',
    target: null, attackTargetId: null, supplyMission: null, orderDelaySec: 0, prepTotalSec: 0, prepRemSec: 0, prepStage: '',
    ammoPct: 100, fuelPct: 96, foodPct: 100, medPct: 100, burnRate: 'Thấp (0.9%/h)',
    equipment: ['18 Xe tải vận tải Kamaz-4326', '4 Xe bồn nhiên liệu 10.000L', '2 Xe cứu thương & sửa chữa lưu động']
  },
  {
    id: 'u-air1', name: 'Biên đội Tiêm kích Su-30MK2 (Trung đoàn 929)', callsign: 'VIPER-1',
    side: 'friendly', domain: 'air', code: 'AIR',
    lat: 16.043, lng: 108.199, homeLat: 16.043, homeLng: 108.199,
    speedKmh: 920, altText: '[8500M]', radarKm: 155, weaponRangeKm: 110,
    roe: 'FREE', emcon: 'ACTIVE', hp: 100, fireCooldownSec: 0,
    status: 'Đang chuẩn bị xuất kích', order: 'Tuần tra đánh chặn trên vùng biển Đà Nẵng',
    target: { lat: 16.250, lng: 108.850 }, attackTargetId: null, orderDelaySec: 0, prepTotalSec: 900, prepRemSec: 240,
    prepStage: 'Nạp nhiên liệu Jet A-1 & treo tên lửa R-77 / Kh-31A',
    ammoPct: 100, fuelPct: 98, foodPct: 100, medPct: 100, burnRate: 'Rất cao (18.5%/h)',
    equipment: ['4 Tiêm kích đa năng Su-30MK2', '16 Tên lửa đối không R-77', '8 Tên lửa diệt hạm siêu âm Kh-31A']
  },
  {
    id: 'u-ffg1', name: 'Biên đội Khinh hạm Gepard 3.9 (HQ-011)', callsign: 'GEPARD-011',
    side: 'friendly', domain: 'sea', code: 'FFG',
    lat: 16.140, lng: 108.420, homeLat: 16.122, homeLng: 108.221,
    speedKmh: 48, altText: '[SURF]', radarKm: 140, weaponRangeKm: 120,
    roe: 'FREE', emcon: 'ACTIVE', hp: 100, fireCooldownSec: 0,
    status: 'Tuần tra cảnh giới mặt biển', order: 'Kiểm soát vùng biển ngoài khơi Sơn Trà',
    target: null, attackTargetId: null, orderDelaySec: 0, prepTotalSec: 0, prepRemSec: 0, prepStage: '',
    ammoPct: 88, fuelPct: 84, foodPct: 90, medPct: 89, burnRate: 'Trung bình (2.2%/h)',
    equipment: ['2 Khinh hạm Gepard 3.9', '16 Tên lửa chống hạm Kh-35UE Uran-E', 'Tổ hợp pháo-tên lửa phòng không Palma']
  },
  {
    id: 'u-ssk1', name: 'Tàu ngầm Kilo 636 (HQ-182 Hồ Chí Minh)', callsign: 'KILO-182',
    side: 'friendly', domain: 'sub', code: 'SSK',
    lat: 16.240, lng: 108.580, homeLat: 16.122, homeLng: 108.221,
    speedKmh: 34, altText: '[-120M]', radarKm: 85, weaponRangeKm: 140,
    roe: 'FREE', emcon: 'PASSIVE', hp: 100, fireCooldownSec: 0,
    status: 'Lặn bí mật phục kích chống hạm', order: 'Phục kích tuyến tiếp cận biển Đà Nẵng',
    target: null, attackTargetId: null, orderDelaySec: 0, prepTotalSec: 0, prepRemSec: 0, prepStage: '',
    ammoPct: 100, fuelPct: 92, foodPct: 88, medPct: 95, burnRate: 'Thấp (0.8%/h)',
    equipment: ['Tàu ngầm điện-diesel Kilo 636', 'Tên lửa hành trình Kalibr-PL (3M-54E)', '18 Ngư lôi hạng nặng 533mm']
  },
  {
    id: 'u-hostile-1', name: 'Biên đội Khu trục Tên lửa Đối phương', callsign: 'OPFOR-DDG1',
    side: 'hostile', domain: 'sea', code: 'DDG',
    lat: 16.220, lng: 108.780, homeLat: 16.220, homeLng: 108.780,
    speedKmh: 50, altText: '[SURF]', radarKm: 160, weaponRangeKm: 115,
    roe: 'FREE', emcon: 'ACTIVE', hp: 100, fireCooldownSec: 0, detected: true,
    status: 'Đang cơ động áp sát vùng biển Sơn Trà', order: 'Trinh sát vũ trang & gây sức ép bờ biển',
    target: { lat: 16.140, lng: 108.450 }, attackTargetId: null, orderDelaySec: 0, prepTotalSec: 0, prepRemSec: 0, prepStage: '',
    ammoPct: 95, fuelPct: 90, foodPct: 95, medPct: 95, burnRate: 'N/A',
    equipment: ['Tàu khu trục tên lửa phòng không', 'Tên lửa hành trình đối hải / đối đất', 'Trực thăng săn ngầm trên hạm']
  },
  {
    id: 'u-hostile-2', name: 'Biên đội Tiêm kích & UAV Trinh sát Đối phương', callsign: 'OPFOR-AIR1',
    side: 'hostile', domain: 'air', code: 'AIR',
    lat: 16.480, lng: 109.120, homeLat: 16.480, homeLng: 109.120,
    speedKmh: 880, altText: '[10500M]', radarKm: 150, weaponRangeKm: 95,
    roe: 'FREE', emcon: 'ACTIVE', hp: 100, fireCooldownSec: 0, detected: true,
    status: 'Bay tuần tra trinh sát điện tử', order: 'Tiếp cận không phận Đà Nẵng',
    target: { lat: 16.080, lng: 108.250 }, attackTargetId: null, orderDelaySec: 0, prepTotalSec: 0, prepRemSec: 0, prepStage: '',
    ammoPct: 92, fuelPct: 86, foodPct: 100, medPct: 100, burnRate: 'N/A',
    equipment: ['Tiêm kích đa năng hạng nặng', 'UAV trinh sát tầm xa', 'Tên lửa không đối không tầm xa']
  }
];

// Mặc định khi mở ứng dụng là bản đồ trống hoàn toàn (không có đơn vị / vùng kiểm soát sẵn)
let UNITS = [];

// ==================== VÙNG KIỂM SOÁT ĐỘNG ====================
let CONTROL_ZONES = [];

const THEATER_ZONES_PRESET = {
  north: [
    { id: 'cz-hn', name: 'Thủ đô Hà Nội & Đồng bằng Sông Hồng', controlPct: 100, coords: [[21.25, 105.60], [21.25, 106.10], [20.80, 106.10], [20.80, 105.60]] },
    { id: 'cz-ls', name: 'Tuyến Biên giới Lạng Sơn - Chi Lăng', controlPct: 84,  coords: [[21.95, 106.50], [21.95, 107.05], [21.50, 107.05], [21.50, 106.50]] },
    { id: 'cz-hp', name: 'Cụm Cảng Hải Phòng - Quảng Ninh',     controlPct: 90,  coords: [[21.10, 106.55], [21.10, 107.25], [20.65, 107.25], [20.65, 106.55]] },
    { id: 'cz-vb', name: 'Vùng biển Vịnh Bắc Bộ',               controlPct: 55,  coords: [[21.20, 107.30], [21.20, 108.20], [20.20, 108.20], [20.20, 107.30]] }
  ],
  central: [
    { id: 'cz-dn', name: 'TP. Đà Nẵng (Khu vực Phòng thủ Trọng điểm)', controlPct: 100, coords: [[16.19, 108.05], [16.16, 108.31], [15.96, 108.28], [15.95, 108.03]] },
    { id: 'cz-db', name: 'TX. Điện Bàn & Bắc Quảng Nam',              controlPct: 92,  coords: [[15.95, 108.08], [15.96, 108.33], [15.78, 108.38], [15.79, 108.12]] },
    { id: 'cz-st', name: 'Vùng biển Cửa ngõ Đà Nẵng - Sơn Trà',       controlPct: 86,  coords: [[16.38, 108.25], [16.38, 108.72], [15.92, 108.72], [15.92, 108.32]] },
    { id: 'cz-hs', name: 'Vùng biển Ngoại khơi Đông Hoàng Sa',        controlPct: 42,  coords: [[16.55, 108.74], [16.55, 109.45], [15.90, 109.45], [15.90, 108.74]] }
  ],
  south: [
    { id: 'cz-sg', name: 'TP. Hồ Chí Minh - Biên Hòa',          controlPct: 100, coords: [[11.05, 106.45], [11.05, 106.95], [10.62, 106.95], [10.62, 106.45]] },
    { id: 'cz-tn', name: 'Tuyến Biên giới Tây Ninh - Mộc Bài',  controlPct: 82,  coords: [[11.45, 105.90], [11.45, 106.40], [10.95, 106.40], [10.95, 105.90]] },
    { id: 'cz-vt', name: 'Cụm Cảng Vũng Tàu - Cần Giờ',         controlPct: 91,  coords: [[10.60, 106.80], [10.60, 107.30], [10.20, 107.30], [10.20, 106.80]] },
    { id: 'cz-bn', name: 'Vùng biển Thềm lục địa phía Nam',     controlPct: 60,  coords: [[10.40, 107.35], [10.40, 108.15], [9.60, 108.15],  [9.60, 107.35]] }
  ],
  sea: [
    { id: 'cz-cr', name: 'Căn cứ Liên hợp Cam Ranh - Khánh Hòa', controlPct: 100, coords: [[12.35, 108.95], [12.35, 109.45], [11.75, 109.45], [11.75, 108.95]] },
    { id: 'cz-nt', name: 'Vùng biển Nam Trung Bộ',               controlPct: 85,  coords: [[12.60, 109.50], [12.60, 110.30], [11.50, 110.30], [11.50, 109.50]] },
    { id: 'cz-pq', name: 'Tuyến Hàng hải Đảo Phú Quý',           controlPct: 78,  coords: [[11.10, 108.60], [11.10, 109.45], [10.20, 109.45], [10.20, 108.60]] },
    { id: 'cz-ts', name: 'Vùng biển Cửa ngõ Quần đảo Trường Sa', controlPct: 48,  coords: [[11.60, 110.35], [11.60, 111.50], [10.30, 111.50], [10.30, 110.35]] }
  ]
};

// Tọa độ tái bố trí lực lượng chủ lực Quân Ta theo từng chiến trường (Bắc / Trung / Nam / Biển Đông)
const THEATER_FRIENDLY_LAYOUTS = {
  north: {
    hqName: 'BCH Quân khu 1 & Phòng thủ Thủ đô (HQ-QK1)',
    hqCallsign: 'HQ-QK1',
    positions: {
      'u-hq305': { lat: 21.260, lng: 106.210 },
      'u-bb1':   { lat: 21.620, lng: 106.560 },
      'u-arm1':  { lat: 21.430, lng: 106.380 },
      'u-sam1':  { lat: 21.180, lng: 106.110 },
      'u-log1':  { lat: 21.140, lng: 106.020 },
      'u-air1':  { lat: 21.397, lng: 106.266 },
      'u-ffg1':  { lat: 20.820, lng: 107.180 },
      'u-ssk1':  { lat: 20.520, lng: 107.520 }
    }
  },
  central: {
    hqName: 'BCH Sư đoàn Bộ binh 305 (HQ)',
    hqCallsign: 'HQ-305',
    positions: {
      'u-hq305': { lat: 16.035, lng: 108.175 },
      'u-bb1':   { lat: 15.985, lng: 108.145 },
      'u-arm1':  { lat: 15.930, lng: 108.205 },
      'u-sam1':  { lat: 16.075, lng: 108.155 },
      'u-log1':  { lat: 16.052, lng: 108.130 },
      'u-air1':  { lat: 16.043, lng: 108.199 },
      'u-ffg1':  { lat: 16.140, lng: 108.420 },
      'u-ssk1':  { lat: 16.240, lng: 108.580 }
    }
  },
  south: {
    hqName: 'BCH Quân khu 7 — Phòng thủ Đông Nam Bộ (HQ-QK7)',
    hqCallsign: 'HQ-QK7',
    positions: {
      'u-hq305': { lat: 10.823, lng: 106.629 },
      'u-bb1':   { lat: 11.180, lng: 106.180 },
      'u-arm1':  { lat: 11.040, lng: 106.390 },
      'u-sam1':  { lat: 10.920, lng: 106.720 },
      'u-log1':  { lat: 10.840, lng: 106.590 },
      'u-air1':  { lat: 10.976, lng: 106.818 },
      'u-ffg1':  { lat: 10.220, lng: 107.450 },
      'u-ssk1':  { lat: 9.950,  lng: 107.780 }
    }
  },
  sea: {
    hqName: 'BCH Vùng 4 Hải quân — Cam Ranh (HQ-V4)',
    hqCallsign: 'HQ-V4',
    positions: {
      'u-hq305': { lat: 11.998, lng: 109.145 },
      'u-bb1':   { lat: 12.090, lng: 109.110 },
      'u-arm1':  { lat: 11.880, lng: 109.090 },
      'u-sam1':  { lat: 12.025, lng: 109.180 },
      'u-log1':  { lat: 11.970, lng: 109.100 },
      'u-air1':  { lat: 11.998, lng: 109.219 },
      'u-ffg1':  { lat: 11.850, lng: 109.720 },
      'u-ssk1':  { lat: 11.550, lng: 110.080 }
    }
  }
};

// ==================== HỆ THỐNG A-LIFE & DÂN QUÂN TỰ VỆ (DQTV) ====================
const ALIFE_ZONES = [
  { id: 'az-dn', name: 'Nội đô Đà Nẵng',            lat: 16.054, lng: 108.202, radiusKm: 14, pop: 785000,  evacPct: 12, militiaName: 'Trung đội Tự vệ Đô thị Đà Nẵng',      militiaCode: 'DQ-DN',  domain: 'land', mobilized: false },
  { id: 'az-hv', name: 'Hòa Vang - QL14B',          lat: 15.965, lng: 108.120, radiusKm: 16, pop: 148000,  evacPct: 8,  militiaName: 'Đại đội Dân quân Thường trực Hòa Vang', militiaCode: 'DQ-HV',  domain: 'land', mobilized: false },
  { id: 'az-st', name: 'Bán đảo Sơn Trà - Thọ Quang', lat: 16.115, lng: 108.255, radiusKm: 28, pop: 62000,   evacPct: 5,  militiaName: 'Hải đội Dân quân Biển Thọ Quang',       militiaCode: 'DQB-ST', domain: 'sea',  mobilized: false },
  { id: 'az-db', name: 'Điện Bàn - Hội An',         lat: 15.880, lng: 108.260, radiusKm: 18, pop: 235000,  evacPct: 6,  militiaName: 'Tiểu đoàn Dân quân Cơ động Điện Bàn',  militiaCode: 'DQ-DB',  domain: 'land', mobilized: false },
  { id: 'az-hn', name: 'Nội đô Hà Nội',             lat: 21.028, lng: 105.835, radiusKm: 22, pop: 3200000, evacPct: 2,  militiaName: 'Lữ đoàn Tự vệ Thủ đô',                  militiaCode: 'DQ-HN',  domain: 'land', mobilized: false },
  { id: 'az-ls', name: 'Biên giới Lạng Sơn',        lat: 21.853, lng: 106.761, radiusKm: 25, pop: 184000,  evacPct: 4,  militiaName: 'Đội Dân quân Biên giới Lạng Sơn',       militiaCode: 'DQ-LS',  domain: 'land', mobilized: false },
  { id: 'az-hp', name: 'Hải Phòng - Cát Hải',       lat: 20.844, lng: 106.688, radiusKm: 26, pop: 920000,  evacPct: 3,  militiaName: 'Hải đội Dân quân Biển Hải Phòng',       militiaCode: 'DQB-HP', domain: 'sea',  mobilized: false },
  { id: 'az-sg', name: 'TP. Hồ Chí Minh',           lat: 10.823, lng: 106.629, radiusKm: 22, pop: 4500000, evacPct: 2,  militiaName: 'Lực lượng Tự vệ TP.HCM',                militiaCode: 'DQ-SG',  domain: 'land', mobilized: false },
  { id: 'az-tn', name: 'Biên giới Tây Ninh',        lat: 11.310, lng: 106.098, radiusKm: 24, pop: 215000,  evacPct: 4,  militiaName: 'Đại đội Dân quân Biên giới Tây Ninh',   militiaCode: 'DQ-TN',  domain: 'land', mobilized: false },
  { id: 'az-cr', name: 'Cam Ranh - Khánh Hòa',      lat: 11.921, lng: 109.159, radiusKm: 30, pop: 138000,  evacPct: 5,  militiaName: 'Hải đội Dân quân Biển Khánh Hòa',       militiaCode: 'DQB-CR', domain: 'sea',  mobilized: false }
];

// ==================== HỌC THUYẾT QUỐC GIA ĐỐI PHƯƠNG ====================
const NATION_DOCTRINES = {
  DRAGON:  { name: 'Hải quân & Không quân Viễn chinh Phương Bắc', codePrefix: 'DRG-', seaRatio: 0.45, airRatio: 0.40, lootPool: ['Tên lửa đối hạm tầm xa YJ-18', 'Radar dẫn bắn mảng pha', 'UAV trinh sát cánh cố định', 'Tổ hợp tên lửa phòng không vác vai'] },
  IRON:    { name: 'Tập đoàn Quân Thiết giáp Lục địa',            codePrefix: 'IRN-', seaRatio: 0.10, airRatio: 0.25, lootPool: ['Xe chiến đấu bộ binh thu giữ', 'Đạn pháo dẫn đường 155mm', 'Tổ hợp chống tăng thế hệ mới', 'Máy vô tuyến mã hóa chiến thuật'] },
  HYDRA:   { name: 'Liên quân Đổ bộ Đường biển - Đường không',    codePrefix: 'HYD-', seaRatio: 0.40, airRatio: 0.35, lootPool: ['Xuồng đổ bộ cao tốc', 'Kính nhìn đêm ảnh nhiệt', 'Súng trường tiến công hiện đại', 'Đạn cối dẫn đường chính xác'] },
  VIPER:   { name: 'Lực lượng Đột kích Biên giới Tây Nam',        codePrefix: 'VPR-', seaRatio: 0.10, airRatio: 0.20, lootPool: ['Xe bọc thép trinh sát hạng nhẹ', 'UAV cảm tử FPV', 'Súng bắn tỉa công phá 12.7mm', 'Cơ số đạn dược & quân y dã chiến'] },
  PHANTOM: { name: 'Hạm đội Phong tỏa Hàng hải',                  codePrefix: 'PHT-', seaRatio: 0.60, airRatio: 0.35, lootPool: ['Phao thủy âm chống ngầm', 'Ngư lôi hạng nhẹ tự dẫn', 'Thiết bị tác chiến điện tử hải quân', 'Tên lửa phòng không hạm tàu'] }
};

// ==================== DỮ LIỆU QUẢN LÝ NHÂN SỰ (SQLITE BACKEND) ====================
let SQLITE_TOTAL_SOLDIERS = 28000;
let SQLITE_FILTERED_SOLDIERS = 28000;
let SOLDIER_PAGE_CACHE = {};
let SELECTED_SOLDIER_ID = 1;
let SELECTED_SOLDIER_OBJ = null;
let FAV_ONLY = false;
let CURRENT_SHEET = 'roster';

async function generateSoldiers(totalCount) {
  try {
    const res = await fetch('/api/soldiers/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ count: totalCount })
    });
    const data = await res.json();
    SQLITE_TOTAL_SOLDIERS = data.count || totalCount;
    SOLDIER_PAGE_CACHE = {};
    await populateUnitFilterDropdown();
    await applyPersonnelFilters();
    if (CURRENT_SHEET === 'summary') renderSummarySheet();
  } catch (e) {
    console.error('SQLite generateSoldiers failed:', e);
  }
}
