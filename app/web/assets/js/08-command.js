// STRATCOM C2 Studio — 08-command.js
// Classic script (not a module): all files share one global scope and load in numeric order.
// Top-level code must only *declare* things; cross-file calls happen later (events / window.onload).

// ==================== TƯ LỆNH HQ, CHỈ HUY ĐƠN VỊ & HỘI ĐỒNG THĂNG QUÂN HÀM ====================
const OFF_SURNAMES = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương', 'Lý', 'Trịnh', 'Đào', 'Lương', 'Tạ'];
const OFF_MIDS = ['Minh', 'Quốc', 'Văn', 'Hữu', 'Đức', 'Thanh', 'Xuân', 'Công', 'Trọng', 'Anh', 'Tuấn', 'Hoàng', 'Tiến', 'Ngọc', 'Khắc', 'Đình', 'Bá', 'Nhật'];
const OFF_GIVENS = ['Quân', 'Hưng', 'Thành', 'Lợi', 'Kiên', 'Dũng', 'Hải', 'Tùng', 'Nam', 'Đạt', 'Vinh', 'Khoa', 'Thắng', 'Cường', 'Sơn', 'Long', 'Bình', 'Trí', 'Khánh', 'Toàn', 'Phong', 'Huy', 'Tuấn', 'Phúc', 'Nghĩa', 'Lâm'];
const OFF_PROVINCES = ['Hà Nội', 'Hải Phòng', 'Nghệ An', 'Thanh Hóa', 'Quảng Bình', 'Quảng Trị', 'Huế', 'Đà Nẵng', 'Quảng Nam', 'Quảng Ngãi', 'Bình Định', 'Khánh Hòa', 'Đắk Lắk', 'TP.HCM', 'Đồng Nai', 'Cần Thơ', 'Bắc Giang', 'Thái Nguyên', 'Nam Định', 'Hà Tĩnh'];

function _rndInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function _pickUniqueOfficerName(usedSet) {
  for (let t = 0; t < 50; t++) {
    const s = OFF_SURNAMES[Math.floor(Math.random() * OFF_SURNAMES.length)];
    const m = OFF_MIDS[Math.floor(Math.random() * OFF_MIDS.length)];
    const g = OFF_GIVENS[Math.floor(Math.random() * OFF_GIVENS.length)];
    const full = `${s} ${m} ${g}`;
    if (!usedSet.has(full)) { usedSet.add(full); return { full, last: g }; }
  }
  const fallback = `Nguyễn Văn Minh ${_rndInt(10, 99)}`;
  usedSet.add(fallback);
  return { full: fallback, last: 'Minh' };
}

let HQ_COMMANDERS = [];
let UNIT_CMD_POOL = [];

function regenerateAllCommanders() {
  const used = new Set();
  const hqArchetypes = [
    {
      id: 'hq-1', rank: 'Đại tá', shortPrefix: 'ĐT',
      iq: [86, 96], cr: [84, 94], lg: [80, 92], itg: [84, 96],
      style: 'Hiệp đồng Gọng kìm & Cơ động Đột biến',
      desc: 'Tư duy hiện đại, biết phối hợp Pháo–Tăng–Không quân bọc sườn, chủ động tiếp vận đón đầu và đề xuất thăng hàm công tâm theo chiến công.'
    },
    {
      id: 'hq-2', rank: 'Đại tá', shortPrefix: 'ĐT',
      iq: [75, 85], cr: [62, 74], lg: [80, 92], itg: [78, 90],
      style: 'Chính quy Bài bản — Phòng ngự Chiều sâu',
      desc: 'Tác phong thận trọng, tổ chức hậu cần và bảo toàn lực lượng tốt, kỷ luật chặt chẽ nhưng ít đột phá chiến thuật.'
    },
    {
      id: 'hq-3', rank: 'Thượng tá', shortPrefix: 'TT',
      iq: [78, 88], cr: [88, 98], lg: [56, 70], itg: [64, 78],
      style: 'Táo bạo Đột kích — Đánh thọc sâu',
      desc: 'Rất sáng tạo trong cơ động bất ngờ & đánh vào sườn địch, nhưng hay quên tuyến hậu cần nếu chiến dịch kéo dài.'
    },
    {
      id: 'hq-4', rank: 'Đại tá', shortPrefix: 'ĐT',
      iq: [40, 54], cr: [30, 44], lg: [42, 58], itg: [22, 42],
      style: 'Quan liêu Bảo thủ — Đánh vỗ mặt',
      desc: 'Năng lực thực chiến yếu, ra lệnh chậm & cứng nhắc, thường xuyên duyệt tờ trình thăng cấp cho người quen hoặc nhận đút lót!'
    }
  ];

  HQ_COMMANDERS = hqArchetypes.map(a => {
    const nm = _pickUniqueOfficerName(used);
    const home = OFF_PROVINCES[Math.floor(Math.random() * OFF_PROVINCES.length)];
    return {
      id: a.id,
      rank: a.rank,
      name: nm.full,
      shortName: `${a.shortPrefix} ${nm.last}`,
      hometown: home,
      birthYear: _rndInt(1972, 1983),
      tacticalIQ: _rndInt(a.iq[0], a.iq[1]),
      creativity: _rndInt(a.cr[0], a.cr[1]),
      logisticsSkill: _rndInt(a.lg[0], a.lg[1]),
      integrity: _rndInt(a.itg[0], a.itg[1]),
      style: a.style,
      desc: `Quê ${home}. ${a.desc}`
    };
  });

  const unitTraits = [
    { trait: 'Linh hoạt • Quyết đoán', cmp: [82, 94], ini: [80, 92], dis: [80, 92], itg: [80, 94], ranks: ['Thiếu tá', 'Đại úy'] },
    { trait: 'Táo bạo • Đánh sườn',    cmp: [78, 90], ini: [86, 96], dis: [70, 84], itg: [72, 88], ranks: ['Đại úy', 'Thượng úy'] },
    { trait: 'Kỷ luật thép',            cmp: [78, 88], ini: [68, 80], dis: [88, 98], itg: [85, 96], ranks: ['Thiếu tá', 'Đại úy'] },
    { trait: 'Bài bản • Ổn định',       cmp: [70, 82], ini: [68, 80], dis: [74, 86], itg: [74, 88], ranks: ['Đại úy', 'Thượng úy'] },
    { trait: 'Sáng tạo Thực địa',       cmp: [76, 88], ini: [82, 94], dis: [70, 82], itg: [76, 90], ranks: ['Thượng úy', 'Đại úy'] },
    { trait: 'Thận trọng • Bảo toàn',   cmp: [66, 78], ini: [60, 74], dis: [76, 88], itg: [76, 88], ranks: ['Đại úy', 'Thượng úy'] },
    { trait: 'Cứng nhắc • Chậm lệnh',   cmp: [42, 54], ini: [36, 48], dis: [50, 64], itg: [32, 48], ranks: ['Đại úy', 'Thiếu tá'] },
    { trait: 'Tinh nhuệ • Chủ động',    cmp: [85, 96], ini: [82, 94], dis: [82, 94], itg: [84, 96], ranks: ['Thiếu tá', 'Đại úy'] }
  ];

  UNIT_CMD_POOL = Array.from({ length: 12 }, (_, idx) => {
    const tmpl = unitTraits[idx % unitTraits.length];
    const nm = _pickUniqueOfficerName(used);
    return {
      rank: tmpl.ranks[Math.floor(Math.random() * tmpl.ranks.length)],
      name: nm.full,
      hometown: OFF_PROVINCES[Math.floor(Math.random() * OFF_PROVINCES.length)],
      birthYear: _rndInt(1982, 1995),
      competence: _rndInt(tmpl.cmp[0], tmpl.cmp[1]),
      initiative: _rndInt(tmpl.ini[0], tmpl.ini[1]),
      discipline: _rndInt(tmpl.dis[0], tmpl.dis[1]),
      integrity: _rndInt(tmpl.itg[0], tmpl.itg[1]),
      trait: tmpl.trait
    };
  });

  SIM.hqCommanderId = HQ_COMMANDERS[0].id;
  // Gán chỉ huy mới hoàn toàn cho từng đơn vị Quân Ta
  let uIdx = 0;
  UNITS.forEach(u => {
    if (u.side === 'hostile') return;
    if (u.id === 'u-hq305') {
      const hq = HQ_COMMANDERS[0];
      u.commander = { rank: hq.rank, name: hq.name, hometown: hq.hometown, competence: hq.tacticalIQ, initiative: hq.creativity, discipline: hq.logisticsSkill, integrity: hq.integrity, trait: hq.style };
    } else {
      u.commander = { ...UNIT_CMD_POOL[uIdx % UNIT_CMD_POOL.length] };
      uIdx++;
    }
  });
}

async function regenerateCampaignCast(reasonTag = 'NEW') {
  regenerateAllCommanders();
  SIM.pendingPromotions = [];
  updatePromoBadge();
  SOLDIER_PAGE_CACHE = {};
  SELECTED_SOLDIER_ID = 1;
  SELECTED_SOLDIER_OBJ = null;

  try {
    const res = await fetch('/api/soldiers/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        count: SQLITE_TOTAL_SOLDIERS || 28000,
        reset_promotions: true
      })
    }).then(r => r.json());
    SQLITE_TOTAL_SOLDIERS = res.count || SQLITE_TOTAL_SOLDIERS;
    await populateUnitFilterDropdown();
    await applyPersonnelFilters();
    if (CURRENT_SHEET === 'summary') renderSummarySheet();
    await requestNewPromotionBatch(true);
    const hq = getActiveHQCommander();
    addC2Log(`[NHÂN SỰ MÀN MỚI] Đã khởi tạo mới 100% Tư lệnh HQ (${hq.rank} ${hq.name}), Chỉ huy các đơn vị & ${SQLITE_TOTAL_SOLDIERS.toLocaleString('vi-VN')} hồ sơ chiến sĩ trong SQLite!`);
  } catch (e) {
    console.error('regenerateCampaignCast error:', e);
  }
  renderUnitInspector();
}

function getActiveHQCommander() {
  if (HQ_COMMANDERS.length === 0) regenerateAllCommanders();
  return HQ_COMMANDERS.find(c => c.id === SIM.hqCommanderId) || HQ_COMMANDERS[0];
}

function initUnitCommanders() {
  if (HQ_COMMANDERS.length === 0 || UNIT_CMD_POOL.length === 0) {
    regenerateAllCommanders();
    return;
  }
  let idx = 0;
  UNITS.forEach(u => {
    if (u.side === 'hostile') return;
    if (!u.commander) {
      if (u.id === 'u-hq305') {
        const hq = getActiveHQCommander();
        u.commander = { rank: hq.rank, name: hq.name, hometown: hq.hometown, competence: hq.tacticalIQ, initiative: hq.creativity, discipline: hq.logisticsSkill, integrity: hq.integrity, trait: hq.style };
      } else {
        u.commander = { ...UNIT_CMD_POOL[idx % UNIT_CMD_POOL.length] };
        idx++;
      }
    }
  });
}

function getCommanderOrderModifiers(u) {
  const c = u && u.commander;
  if (!c) return { delayMult: 1.0, prepMult: 1.0, tag: 'Chuẩn CO2' };
  const score = (c.competence * 0.55 + c.initiative * 0.45);
  if (score >= 82) return { delayMult: 0.65, prepMult: 0.70, tag: 'Tinh nhuệ -32% trễ' };
  if (score >= 70) return { delayMult: 0.85, prepMult: 0.88, tag: 'Linh hoạt -14% trễ' };
  if (score < 56)  return { delayMult: 1.55, prepMult: 1.48, tag: 'Chậm trễ +50% trễ' };
  return { delayMult: 1.0, prepMult: 1.0, tag: 'Chuẩn CO2' };
}

function renderUnitCommanderCard(u) {
  if (u.side === 'hostile') return '';
  if (!u.commander) initUnitCommanders();
  const c = u.commander;
  if (!c) return '';
  const qColor = c.competence >= 80 ? 'text-[#A7D15A]' : (c.competence < 58 ? 'text-red-400' : 'text-amber-300');
  return `
    <div class="border border-[#23272F] bg-[#0F1318] p-2 rounded-[3px] space-y-1">
      <div class="flex items-center justify-between gap-1">
        <span class="mono text-[9px] font-bold uppercase text-slate-500">CHỈ HUY TRƯỞNG</span>
        <button onclick="rotateUnitCommander('${u.id}')" class="text-[9px] mono text-sky-400 hover:text-sky-200 underline">ĐỔI CHỈ HUY</button>
      </div>
      <div class="flex items-center justify-between gap-1">
        <span class="text-[11px] font-bold text-slate-100 truncate">${c.rank} ${c.name}</span>
        <span class="mono text-[9px] font-bold ${qColor}">${c.competence}/100</span>
      </div>
      <div class="text-[9.5px] text-amber-300/90 mono truncate">${c.trait}${c.hometown ? ' • Quê ' + c.hometown : ''}</div>
      <div class="grid grid-cols-3 gap-1 pt-0.5 mono text-[8.5px] text-slate-400">
        <div class="bg-black/40 px-1 py-0.5 rounded-[2px]">N.LỰC <strong class="${qColor}">${c.competence}</strong></div>
        <div class="bg-black/40 px-1 py-0.5 rounded-[2px]">C.ĐỘNG <strong class="text-sky-300">${c.initiative}</strong></div>
        <div class="bg-black/40 px-1 py-0.5 rounded-[2px]">K.LUẬT <strong class="text-slate-200">${c.discipline}</strong></div>
      </div>
    </div>
  `;
}

function rotateUnitCommander(unitId) {
  const u = UNITS.find(x => x.id === unitId);
  if (!u || u.side === 'hostile') return;
  if (u.id === 'u-hq305') { openHQCommanderModal(); return; }
  const curName = u.commander ? u.commander.name : '';
  const curIdx = UNIT_CMD_POOL.findIndex(c => c.name === curName);
  const next = UNIT_CMD_POOL[(curIdx + 1) % UNIT_CMD_POOL.length];
  u.commander = { ...next };
  SFX.ping();
  addC2Log(`[BỔ NHIỆM CHỈ HUY] Điều động ${next.rank} ${next.name} (${next.trait} • Năng lực ${next.competence}) tiếp quản ${u.callsign}.`);
  showToast(`Đã bổ nhiệm ${next.rank} ${next.name} chỉ huy ${u.callsign}!`);
  renderUnitInspector();
}

function openHQCommanderModal() {
  const hq = getActiveHQCommander();
  const box = document.getElementById('hq-cmd-active-box');
  const roster = document.getElementById('hq-cmd-roster');
  const chk = document.getElementById('hq-auto-ai-chk');
  if (chk) chk.checked = SIM.hqAutoAI;

  box.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <div class="mono text-[9.5px] text-[#A7D15A] font-bold uppercase">TƯ LỆNH HQ ĐƯƠNG NHIỆM</div>
        <div class="text-sm font-bold text-white">${hq.rank} ${hq.name} <span class="text-xs font-normal text-amber-300">• ${hq.style}</span></div>
      </div>
      <div class="grid grid-cols-4 gap-1.5 mono text-[10px]">
        <div class="px-2 py-1 bg-black/50 border border-[#23272F] rounded-[2px] text-center"><div class="text-[8.5px] text-slate-400">TƯ DUY</div><strong class="text-[#A7D15A]">${hq.tacticalIQ}</strong></div>
        <div class="px-2 py-1 bg-black/50 border border-[#23272F] rounded-[2px] text-center"><div class="text-[8.5px] text-slate-400">SÁNG TẠO</div><strong class="text-sky-300">${hq.creativity}</strong></div>
        <div class="px-2 py-1 bg-black/50 border border-[#23272F] rounded-[2px] text-center"><div class="text-[8.5px] text-slate-400">HẬU CẦN</div><strong class="text-amber-300">${hq.logisticsSkill}</strong></div>
        <div class="px-2 py-1 bg-black/50 border border-[#23272F] rounded-[2px] text-center"><div class="text-[8.5px] text-slate-400">LIÊM CHÍNH</div><strong class="${hq.integrity >= 75 ? 'text-[#A7D15A]' : 'text-red-400'}">${hq.integrity}</strong></div>
      </div>
    </div>
    <div class="text-[11px] text-slate-300 mt-2">${hq.desc}</div>
  `;

  roster.innerHTML = HQ_COMMANDERS.map(c => {
    const isAct = c.id === hq.id;
    return `
      <div class="p-2.5 border ${isAct ? 'border-[#94B94F] bg-[#161E14]' : 'border-[#23272F] bg-[#13161C]'} rounded-[3px] flex flex-col justify-between gap-2">
        <div>
          <div class="flex items-center justify-between gap-1">
            <span class="font-bold text-xs text-white">${c.rank} ${c.name}</span>
            ${isAct ? '<span class="mono text-[9px] text-[#A7D15A] font-bold">● ĐƯƠNG NHIỆM</span>' : ''}
          </div>
          <div class="mono text-[9.5px] text-amber-300">${c.style}</div>
          <div class="text-[10.5px] text-slate-400 mt-1">${c.desc}</div>
        </div>
        <div class="flex items-center justify-between gap-1 pt-1 border-t border-[#23272F]">
          <span class="mono text-[9px] text-slate-300">IQ ${c.tacticalIQ} • ST ${c.creativity} • HC ${c.logisticsSkill} • LC <strong class="${c.integrity >= 70 ? 'text-[#A7D15A]' : 'text-red-400'}">${c.integrity}</strong></span>
          ${!isAct ? `<button onclick="appointHQCommander('${c.id}')" class="r-chip active">BỔ NHIỆM</button>` : ''}
        </div>
      </div>
    `;
  }).join('');

  document.getElementById('modal-hq-cmd').classList.add('open');
}

function appointHQCommander(cmdId) {
  const c = HQ_COMMANDERS.find(x => x.id === cmdId);
  if (!c) return;
  SIM.hqCommanderId = c.id;
  const hqUnit = UNITS.find(u => u.id === 'u-hq305');
  if (hqUnit) {
    hqUnit.commander = { rank: c.rank, name: c.name, competence: c.tacticalIQ, initiative: c.creativity, discipline: c.logisticsSkill, integrity: c.integrity, trait: c.style };
  }
  SFX.ping();
  addC2Log(`[BỔ NHIỆM TƯ LỆNH HQ] ${c.rank} ${c.name} (${c.style} • IQ ${c.tacticalIQ} • Liêm chính ${c.integrity}) chính thức tiếp quản Sở chỉ huy!`);
  showToast(`Đã bổ nhiệm ${c.rank} ${c.name} làm Tư lệnh HQ!`);
  openHQCommanderModal();
  renderUnitInspector();
}

function executeHQSmartBattlePlan(isAuto = true) {
  const hq = getActiveHQCommander();
  const detectedHostiles = UNITS.filter(u => u.side === 'hostile' && u.hp > 0 && (!SIM.layers.fow || u.detected));
  const friendlies = UNITS.filter(u => u.side === 'friendly' && u.hp > 0 && u.id !== 'u-hq305');

  // 1. Hậu cần chủ động đón đầu (nếu Tư lệnh HQ có logisticsSkill >= 70)
  if (hq.logisticsSkill >= 70) {
    const logU = friendlies.find(u => u.code === 'SUP' && !u.supplyMission);
    const needy = friendlies.find(u => u.code !== 'SUP' && (u.ammoPct < 45 || u.fuelPct < 40 || u.hp < 55));
    if (logU && needy) {
      resupplyUnitNow(needy.id);
      addC2Log(`[HQ-AI HẬU CẦN] ${hq.shortName} chủ động điều ${logU.callsign} tiếp liệu & sửa chữa đón đầu cho ${needy.callsign}.`);
    }
  }

  if (detectedHostiles.length === 0) {
    if (!isAuto) showToast('HQ-AI: Chưa phát hiện mục tiêu địch — duy trì đội hình trực chiến & hậu cần.');
    return;
  }

  // Chọn mục tiêu ưu tiên cao nhất (Ổ dịch Zombie hoặc mục tiêu địch gần HQ nhất)
  const hqUnit = UNITS.find(u => u.id === 'u-hq305') || friendlies[0];
  const primaryTgt = [...detectedHostiles].sort((a, b) => {
    const prioA = (a.code === 'Z-HIVE' ? -200 : 0) + (hqUnit ? haversineKm(hqUnit.lat, hqUnit.lng, a.lat, a.lng) : 0);
    const prioB = (b.code === 'Z-HIVE' ? -200 : 0) + (hqUnit ? haversineKm(hqUnit.lat, hqUnit.lng, b.lat, b.lng) : 0);
    return prioA - prioB;
  })[0];

  let ordersIssued = 0;
  const isSmart = hq.tacticalIQ >= 78;
  const isCreative = hq.creativity >= 75;

  friendlies.forEach(u => {
    if (u.code === 'SUP' || u.prepRemSec > 0 || u.orderDelaySec > 0) return;

    // Rút lui bảo toàn nếu HP thấp & Tư lệnh có tư duy tốt
    if (isSmart && u.hp < 32 && u.domain === 'land') {
      assignLandRoute(u, u.homeLat, u.homeLng);
      u.attackTargetId = null;
      u.order = `[HQ ${hq.shortName}] Rút về tuyến sau bảo toàn & sửa chữa`;
      u.status = 'Rút lui chiến thuật (HQ-AI)';
      ordersIssued++;
      return;
    }

    // Phối hợp hiệp đồng theo binh chủng
    if (canUnitEngage(u, primaryTgt)) {
      const dist = haversineKm(u.lat, u.lng, primaryTgt.lat, primaryTgt.lng);
      if (dist <= u.weaponRangeKm) {
        u.attackTargetId = primaryTgt.id;
        u.order = `[HQ ${hq.shortName}] Tập trung hỏa lực chế áp ${primaryTgt.callsign}`;
        ordersIssued++;
      } else if (u.domain === 'land' && u.code !== 'SAM' && primaryTgt.domain === 'land') {
        // Sáng tạo: Đánh bọc sườn theo đường OSM thay vì chạy thẳng vỗ mặt!
        const flankLat = primaryTgt.lat + (isCreative ? (u.code === 'ARM' ? 0.045 : -0.04) : 0);
        const flankLng = primaryTgt.lng + (isCreative ? -0.045 : 0);
        if (!isPointAtSea(flankLat, flankLng)) {
          assignLandRoute(u, flankLat, flankLng);
          u.attackTargetId = primaryTgt.id;
          u.order = isCreative
            ? `[HQ ${hq.shortName}] Đánh bọc sườn OSM vào ${primaryTgt.callsign}`
            : `[HQ ${hq.shortName}] Tiến công chính diện ${primaryTgt.callsign}`;
          ordersIssued++;
        }
      } else if (u.domain === 'air' && !getCurrentWeather().airHazard) {
        u.target = { lat: primaryTgt.lat, lng: primaryTgt.lng };
        u.attackTargetId = primaryTgt.id;
        u.order = `[HQ ${hq.shortName}] Không kích chi viện đánh ${primaryTgt.callsign}`;
        ordersIssued++;
      }
    }
  });

  if (ordersIssued > 0) {
    const planType = (isSmart && isCreative)
      ? 'HIỆP ĐỒNG BỌC SƯỜN & CHẾ ÁP ĐA MIỀN'
      : (isSmart ? 'PHỐI HỢP CHÍNH QUY & BẢO TOÀN LỰC LƯỢNG' : 'ĐÁNH VỖ MẶT CỨNG NHẮC');
    addC2Log(`[HQ-AI • ${hq.rank} ${hq.name}] Đã tự động hoạch định phương án "${planType}" nhắm vào ${primaryTgt.callsign} (${ordersIssued} đơn vị thực thi).`);
    if (!isAuto) {
      SFX.ping();
      showToast(`HQ-AI (${hq.shortName}): Đã ban hành phương án ${planType}!`);
      closeModal('modal-hq-cmd');
    }
    renderAllUnitsOnMap();
  } else if (!isAuto) {
    showToast('HQ-AI: Các đơn vị đã ở trạng thái triển khai tối ưu.');
  }
}

function runHQCommanderAI(dtSec) {
  if (SIM.campaignEnded) return;
  // 1. Tự động hoạch định chiến thuật theo năng lực Tư lệnh HQ
  if (SIM.hqAutoAI) {
    SIM.hqPlanCooldownSec = (SIM.hqPlanCooldownSec || 0) + dtSec;
    const hq = getActiveHQCommander();
    const interval = hq.tacticalIQ >= 80 ? 1500 : (hq.tacticalIQ < 55 ? 3600 : 2400);
    if (SIM.hqPlanCooldownSec >= interval) {
      SIM.hqPlanCooldownSec = 0;
      executeHQSmartBattlePlan(true);
    }
  }

  // 2. Định kỳ HQ gửi Tờ trình Đề xuất Thăng Quân hàm dựa trên tình hình chiến sự
  SIM.promoTimerSec = (SIM.promoTimerSec || 0) + dtSec;
  if (SIM.promoTimerSec >= 2700 && (SIM.pendingPromotions || []).length < 3) {
    SIM.promoTimerSec = 0;
    requestNewPromotionBatch(true);
  }
}

function runUnitTacticalAutonomy(dtSec) {
  if (SIM.campaignEnded) return;
  UNITS.forEach(u => {
    if (u.side === 'hostile' || u.hp <= 0 || !u.commander) return;
    const c = u.commander;
    if (u._autoCooldownSec > 0) { u._autoCooldownSec = Math.max(0, u._autoCooldownSec - dtSec); return; }

    // Chỉ huy giỏi & chủ động cao tự xử lý tình huống sinh tử trên thực địa!
    if (c.initiative >= 76 && c.competence >= 75) {
      if (u.hp < 34 && u.domain === 'land' && u.code !== 'SUP' && !u._tacticalRetreat) {
        u._tacticalRetreat = true;
        u._autoCooldownSec = 900;
        u.attackTargetId = null;
        assignLandRoute(u, u.homeLat, u.homeLng);
        u.order = `[Chủ động] ${c.rank} ${c.name} rút lui bảo toàn lực lượng`;
        u.status = 'Tự chủ rút lui chiến thuật';
        addC2Log(`[CHỈ HUY CHỦ ĐỘNG] ${c.rank} ${c.name} (${u.callsign}) nhận thấy HP còn ${u.hp}% — tự động rút về tuyến sau theo đường OSM tránh bị xóa sổ!`);
      } else if ((u.ammoPct < 22 || u.fuelPct < 22) && u.emcon !== 'PASSIVE') {
        u.emcon = 'PASSIVE';
        u._autoCooldownSec = 900;
        addC2Log(`[CHỈ HUY CHỦ ĐỘNG] ${c.rank} ${c.name} (${u.callsign}) chủ động chuyển Radar sang PASSIVE để ẩn mình chờ tiếp vận.`);
      }
    }
  });
}

// ==================== HỘI ĐỒNG THĂNG QUÂN HÀM (SQLITE PERSISTENT) ====================
function updatePromoBadge() {
  const cnt = (SIM.pendingPromotions || []).filter(p => p.status === 'PENDING').length;
  const el = document.getElementById('promo-badge-cnt');
  if (el) el.textContent = String(cnt);
}

async function requestNewPromotionBatch(isAuto = false) {
  const hq = getActiveHQCommander();
  const activeIds = UNITS.filter(u => u.side === 'friendly' && u.hp > 0).map(u => u.id);
  try {
    const res = await fetch('/api/promotions/nominate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        count: isAuto ? 2 : 3,
        hq_integrity: hq.integrity,
        enemy_kia: SIM.losses.enemyKia || 0,
        active_unit_ids: activeIds
      })
    }).then(r => r.json());
    const incoming = res.proposals || [];
    SIM.pendingPromotions = [...incoming, ...(SIM.pendingPromotions || []).filter(p => p.status === 'PENDING')].slice(0, 6);
    updatePromoBadge();
    if (incoming.length > 0) {
      addC2Log(`[★ TỜ TRÌNH QUÂN HÀM] Tư lệnh HQ (${hq.rank} ${hq.name}) vừa trình danh sách đề xuất thăng quân hàm cho ${incoming.length} quân nhân — Chờ Tổng Tư lệnh phê duyệt!`);
      if (!isAuto) {
        SFX.ping();
        renderPromotionModalContent();
      }
    }
  } catch (e) {
    if (!isAuto) showToast('Lỗi tải đề xuất thăng quân hàm: ' + e.message);
  }
}

async function openPromotionModal() {
  if (!SIM.pendingPromotions || SIM.pendingPromotions.length === 0) {
    await requestNewPromotionBatch(true);
  }
  await renderPromotionModalContent();
  document.getElementById('modal-promotions').classList.add('open');
}

async function renderPromotionModalContent() {
  const hq = getActiveHQCommander();
  const intEl = document.getElementById('promo-hq-int');
  if (intEl) {
    intEl.textContent = `${hq.integrity}/100`;
    intEl.className = hq.integrity >= 75 ? 'text-[#A7D15A]' : (hq.integrity < 55 ? 'text-red-400' : 'text-amber-300');
  }

  const listEl = document.getElementById('promo-pending-list');
  const pending = (SIM.pendingPromotions || []).filter(p => p.status === 'PENDING');
  if (pending.length === 0) {
    listEl.innerHTML = '<div class="p-4 text-center mono text-[11px] text-slate-500 border border-[#23272F] rounded-[3px]">Chưa có tờ trình đề xuất nào đang chờ duyệt. Bấm "+ TRIỆU TẬP HỘI ĐỒNG MỚI" để HQ lập danh sách.</div>';
  } else {
    listEl.innerHTML = pending.map(p => {
      let intelHtml = '';
      if (p.investigated) {
        const cls = p.trueOrigin === 'MERIT'
          ? 'border-[#94B94F]/60 bg-[#142012] text-[#A7D15A]'
          : (p.trueOrigin === 'NEPOTISM' ? 'border-amber-500/60 bg-amber-950/35 text-amber-200' : 'border-red-500/70 bg-red-950/40 text-red-200');
        intelHtml = `<div class="p-2 border ${cls} rounded-[2px] text-[10.5px] mt-1.5"><strong>[CỤC BẢO VỆ AN NINH]</strong> ${p.intelReport}</div>`;
      }
      return `
        <div class="p-3 bg-[#13161C] border border-[#2A303B] rounded-[3px] space-y-1.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="mono text-[9.5px] text-slate-500">SQLITE #${String(p.stt).padStart(5, '0')}</span>
              <span class="text-xs font-bold text-white ml-1.5">${p.fullName}</span>
              <span class="mono text-[10px] text-[#FCD34D] font-bold ml-1.5">${p.oldRank} → ${p.newRank}</span>
            </div>
            <span class="mono text-[9.5px] text-slate-400">${p.unitName}</span>
          </div>
          <div class="text-[11px] text-slate-300"><strong class="text-slate-400">Tờ trình HQ:</strong> "${p.officialReason}"</div>
          <div class="flex flex-wrap gap-3 mono text-[9.5px] text-slate-400">
            <span>ĐIỂM THỰC CHIẾN: <strong class="${p.combatScore >= 75 ? 'text-[#A7D15A]' : 'text-amber-300'}">${p.combatScore}/100</strong></span>
            <span>GIỜ TUYẾN ĐẦU: <strong class="text-white">${p.fieldHours}h</strong></span>
            <span>SĨ KHÍ: <strong class="text-sky-300">${p.morale}%</strong></span>
          </div>
          <div class="text-[10px] text-slate-400 italic">Ghi chú hồ sơ: ${p.clue}</div>
          ${intelHtml}
          <div class="flex flex-wrap justify-end gap-1.5 pt-1.5 border-t border-[#23272F]">
            ${!p.investigated ? `<button onclick="investigatePromotion('${p.id}')" class="r-chip">🔍 THẨM TRA AN NINH (-15 TỶ)</button>` : ''}
            <button onclick="decidePromotion('${p.id}', 'REJECT')" class="r-chip danger">✕ BÁC BỎ</button>
            <button onclick="decidePromotion('${p.id}', 'APPROVE')" class="r-chip active">✓ ĐỒNG THUẬN THĂNG HÀM</button>
          </div>
        </div>
      `;
    }).join('');
  }

  // Load persistent SQLite promotion history
  try {
    const hRes = await fetch('/api/promotions/history?limit=15').then(r => r.json());
    const hist = hRes.history || [];
    const hBox = document.getElementById('promo-history-list');
    if (hist.length === 0) {
      hBox.innerHTML = '<div class="text-slate-600">Chưa có quyết định thăng quân hàm nào trong CSDL SQLite.</div>';
    } else {
      hBox.innerHTML = hist.map(h => {
        const decCol = h.decision === 'APPROVE' ? 'text-[#A7D15A]' : 'text-red-400';
        const origTag = h.true_origin === 'MERIT' ? '[THỰC LỰC]' : (h.true_origin === 'NEPOTISM' ? '[QUEN BIẾT]' : '[ĐÚT LÓT]');
        return `<div class="p-1.5 bg-[#0C0E12] border border-[#1E232C] rounded-[2px] flex justify-between gap-2">
          <span class="truncate"><strong class="${decCol}">${h.decision === 'APPROVE' ? 'DUYỆT' : 'BÁC'}</strong> ${h.full_name} (${h.old_rank}→${h.new_rank}) <span class="text-slate-400">${origTag}</span></span>
          <span class="text-slate-500 shrink-0">${h.sim_time}</span>
        </div>`;
      }).join('');
    }
  } catch (e) {}
}

function investigatePromotion(promoId) {
  const p = (SIM.pendingPromotions || []).find(x => x.id === promoId);
  if (!p || p.investigated) return;
  if (SIM.budgetB < 15) {
    showToast('Ngân sách không đủ 15 Tỷ cho công tác Thẩm tra An ninh!');
    return;
  }
  SIM.budgetB -= 15;
  document.getElementById('strip-budget').textContent = SIM.budgetB.toLocaleString('vi-VN') + ' TỶ';
  p.investigated = true;
  SFX.ping();
  renderPromotionModalContent();
}

async function decidePromotion(promoId, decision) {
  const p = (SIM.pendingPromotions || []).find(x => x.id === promoId);
  if (!p) return;
  try {
    const res = await fetch('/api/promotions/decide', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stt: p.stt,
        new_rank: p.newRank,
        true_origin: p.trueOrigin,
        decision,
        sim_time: formatSimTime(SIM.timeMs)
      })
    }).then(r => r.json());

    p.status = decision;
    const hq = getActiveHQCommander();
    const unit = UNITS.find(u => u.id === p.unitId);

    if (decision === 'APPROVE') {
      if (p.trueOrigin === 'MERIT') {
        if (unit && unit.commander) unit.commander.competence = Math.min(100, unit.commander.competence + 4);
        SFX.ping();
        addC2Log(`[★ THĂNG QUÂN HÀM — THỰC LỰC] Đã thăng ${p.fullName} (${p.oldRank} → ${p.newRank}) trong SQLite! Sĩ khí đơn vị +6%, nâng cao hiệu suất chiến đấu.`);
      } else if (p.trueOrigin === 'NEPOTISM') {
        hq.integrity = Math.max(10, hq.integrity - 6);
        if (unit && unit.commander) unit.commander.competence = Math.max(30, unit.commander.competence - 7);
        SFX.alert();
        addC2Log(`[⚠ THĂNG HÀM QUEN BIẾT] Duyệt ${p.fullName} diện nâng đỡ — Sĩ khí ${p.unitName} tụt -8%, năng lực chỉ huy suy giảm!`);
      } else {
        hq.integrity = Math.max(5, hq.integrity - 12);
        if (unit && unit.commander) unit.commander.competence = Math.max(25, unit.commander.competence - 10);
        SFX.alert();
        addC2Log(`[⚠ BÊ BỐI ĐÚT LÓT] Duyệt tờ trình chạy hàm của ${p.fullName} — Sĩ khí tụt -12%, Liêm chính HQ giảm còn ${hq.integrity}/100!`);
      }
    } else {
      if (p.trueOrigin === 'BRIBERY') {
        hq.integrity = Math.min(100, hq.integrity + 5);
        if (p.bribeOfferB > 0) {
          SIM.budgetB += p.bribeOfferB;
          document.getElementById('strip-budget').textContent = SIM.budgetB.toLocaleString('vi-VN') + ' TỶ';
        }
        SFX.ping();
        addC2Log(`[⚖ KỶ LUẬT CHẠY HÀM] Bác bỏ đề xuất đút lót của ${p.fullName}, tịch thu +${p.bribeOfferB} Tỷ sung công quỹ! Sĩ khí toàn đơn vị +6%.`);
      } else if (p.trueOrigin === 'NEPOTISM') {
        hq.integrity = Math.min(100, hq.integrity + 3);
        SFX.ping();
        addC2Log(`[⚖ CÔNG BẰNG QUÂN ĐỘI] Bác bỏ đề xuất quen biết của ${p.fullName} — giữ vững kỷ luật & sĩ khí +4%.`);
      } else {
        addC2Log(`[HỘI ĐỒNG QUÂN HÀM] Đã bác bỏ đề xuất của ${p.fullName} (người có thực lực thật — sĩ khí đơn vị giảm nhẹ -5%).`);
      }
    }

    SOLDIER_PAGE_CACHE = {};
    updatePromoBadge();
    await renderPromotionModalContent();
    renderUnitInspector();
    showToast(res.note || 'Đã lưu quyết định thăng quân hàm vào SQLite!');
  } catch (e) {
    showToast('Lỗi xử lý quyết định thăng hàm: ' + e.message);
  }
}


// ==================== HẠ TẦNG CHIẾN LƯỢC KIÊN CỐ & AI ĐỊCH ĐÁNH PHÁ CẦU / SÂN BAY / KHO ====================
function openBaseContextMenu(x, y, base) {
  const menu = document.getElementById('ctx-menu');
  const title = document.getElementById('ctx-title');
  const box = document.getElementById('ctx-items-box');
  const hp = typeof base.hp === 'number' ? base.hp : 100;
  const stLabel = hp <= 0 ? 'TÊ LIỆT HOÀN TOÀN' : (hp < 65 ? 'HƯ HẠI KẾT CẤU' : 'HOẠT ĐỘNG BÌNH THƯỜNG');
  const stCol = hp <= 0 ? 'text-red-400' : (hp < 65 ? 'text-amber-300' : 'text-[#A7D15A]');
  const typeDesc = base.type === 'air' ? 'Đường băng & Hầm bê tông HAS kiên cố'
    : (base.type === 'depot' ? 'Tổng kho ngụy trang hầm núi phân tán' : 'Bến cầu cảng & Ụ tàu kiên cố');

  title.textContent = `CÔNG TRÌNH: ${base.code} — ${base.name}`;
  box.innerHTML = `
    <div class="px-2.5 py-1.5 text-[9.5px] mono text-slate-300 border-b border-[#23272F] space-y-0.5">
      <div>Trạng thái: <strong class="${stCol}">${stLabel} (${hp}% HP)</strong></div>
      <div class="text-slate-400">${typeDesc}</div>
    </div>
    ${hp < 100 ? `
      <button class="ctx-item text-[#A7D15A] font-bold" onclick="repairStrategicBase('${base.code}')">
        <span>🔧 Công binh khôi phục khẩn cấp (+45% HP)</span><span>-80 TỶ</span>
      </button>
    ` : ''}
    <button class="ctx-item" onclick="hideContextMenu()"><span>Đóng</span><span>ESC</span></button>
  `;
  menu.style.left = Math.min(window.innerWidth - 295, x) + 'px';
  menu.style.top = Math.min(window.innerHeight - 165, y) + 'px';
  menu.style.display = 'block';
}

function repairStrategicBase(code) {
  hideContextMenu();
  const b = STRATEGIC_BASES.find(x => x.code === code);
  if (!b) return;
  if (SIM.budgetB < 80) {
    showToast('Ngân sách không đủ 80 Tỷ để điều Công binh sửa chữa công trình chiến lược!');
    return;
  }
  SIM.budgetB -= 80;
  document.getElementById('strip-budget').textContent = SIM.budgetB.toLocaleString('vi-VN') + ' TỶ';
  b.hp = Math.min(100, (b.hp || 0) + 45);
  renderStrategicBases();
  SFX.ping();
  addC2Log(`[CÔNG BINH KHÔI PHỤC] Đã vá đường băng / gia cố ${b.name} (${b.code}) lên ${b.hp}% HP (-80 Tỷ).`);
  showToast(`Đã khôi phục ${b.code} lên ${b.hp}% HP!`);
}

async function resolveInfrastructureImpact(p, tgt) {
  const r = Math.random();
  if (tgt.kind === 'BASE') {
    const base = STRATEGIC_BASES.find(b => b.code === tgt.id);
    if (!base) return;
    spawnImpactFlash(base.lat, base.lng, '#F59E0B');

    // Tỷ lệ phá hủy thực tế cực thấp do công sự kiên cố, đường băng dài & hầm ngầm phân tán
    let dmg = 0;
    let hitDesc = '';
    if (r < 0.22) {
      dmg = 0;
      hitDesc = 'Bị hầm bê tông kiên cố & công sự ngụy trang vô hiệu hóa (0% hư hại)';
    } else if (r < 0.92) {
      dmg = 6 + Math.floor(Math.random() * 9); // 6-14% HP
      hitDesc = `Gây hư hại nhẹ kết cấu bề mặt (-${dmg}% HP)`;
    } else {
      // Chỉ ~8% xác suất trúng điểm yếu chí mạng (kho xăng / trạm điều hành / hầm đạn)
      dmg = 20 + Math.floor(Math.random() * 9); // 20-28% HP
      hitDesc = `TRÚNG ĐIỂM YẾU CHÍ MẠNG (-${dmg}% HP)`;
      if (base.type === 'depot') {
        WAREHOUSE.forEach(w => { w.stock = Math.max(0, Math.floor(w.stock * 0.85)); });
        hitDesc += ' — Cháy nổ thứ cấp mất 15% tồn kho!';
      }
    }

    const prevHp = base.hp;
    base.hp = Math.max(0, base.hp - dmg);
    renderStrategicBases();

    if (base.hp <= 0 && prevHp > 0) {
      if (base.type === 'depot') {
        WAREHOUSE.forEach(w => { w.stock = Math.max(0, Math.floor(w.stock * 0.70)); });
      }
      SFX.alert();
      addC2Log(`[⚠ PHÁ HỦY CĂN CỨ] ${p.label} của ${p.attackerCallsign} đã đánh TÊ LIỆT hoàn toàn ${base.name} (${base.code})! Cần Công binh khôi phục.`);
      showToast(`CẢNH BÁO: ${base.name} đã bị đánh TÊ LIỆT!`);
    } else {
      addC2Log(`[TẬP KÍCH HẠ TẦNG] ${p.label} từ ${p.attackerCallsign} rơi vào ${base.code}: ${hitDesc} (Còn ${base.hp}% HP).`);
    }
    return;
  }

  if (tgt.kind === 'BRIDGE') {
    spawnImpactFlash(tgt.lat, tgt.lng, '#EF4444');
    // Tỷ lệ thực tế phá cầu bê tông cốt thép: 1 quả tên lửa rất khó đánh sập ngay!
    let dmg = 0;
    let hitDesc = '';
    if (r < 0.35) {
      dmg = 8 + Math.floor(Math.random() * 8); // 8-15% (sứt mặt cầu)
      hitDesc = `Trượt nhịp chính, chỉ sứt mặt cầu (-${dmg}% HP)`;
    } else if (r < 0.85) {
      dmg = 22 + Math.floor(Math.random() * 13); // 22-34% (hư hại dầm)
      hitDesc = `Trúng dầm cầu gây hư hại nặng (-${dmg}% HP)`;
    } else {
      dmg = 52 + Math.floor(Math.random() * 17); // 52-68% (trúng trụ chính!)
      hitDesc = `TRÚNG TRỤ CẦU CHÍNH (-${dmg}% HP)`;
    }

    try {
      const res = await fetch('/api/bridges/damage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bridge_id: tgt.id, damage: dmg })
      }).then(x => x.json());
      if (res.bridge) {
        await refreshRoadsAndBridges();
        if (res.bridge.status === 'DESTROYED') {
          SFX.alert();
          addC2Log(`[💥 CẦU BỊ ĐỊCH ĐÁNH SẬP] ${p.label} từ ${p.attackerCallsign} đã đánh sập hoàn toàn ${res.bridge.name}! Tuyến đường bộ OSM bị cắt đứt!`);
          showToast(`CẢNH BÁO: Địch đã đánh sập ${res.bridge.name}!`);
          rerouteMovingLandUnits();
        } else {
          addC2Log(`[TẬP KÍCH CẦU OSM] ${p.label} từ ${p.attackerCallsign} đánh vào ${res.bridge.name}: ${hitDesc} (Còn ${res.bridge.hp}% HP).`);
        }
      }
    } catch (e) {}
  }
}

function runEnemyInfrastructureAI(dtSec) {
  if (SIM.campaignEnded) return;
  SIM._enemyInfraTimerSec = (SIM._enemyInfraTimerSec || 0) + dtSec;
  // NPC đánh giá kế hoạch tập kích hạ tầng định kỳ mỗi ~22 phút mô phỏng (tránh spam tên lửa vô lý)
  if (SIM._enemyInfraTimerSec < 1320) return;
  SIM._enemyInfraTimerSec = 0;

  const strikeUnits = UNITS.filter(u =>
    u.side === 'hostile' && u.hp > 0 && u.ammoPct >= 10 &&
    (u.domain === 'air' || u.domain === 'sea' || u.domain === 'sub')
  );
  if (strikeUnits.length === 0) return;

  const wx = getCurrentWeather();
  const friendlyMovingLand = UNITS.filter(u => u.side !== 'hostile' && u.domain === 'land' && u.hp > 0 && u.target);

  // Quyết định kế hoạch NPC:
  // 1) Nếu ta đang cơ động Lục quân/Tiếp vận mạnh -> Ưu tiên kế hoạch CẮT CẦU CÔ LẬP (INTERDICTION)
  // 2) Nếu địch đã chịu tổn thất (enemyKia >= 15) -> Kế hoạch CHẾ ÁP SÂN BAY / QUÂN CẢNG / TỔNG KHO
  const wantBridgeInterdiction = friendlyMovingLand.length > 0 && Math.random() < 0.55;
  const wantBaseStrike = (SIM.losses.enemyKia >= 10 || Math.random() < 0.35);

  for (const atk of strikeUnits) {
    if (atk.domain === 'air' && wx.airHazard) continue;
    const strikeRangeKm = Math.max(atk.weaponRangeKm, 180);

    if (wantBridgeInterdiction && currentBridges.length > 0) {
      const candBridge = currentBridges
        .filter(b => b.status !== 'DESTROYED' && haversineKm(atk.lat, atk.lng, b.lat, b.lng) <= strikeRangeKm)
        .sort((a, b) => haversineKm(atk.lat, atk.lng, a.lat, a.lng) - haversineKm(atk.lat, atk.lng, b.lat, b.lng))[0];
      if (candBridge) {
        atk.ammoPct = Math.max(0, +(atk.ammoPct - 8).toFixed(1));
        const label = atk.domain === 'sub' ? 'KALIBR' : (atk.domain === 'air' ? 'KH-31A' : 'ASM');
        const hitProb = 0.72 * wx.accMult;
        addC2Log(`[KẾ HOẠCH ĐỊCH — CẮT CẦU OSM] ${atk.callsign} phóng ${label} nhắm vào ${candBridge.name} nhằm cô lập tuyến cơ động Quân Ta!`);
        launchProjectile(atk, { id: candBridge.id, callsign: candBridge.id, lat: candBridge.lat, lng: candBridge.lng }, {
          label,
          willHit: Math.random() <= hitProb,
          weatherName: wx.name,
          infraTarget: { kind: 'BRIDGE', id: candBridge.id, name: candBridge.name, callsign: candBridge.name, lat: candBridge.lat, lng: candBridge.lng }
        });
        return;
      }
    }

    if (wantBaseStrike) {
      const candBase = STRATEGIC_BASES
        .filter(b => (b.hp === undefined || b.hp > 0) && haversineKm(atk.lat, atk.lng, b.lat, b.lng) <= strikeRangeKm)
        .sort((a, b) => haversineKm(atk.lat, atk.lng, a.lat, a.lng) - haversineKm(atk.lat, atk.lng, b.lat, b.lng))[0];
      if (candBase) {
        atk.ammoPct = Math.max(0, +(atk.ammoPct - 10).toFixed(1));
        const label = atk.domain === 'sub' ? 'KALIBR' : (atk.domain === 'air' ? 'KH-31A' : 'ASM');
        const hitProb = 0.68 * wx.accMult;
        addC2Log(`[KẾ HOẠCH ĐỊCH — TẬP KÍCH HẠ TẦNG] ${atk.callsign} phóng ${label} đánh vào ${candBase.name} (${candBase.code})!`);
        launchProjectile(atk, { id: candBase.code, callsign: candBase.code, lat: candBase.lat, lng: candBase.lng }, {
          label,
          willHit: Math.random() <= hitProb,
          weatherName: wx.name,
          infraTarget: { kind: 'BASE', id: candBase.code, name: candBase.name, callsign: candBase.code, lat: candBase.lat, lng: candBase.lng }
        });
        return;
      }
    }
  }
}
