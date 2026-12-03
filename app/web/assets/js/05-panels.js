// STRATCOM C2 Studio — 05-panels.js
// Classic script (not a module): all files share one global scope and load in numeric order.
// Top-level code must only *declare* things; cross-file calls happen later (events / window.onload).

// ==================== GIAO DIỆN ASSETS, OBJECTIVES & UNIT INSPECTOR ====================
function renderLeftObjectives() {
  const box = document.getElementById('left-objectives-box');
  if (!box) return;
  if (SIM.zombieMode) {
    const zAlive = UNITS.filter(u => u.isZombie && u.hp > 0).length;
    const coreFriendly = UNITS.filter(u => u.side === 'friendly' && u.code !== 'SUP' && u.hp > 0).length;
    const avgInf = SIM.zombieStats.avgInfectionPct || 0;
    if (coreFriendly === 0 || avgInf >= 75) {
      SIM.campaignEnded = true;
      SIM.campaignResult = 'DEFEAT';
      SIM.defeatReason = avgInf >= 75
        ? `Tỷ lệ lây nhiễm Z-Virus toàn chiến trường đã vượt ngưỡng thảm họa (${avgInf.toFixed(1)}% >= 75%).`
        : 'Toàn bộ lực lượng phòng thủ sinh học đã bị xóa sổ trước đại dịch Zombie.';
      SIM.speed = 0; setSpeed(0); SFX.alert();
      addC2Log(`[☣ THẤT BẠI PHÒNG THỦ SINH HỌC] ${SIM.defeatReason}`);
      openObjectivesModal('DEFEAT');
      return;
    }
    if (zAlive === 0) {
      SIM.campaignEnded = true;
      SIM.campaignResult = 'VICTORY';
      SIM.defeatReason = '';
      SIM.speed = 0; setSpeed(0); SFX.ping();
      addC2Log(`[☣ CHIẾN THẮNG ĐẠI DỊCH] Đã thanh tẩy 100% Ổ dịch & Bầy xác sống! Tỷ lệ nhiễm được khống chế ở mức ${avgInf.toFixed(1)}%.`);
      openObjectivesModal('VICTORY');
      return;
    }
    return;
  }
  const avgControl = Math.round(CONTROL_ZONES.reduce((a, b) => a + b.controlPct, 0) / Math.max(1, CONTROL_ZONES.length));
  const hostilesAlive = UNITS.filter(u => u.side === 'hostile' && u.hp > 0).length;
  const detectedCount = UNITS.filter(u => u.side === 'hostile' && u.hp > 0 && u.detected).length;
  const civTotal = SIM.losses.civDead + SIM.losses.civInjured;
  const r = SIM.rules;

  const items = [
    { done: detectedCount > 0 || hostilesAlive === 0, label: 'Locate & identify contacts' },
    { done: avgControl >= r.minControlPct, label: `Hold zones (${avgControl}%/${r.minControlPct}%)` },
    { done: r.maxCivLoss === 0 || civTotal < r.maxCivLoss, label: r.maxCivLoss === 0 ? `Civ losses (${civTotal}/∞)` : `Civ limit (${civTotal}/${r.maxCivLoss})` },
    { done: hostilesAlive === 0, label: `Hostiles (${hostilesAlive} left)` }
  ];

  box.innerHTML = items.map(it => `
    <div class="flex items-center justify-between gap-2">
      <div class="flex items-center gap-2 min-w-0">
        <span class="w-3.5 h-3.5 rounded-[2px] border flex items-center justify-center text-[9px] shrink-0 ${it.done ? 'border-[#94B94F] bg-[#94B94F]/20 text-[#A7D15A]' : 'border-slate-600 text-transparent'}">✓</span>
        <span class="truncate ${it.done ? 'text-slate-200' : 'text-slate-500'}">${it.label}</span>
      </div>
      <span class="w-1.5 h-1.5 rounded-full shrink-0 ${it.done ? 'bg-[#94B94F]' : 'bg-slate-700'}"></span>
    </div>
  `).join('');
}

function selectUnit(id) {
  SIM.selectedUnitId = id;
  if (typeof updateMobileMoveButton === 'function') updateMobileMoveButton();
  renderAllUnitsOnMap();
}

// Panels re-render on every 0.45s UI tick. Only touch the DOM when the markup actually changed,
// and never while the user is pressing a button inside the panel (a rebuild would swallow the click).
let panelPointerDown = false;
document.addEventListener('pointerdown', (e) => {
  panelPointerDown = !!(e.target.closest && e.target.closest('#orbat-tree, #unit-inspector'));
}, true);
document.addEventListener('pointerup', () => { setTimeout(() => { panelPointerDown = false; }, 0); }, true);
function setHTMLIfChanged(el, html) {
  if (!el || el._lastHtml === html) return;
  if (panelPointerDown) return;
  el.innerHTML = html;
  el._lastHtml = html;
}

function renderOrbatTree() {
  const box = document.getElementById('orbat-tree');
  const groups = [
    { title: 'FRIENDLY ASSETS', list: UNITS.filter(u => u.side === 'friendly' && u.hp > 0) },
    { title: 'LOCAL MILITIA (DQTV)', list: UNITS.filter(u => u.side === 'militia' && u.hp > 0) },
    { title: 'HOSTILE CONTACTS', list: UNITS.filter(u => u.side === 'hostile' && u.hp > 0 && (!SIM.layers.fow || u.detected)) }
  ];

  setHTMLIfChanged(box, groups.map(g => `
    <div class="mb-2">
      <div class="px-1.5 py-1 text-[9px] mono font-bold text-slate-500 uppercase tracking-widest">${g.title} (${g.list.length})</div>
      <div class="space-y-1">
        ${g.list.length === 0 ? '<div class="px-2 py-1 text-[10px] mono text-slate-600">NO CONTACTS</div>' : g.list.map(u => {
          const isSel = u.id === SIM.selectedUnitId;
          const statusTxt = u.prepRemSec > 0 ? 'PREP' : (u.side === 'hostile' ? 'HOSTILE' : 'ONLINE');
          const statusColor = u.side === 'hostile' ? 'text-red-400' : (u.prepRemSec > 0 ? 'text-[#D4A74A]' : 'text-[#94B94F]');
          return `
            <div onclick="selectUnit('${u.id}'); panMapTo(${u.lat}, ${u.lng})"
              class="px-2 py-1.5 rounded-[3px] cursor-pointer transition-colors ${isSel ? 'bg-[#1A2018] border-l-2 border-[#94B94F]' : 'bg-[#14171C] hover:bg-[#1A1E25] border-l-2 border-transparent'}">
              <div class="flex items-center justify-between mono">
                <span class="text-[11px] font-bold ${isSel ? 'text-white' : 'text-slate-200'}">${u.callsign}</span>
                <span class="text-[9px] font-bold px-1 rounded-[2px] bg-black/40 text-slate-400">${u.code}</span>
              </div>
              <div class="flex items-center justify-between mono text-[9px] mt-0.5">
                <span class="${statusColor} font-semibold">${statusTxt}</span>
                <span class="text-slate-500">HP ${u.hp}% • AMMO ${Math.round(u.ammoPct)}%</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `).join(''));
}

function renderUnitInspector() {
  const box = document.getElementById('unit-inspector');
  const tag = document.getElementById('insp-side-tag');
  const u = UNITS.find(x => x.id === SIM.selectedUnitId && x.hp > 0) || UNITS.find(x => x.hp > 0);
  if (!u) {
    if (tag) {
      tag.textContent = 'STANDBY';
      tag.className = 'mono text-[9px] font-bold px-1.5 py-0.5 bg-slate-700/30 text-slate-400 border border-slate-600/50 rounded-[2px]';
    }
    setHTMLIfChanged(box, `
      <div class="border border-[#23272F] bg-[#12151B] p-3 rounded-[3px] text-center space-y-2.5">
        <div class="mono text-[10px] font-bold text-[#A7D15A] uppercase">BẢN ĐỒ TRỐNG • CHỜ TRIỂN KHAI</div>
        <div class="text-[11px] text-slate-400 leading-relaxed">
          Chưa có đơn vị nào trên bản đồ. Hãy chọn chế độ để bắt đầu:
        </div>
        <div class="space-y-1.5 pt-1">
          <button onclick="openScenarioModal()" class="r-chip active w-full">⚔ KHỞI TẠO KỊCH BẢN (SCEN)</button>
          <button onclick="toggleSandboxMode(true)" class="r-chip w-full" style="border-color:#38BDF8;color:#7DD3FC;">🎮 CHẾ ĐỘ SANDBOX (2 PHE)</button>
          <button onclick="openZombieModal()" class="r-chip bio w-full">☣ CHẾ ĐỘ ĐẠI DỊCH ZOMBIE</button>
        </div>
      </div>
    `);
    return;
  }

  // Trong chế độ SANDBOX: Phe Địch (Đỏ) hiển thị tối giản — chỉ cần di chuyển, set target và xóa!
  if (SIM.sandboxMode && u.side === 'hostile') {
    tag.textContent = 'OPFOR (SANDBOX)';
    tag.className = 'mono text-[9px] font-bold px-1.5 py-0.5 bg-red-500/20 text-red-400 border border-red-500/50 rounded-[2px]';
    const lockedTgt = u.attackTargetId ? UNITS.find(x => x.id === u.attackTargetId && x.hp > 0) : null;
    setHTMLIfChanged(box, `
      <div class="border border-red-500/45 bg-[#1B1114] p-2.5 rounded-[3px] space-y-1">
        <div class="flex items-center justify-between mono">
          <span class="text-xs font-bold text-red-300">${u.callsign}</span>
          <span class="text-[10px] font-bold text-red-400">HP ${u.hp}%</span>
        </div>
        <div class="text-[10.5px] text-slate-300">${u.name}</div>
        <div class="mono text-[9.5px] text-slate-400">${u.code} • ${u.domain.toUpperCase()} • TẦM ${u.weaponRangeKm}KM</div>
      </div>
      ${lockedTgt ? `
        <div class="border border-red-500/60 bg-red-500/15 p-2 rounded-[3px] flex items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="mono text-[9px] font-bold text-red-300">MỤC TIÊU ĐANG KHÓA</div>
            <div class="text-[11px] font-bold text-white truncate">${lockedTgt.callsign}</div>
          </div>
          <button onclick="clearAttackTarget('${u.id}')" class="r-chip danger">HỦY</button>
        </div>
      ` : ''}
      <div class="border border-[#23272F] bg-[#12151B] p-2 rounded-[3px] space-y-1.5">
        <div class="mono text-[9px] font-bold text-slate-400 uppercase">ĐIỀU KHIỂN PHE ĐỎ (SANDBOX)</div>
        <button onclick="toggleTargetMode()" class="r-chip danger w-full">🎯 SET TARGET (NHẤP ĐƠN VỊ XANH)</button>
        <div class="text-[10px] text-slate-400">• Chuột phải lên bản đồ để di chuyển / tiến công.</div>
        <div class="grid grid-cols-2 gap-1.5 pt-1">
          <button onclick="holdUnitPosition('${u.id}')" class="r-chip warn">⏸ HOLD POS</button>
          <button onclick="deleteSandboxUnit('${u.id}')" class="r-chip danger">🗑 XÓA ĐƠN VỊ</button>
        </div>
      </div>
    `);
    return;
  }

  if (u.side === 'hostile') {
    tag.textContent = 'HOSTILE';
    tag.className = 'mono text-[9px] font-bold px-1.5 py-0.5 bg-red-500/15 text-red-400 border border-red-500/40 rounded-[2px]';
  } else if (u.side === 'militia') {
    tag.textContent = 'MILITIA';
    tag.className = 'mono text-[9px] font-bold px-1.5 py-0.5 bg-teal-500/15 text-teal-300 border border-teal-500/40 rounded-[2px]';
  } else if (u.code === 'SUP') {
    tag.textContent = 'LOGISTICS';
    tag.className = 'mono text-[9px] font-bold px-1.5 py-0.5 bg-sky-500/15 text-sky-300 border border-sky-500/40 rounded-[2px]';
  } else {
    tag.textContent = 'FRIENDLY';
    tag.className = 'mono text-[9px] font-bold px-1.5 py-0.5 bg-[#94B94F]/15 text-[#A7D15A] border border-[#94B94F]/40 rounded-[2px]';
  }

  const lockedTgt = u.attackTargetId ? UNITS.find(x => x.id === u.attackTargetId && x.hp > 0) : null;
  const distRemKm = u.target ? haversineKm(u.lat, u.lng, u.target.lat, u.target.lng) : 0;

  setHTMLIfChanged(box, `
    <div class="border border-[#23272F] bg-[#14171D] p-2 rounded-[3px]">
      <div class="flex items-center justify-between mono gap-1">
        <span class="text-xs font-bold text-white truncate">${u.callsign}</span>
        <span class="text-[10px] font-bold shrink-0 ${u.hp > 50 ? 'text-[#A7D15A]' : 'text-red-400'}">HP ${u.hp}%</span>
      </div>
      <div class="font-semibold text-[10.5px] text-slate-300 mt-0.5 truncate">${u.name}</div>
      <div class="text-[9.5px] text-slate-400 mt-0.5 truncate">${u.order}</div>
    </div>
    ${renderUnitCommanderCard(u)}
    ${renderUnitSpecialtyPanel(u)}

    ${u.prepRemSec > 0 ? `
      <div class="border border-[#D4A74A]/50 bg-[#D4A74A]/10 p-2 rounded-[3px] space-y-1">
        <div class="flex justify-between mono text-[9.5px] font-bold text-[#FCD34D]">
          <span>PREP TIME</span>
          <span>${formatDuration(u.prepRemSec)}</span>
        </div>
        <div class="w-full h-1 bg-black/50">
          <div class="h-full bg-[#D4A74A]" style="width:${Math.round(100 - (u.prepRemSec / Math.max(1, u.prepTotalSec)) * 100)}%"></div>
        </div>
      </div>
    ` : ''}

    ${lockedTgt ? `
      <div class="border border-red-500/60 bg-red-500/10 p-2 rounded-[3px] flex items-center justify-between gap-2">
        <div class="min-w-0">
          <div class="mono text-[9px] font-bold text-red-400">LOCKED TARGET</div>
          <div class="mono text-[10.5px] font-bold text-white truncate">${lockedTgt.callsign} (${haversineKm(u.lat, u.lng, lockedTgt.lat, lockedTgt.lng).toFixed(1)} km)</div>
        </div>
        <button onclick="clearAttackTarget('${u.id}')" class="r-chip danger shrink-0">HỦY</button>
      </div>
    ` : ''}

    <div class="border border-[#23272F] bg-[#0F1216] p-2 rounded-[3px] grid grid-cols-2 gap-x-2 gap-y-1 text-[9.5px] mono">
      <span class="text-slate-500">POS</span><span class="text-slate-200 text-right">${u.lat.toFixed(2)}N ${u.lng.toFixed(2)}E</span>
      <span class="text-slate-500">SPD / RNG</span><span class="text-[#A7D15A] text-right">${u.speedKmh}K / ${u.weaponRangeKm}km</span>
      <span class="text-slate-500">RADAR</span><span class="text-slate-200 text-right">${u.emcon === 'PASSIVE' ? Math.round(u.radarKm * 0.45) + 'km (OFF)' : u.radarKm + 'km (ON)'}</span>
      ${u.target ? `<span class="text-slate-500">DIST WP</span><span class="text-[#D4A74A] text-right">${distRemKm.toFixed(1)} km</span>` : ''}
    </div>

    ${u.side !== 'hostile' ? `
      <div class="border border-[#23272F] bg-[#0F1216] p-2 rounded-[3px] space-y-1.5">
        <div class="grid grid-cols-3 gap-1">
          <button onclick="setUnitROE('${u.id}','FREE')" class="r-chip ${u.roe === 'FREE' ? 'active' : ''}">FREE</button>
          <button onclick="setUnitROE('${u.id}','TIGHT')" class="r-chip ${u.roe === 'TIGHT' ? 'active' : ''}">TIGHT</button>
          <button onclick="setUnitROE('${u.id}','HOLD')" class="r-chip ${u.roe === 'HOLD' ? 'active' : ''}">HOLD</button>
        </div>
        <div class="grid grid-cols-2 gap-1">
          <button onclick="setUnitEMCON('${u.id}','ACTIVE')" class="r-chip ${u.emcon === 'ACTIVE' ? 'active' : ''}">RADAR ON</button>
          <button onclick="setUnitEMCON('${u.id}','PASSIVE')" class="r-chip ${u.emcon === 'PASSIVE' ? 'active' : ''}">SILENT</button>
        </div>
        <div class="grid grid-cols-3 gap-1">
          <button onclick="toggleTargetMode()" class="r-chip warn">LOCK TGT</button>
          <button onclick="holdUnitPosition('${u.id}')" class="r-chip danger">HOLD POS</button>
          <button onclick="resupplyUnitNow('${u.id}')" class="r-chip">TIẾP VẬN</button>
        </div>
      </div>
    ` : `
      <button onclick="assignAttackTarget(SIM.selectedUnitId === '${u.id}' ? 'u-sam1' : SIM.selectedUnitId, '${u.id}')" class="r-chip danger w-full">
        KHÓA & KHAI HỎA MỤC TIÊU
      </button>
    `}

    <div class="border border-[#23272F] bg-[#0F1216] p-2 rounded-[3px] space-y-1.5 text-[10px]">
      ${renderBarRow('AMMO', u.ammoPct, 'bg-[#EF4444]')}
      ${renderBarRow('FUEL', u.fuelPct, 'bg-[#D4A74A]')}
      ${renderBarRow('SUPPLY', u.foodPct, 'bg-[#94B94F]')}
      <div class="pt-1.5 border-t border-[#23272F]">
        <div class="mono text-[9px] text-slate-500 uppercase font-bold mb-1">TRANG BỊ</div>
        <ul class="list-disc pl-3.5 space-y-0.5 text-slate-300 text-[10px]">
          ${u.equipment.map(eq => `<li>${eq}</li>`).join('')}
        </ul>
      </div>
    </div>
  `);
}

function renderBarRow(label, pct, colorCls) {
  return `
    <div>
      <div class="flex justify-between text-[9.5px] mono text-slate-400"><span>${label}</span><span class="text-slate-200">${Math.round(pct)}%</span></div>
      <div class="w-full h-1 bg-[#1D222B] mt-0.5"><div class="h-full ${colorCls}" style="width:${Math.round(pct)}%"></div></div>
    </div>
  `;
}

function setUnitROE(id, roe) {
  const u = UNITS.find(x => x.id === id);
  if (u) { u.roe = roe; renderUnitInspector(); showToast(`${u.callsign}: Đã chuyển ROE sang ${roe}`); }
}
function setUnitEMCON(id, emcon) {
  const u = UNITS.find(x => x.id === id);
  if (u) { u.emcon = emcon; renderAllUnitsOnMap(); showToast(`${u.callsign}: Đã chuyển Radar sang ${emcon}`); }
}
function resupplyUnitNow(id) {
  const u = UNITS.find(x => x.id === id && x.hp > 0);
  if (!u) return;
  const depot = STRATEGIC_BASES.find(b => b.code === 'DEPOT-HK');
  if (depot && depot.hp <= 0) {
    showToast('Tổng kho Hòa Khánh (DEPOT-HK) đang bị TÊ LIỆT! Hãy nhấp vào kho để điều Công binh sửa chữa trước.');
    return;
  }
  const fuelItem = WAREHOUSE.find(w => w.code === 'LOG-FUEL');
  if (!fuelItem || fuelItem.stock < 2) {
    showToast('Tổng kho không đủ bồn nhiên liệu dự trữ (Cần 2 bồn)!');
    return;
  }

  const logUnit = UNITS.find(x => x.code === 'SUP' && x.side === 'friendly' && x.hp > 0);
  if (!logUnit) {
    showToast('Không có đoàn xe hậu cần LOG khả dụng!');
    return;
  }

  fuelItem.stock -= 2;
  if (u.domain === 'land') {
    logUnit.supplyMission = { targetUnitId: u.id, stage: 'TO_UNIT' };
    assignLandRoute(logUnit, u.lat, u.lng);
    logUnit.orderDelaySec = 0;
    logUnit.prepRemSec = 0;
    logUnit.status = `Đang cơ động tiếp vận cho ${u.callsign}`;
    logUnit.order = `Chở đạn dược & 20.000L nhiên liệu tới ${u.callsign}`;
    addC2Log(`[TIẾP VẬN] Xuất kho 2 bồn nhiên liệu — Điều động ${logUnit.callsign} cơ động ra tuyến trước tiếp vận cho ${u.callsign}.`);
    showToast(`Đã điều ${logUnit.callsign} chạy ra bản đồ tiếp vận cho ${u.callsign}!`);
  } else {
    const base = findNearestBase(u.lat, u.lng, u.domain);
    logUnit.supplyMission = { targetUnitId: u.id, stage: 'TO_UNIT' };
    const dstBase = base ? { lat: base.lat, lng: base.lng } : { lat: u.homeLat, lng: u.homeLng };
    assignLandRoute(logUnit, dstBase.lat, dstBase.lng);
    logUnit.orderDelaySec = 0;
    logUnit.prepRemSec = 0;
    logUnit.status = `Chuyển tải hậu cần ra ${base ? base.code : 'căn cứ'}`;
    logUnit.order = `Vận chuyển đạn/dầu tới ${base ? base.name : 'căn cứ'} để tiếp liệu cho ${u.callsign}`;
    addC2Log(`[TIẾP VẬN] Điều động ${logUnit.callsign} chở cơ số ra ${base ? base.name : 'căn cứ'} để chuyển tải cho ${u.callsign}.`);
    showToast(`${logUnit.callsign} đang vận chuyển hàng ra ${base ? base.code : 'căn cứ'} cho ${u.callsign}!`);
  }
  renderAllUnitsOnMap();
}

// ==================== PHÂN HỆ [LOG] KHO HẬU CẦN ====================
function renderLogisticsTable() {
  const cat = document.getElementById('log-cat-filter').value;
  const tbody = document.getElementById('logistics-tbody');
  document.getElementById('log-budget-val').textContent = SIM.budgetB.toLocaleString('vi-VN');
  document.getElementById('strip-budget').textContent = SIM.budgetB.toLocaleString('vi-VN') + ' TỶ';

  const list = cat === 'ALL' ? WAREHOUSE : WAREHOUSE.filter(w => w.cat === cat);
  tbody.innerHTML = list.map(w => {
    const incoming = SIM.shipments.filter(s => s.code === w.code).reduce((a, b) => a + b.qty, 0);
    return `
      <tr class="hover:bg-[#171B22]">
        <td class="p-2 border-r border-[#1E232C] mono font-bold text-[#A7D15A]">${w.code}</td>
        <td class="p-2 border-r border-[#1E232C] font-semibold text-slate-200">${w.name}</td>
        <td class="p-2 border-r border-[#1E232C] text-slate-400">${w.cat}</td>
        <td class="p-2 border-r border-[#1E232C] text-right mono font-bold ${w.stock < 10 ? 'text-red-400' : 'text-slate-100'}">${w.stock.toLocaleString('vi-VN')}</td>
        <td class="p-2 border-r border-[#1E232C] text-right mono text-teal-400">${incoming > 0 ? '+' + incoming : '0'}</td>
        <td class="p-2 border-r border-[#1E232C] text-right mono text-slate-300">${w.unitCost}</td>
        <td class="p-2 text-center">
          <button onclick="orderMoreStock('${w.code}')" class="r-chip text-[9.5px]">+ ĐẶT NHẬP</button>
        </td>
      </tr>
    `;
  }).join('');
  renderShipmentList();
}

function orderMoreStock(code) {
  const w = WAREHOUSE.find(x => x.code === code);
  if (!w) return;
  const qty = w.cat === 'Không quân' ? 2 : (w.cat === 'Thiết giáp' ? 4 : 10);
  const totalCost = +(qty * w.unitCost).toFixed(1);
  if (SIM.budgetB < totalCost) {
    showToast(`Không đủ Ngân sách Quốc phòng (Cần ${totalCost} tỷ VNĐ).`);
    return;
  }
  SIM.budgetB = +(SIM.budgetB - totalCost).toFixed(1);
  SIM.shipments.push({
    id: 'SHP-' + (SIM.shipments.length + 1).toString().padStart(2, '0'),
    code: w.code,
    name: w.name,
    qty: qty,
    etaSec: 7200
  });
  renderLogisticsTable();
  addC2Log(`[ĐẶT NHẬP KHO] Phê duyệt nhập ${qty} ${w.name} (-${totalCost} tỷ VNĐ, ETA 02:00:00).`);
  showToast(`Đã đặt nhập ${qty} ${w.name}`);
}

function renderShipmentList() {
  const box = document.getElementById('shipment-list');
  if (SIM.shipments.length === 0) {
    box.innerHTML = '<div class="text-[11px] mono text-slate-500">NO ACTIVE SHIPMENTS</div>';
    return;
  }
  box.innerHTML = SIM.shipments.map(s => `
    <div class="border border-[#23272F] bg-[#14171D] p-2.5 rounded-[3px] space-y-1">
      <div class="flex justify-between mono text-[10px] font-bold">
        <span class="text-[#A7D15A]">${s.id} • +${s.qty}</span>
        <span class="text-[#D4A74A]">ETA ${formatDuration(s.etaSec)}</span>
      </div>
      <div class="text-[11px] text-slate-200">${s.name}</div>
    </div>
  `).join('');
}

// ==================== PHÂN HỆ [PER] QUẢN LÝ NHÂN SỰ EXCEL 2 SHEET (SQLITE BACKEND) ====================
async function changeDivisionScale(val) {
  const n = parseInt(val, 10);
  showToast(`Đang khởi tạo ${n.toLocaleString('vi-VN')} hồ sơ chiến sĩ trong SQLite...`);
  await generateSoldiers(n);
  showToast(`Đã lưu ${n.toLocaleString('vi-VN')} hồ sơ quân nhân vào CSDL SQLite!`);
}

async function populateUnitFilterDropdown() {
  const sel = document.getElementById('per-unit-filter');
  if (!sel) return;
  const cur = sel.value;
  try {
    const data = await fetch('/api/soldiers/units').then(r => r.json());
    const names = data.units || [];
    sel.innerHTML = `<option value="ALL">Tất cả Đơn vị trực thuộc (${names.length})</option>` +
      names.map(n => `<option value="${n}">${n}</option>`).join('');
    if (names.includes(cur)) sel.value = cur;
  } catch (e) {}
}

function toggleFavFilter() {
  FAV_ONLY = !FAV_ONLY;
  document.getElementById('btn-per-fav').classList.toggle('active', FAV_ONLY);
  applyPersonnelFilters();
}

function getPersonnelQueryParams(offset = 0, limit = 60) {
  const unit = document.getElementById('per-unit-filter')?.value || 'ALL';
  const role = document.getElementById('per-role-filter')?.value || 'ALL';
  const status = document.getElementById('per-status-filter')?.value || 'ALL';
  const q = (document.getElementById('per-search-input')?.value || '').trim();
  const params = new URLSearchParams({
    offset: String(offset),
    limit: String(limit),
    unit, role, status,
    fav: FAV_ONLY ? '1' : '0',
    q
  });
  return params.toString();
}

async function applyPersonnelFilters() {
  SOLDIER_PAGE_CACHE = {};
  const container = document.getElementById('sheet-roster');
  if (container) container.scrollTop = 0;
  await fetchAndRenderSoldierWindow(0);
}

let virtualScrollTimer = null;
function renderVirtualRows() {
  clearTimeout(virtualScrollTimer);
  virtualScrollTimer = setTimeout(() => {
    const container = document.getElementById('sheet-roster');
    if (!container) return;
    const startIdx = Math.max(0, Math.floor(container.scrollTop / 28) - 4);
    fetchAndRenderSoldierWindow(startIdx);
  }, 25);
}

async function fetchAndRenderSoldierWindow(startIdx) {
  const container = document.getElementById('sheet-roster');
  const rowsBox = document.getElementById('virtual-rows');
  if (!container || !rowsBox) return;

  const rowH = 28;
  const limit = Math.max(40, Math.ceil((container.clientHeight || 520) / rowH) + 14);
  const qs = getPersonnelQueryParams(startIdx, limit);

  try {
    const data = await fetch('/api/soldiers?' + qs).then(r => r.json());
    SQLITE_TOTAL_SOLDIERS = data.total || 0;
    SQLITE_FILTERED_SOLDIERS = data.filtered || 0;

    document.getElementById('per-filtered-cnt').textContent = SQLITE_FILTERED_SOLDIERS.toLocaleString('vi-VN');
    document.getElementById('per-total-cnt').textContent = SQLITE_TOTAL_SOLDIERS.toLocaleString('vi-VN');
    document.getElementById('virtual-spacer').style.height = (SQLITE_FILTERED_SOLDIERS * rowH) + 'px';

    const items = data.items || [];
    items.forEach(s => { SOLDIER_PAGE_CACHE[s.stt] = s; });

    if (!SELECTED_SOLDIER_OBJ && items.length > 0) {
      SELECTED_SOLDIER_ID = items[0].stt;
      SELECTED_SOLDIER_OBJ = items[0];
      renderSoldierDetail();
    }

    rowsBox.style.transform = `translateY(${startIdx * rowH}px)`;
    rowsBox.innerHTML = items.map(s => {
      const rowCls = s.status === 'Hy sinh' ? 'row-kia' : (s.status !== 'Sẵn sàng' ? 'row-wia' : '');
      const selCls = s.stt === SELECTED_SOLDIER_ID ? 'selected' : '';
      const stColor = s.status === 'Sẵn sàng' ? 'text-[#A7D15A]'
        : (s.status === 'Hy sinh' ? 'text-slate-500 font-bold'
        : (s.status === 'Tan rã' ? 'text-[#FCD34D] font-bold'
        : (s.status === 'Tù binh (POW)' ? 'text-orange-400 font-bold' : 'text-red-400 font-bold')));
      const vetTag = s.veteranXp > 0 ? ` <span class="mono text-[9px] text-amber-300">[XP ${s.veteranXp}]</span>` : '';
      return `
        <div class="excel-row ${rowCls} ${selCls}" onclick="selectSoldier(${s.stt})">
          <div class="text-center font-bold ${s.fav ? 'text-[#D4A74A]' : 'text-slate-600'}" onclick="event.stopPropagation(); toggleSoldierFav(${s.stt})">★</div>
          <div class="mono text-slate-500">${s.stt}</div>
          <div>${s.unitName}</div>
          <div class="text-slate-300">${s.role}</div>
          <div class="font-semibold text-slate-100">${s.fullName}${vetTag}</div>
          <div>${s.gender}</div>
          <div class="mono">${s.birthYear}</div>
          <div>${s.hometown}</div>
          <div class="mono text-[10px] text-slate-400">${s.vehicle}</div>
          <div class="${stColor}">${s.status}</div>
          <div class="text-slate-400">${s.emotion}</div>
        </div>
      `;
    }).join('');
  } catch (e) {
    console.error('SQLite soldiers query error:', e);
  }
}

async function selectSoldier(stt) {
  SELECTED_SOLDIER_ID = stt;
  if (SOLDIER_PAGE_CACHE[stt]) {
    SELECTED_SOLDIER_OBJ = SOLDIER_PAGE_CACHE[stt];
  } else {
    try {
      SELECTED_SOLDIER_OBJ = await fetch(`/api/soldiers/${stt}`).then(r => r.json());
    } catch (e) {}
  }
  renderSoldierDetail();
  renderVirtualRows();
}

async function toggleSoldierFav(stt) {
  try {
    const updated = await fetch(`/api/soldiers/${stt}/fav`, { method: 'POST' }).then(r => r.json());
    if (updated && updated.stt) {
      SOLDIER_PAGE_CACHE[stt] = updated;
      if (SELECTED_SOLDIER_ID === stt) SELECTED_SOLDIER_OBJ = updated;
      renderSoldierDetail();
      renderVirtualRows();
    }
  } catch (e) {}
}

function renderSoldierDetail() {
  const box = document.getElementById('soldier-detail-panel');
  const s = SELECTED_SOLDIER_OBJ;
  if (!s) {
    box.innerHTML = '<div class="text-slate-500 mono text-xs">NO RECORD FOUND</div>';
    return;
  }
  box.innerHTML = `
    <div class="border border-[#23272F] bg-[#14171D] p-2.5 rounded-[3px]">
      <div class="flex justify-between items-center">
        <span class="mono text-[10px] text-slate-500">SQLITE ID #${s.stt.toString().padStart(5, '0')}</span>
        <button onclick="toggleSoldierFav(${s.stt})" class="r-chip text-[9.5px] ${s.fav ? 'warn' : ''}">${s.fav ? '★ TRACKED' : '☆ TRACK'}</button>
      </div>
      <div class="text-sm font-bold text-white mt-1">${s.fullName}</div>
      <div class="text-[11px] font-semibold text-[#A7D15A]">${s.rank}</div>
      <div class="text-[10.5px] text-slate-400">${s.unitName}</div>
    </div>
    <div class="border border-[#23272F] bg-[#0F1216] p-2.5 rounded-[3px] space-y-1 text-[11px] text-slate-300">
      <div class="mono font-bold uppercase text-[9.5px] text-slate-500 border-b border-[#23272F] pb-1">Lý lịch Nhân thân & Gia đình</div>
      <div><span class="text-slate-500">Năm sinh / Giới:</span> ${s.birthYear} (${s.gender})</div>
      <div><span class="text-slate-500">Quê quán:</span> ${s.hometown}</div>
      <div><span class="text-slate-500">Thường trú:</span> ${s.residence}</div>
      <div><span class="text-slate-500">Gia đình:</span> ${s.familyStatus}</div>
      <div><span class="text-slate-500">Khí tài:</span> <span class="mono text-[#A7D15A]">${s.vehicle}</span></div>
      <div><span class="text-slate-500">Nhập ngũ:</span> ${s.joinReason}</div>
    </div>
    <div class="border border-[#23272F] bg-[#0F1216] p-2.5 rounded-[3px] space-y-1 text-[11px]">
      <div class="mono font-bold uppercase text-[9.5px] text-slate-500 border-b border-[#23272F] pb-1">Tâm lý & Nhật ký Gần nhất</div>
      <div class="text-slate-300"><span class="text-slate-500">Tâm lý:</span> ${s.emotion} (Sĩ khí ${s.morale}%)</div>
      <div class="p-2 bg-[#161A15] border-l-2 border-[#94B94F] italic text-slate-300">"${s.diary}"</div>
    </div>
    ${s.medReport ? `
      <div class="border border-red-500/70 bg-red-950/35 p-2.5 rounded-[3px] space-y-1 text-[11px] text-red-100">
        <div class="mono font-bold uppercase text-[10px] text-red-400 border-b border-red-500/40 pb-1">
          PHIẾU BÁO CÁO QUÂN Y (${s.status.toUpperCase()})
        </div>
        <div><strong class="text-red-300">Thời gian & Tọa độ:</strong> <span class="mono">${s.medReport.time} | ${s.medReport.coords}</span></div>
        <div><strong class="text-red-300">Tác nhân:</strong> ${s.medReport.agent}</div>
        <div><strong class="text-red-300">Chẩn đoán:</strong> ${s.medReport.diagnosis}</div>
        <div><strong class="text-red-300">Xử trí / Kết luận:</strong> <strong>${s.medReport.conclusion}</strong></div>
      </div>
    ` : ''}
  `;
}

async function renderSummarySheet() {
  const tbody = document.getElementById('summary-tbody');
  if (!tbody) return;
  try {
    const data = await fetch('/api/soldiers/summary').then(r => r.json());
    const rows = data.summary || [];
    tbody.innerHTML = rows.map((g, idx) => `
      <tr class="hover:bg-[#171B22]">
        <td class="p-2 border-r border-[#1E232C] text-slate-500">${idx + 1}</td>
        <td class="p-2 border-r border-[#1E232C] font-sans font-semibold text-slate-200">${g.unit_name}</td>
        <td class="p-2 border-r border-[#1E232C] text-right font-bold text-white">${g.total.toLocaleString('vi-VN')}</td>
        <td class="p-2 border-r border-[#1E232C] text-right">${g.male.toLocaleString('vi-VN')}</td>
        <td class="p-2 border-r border-[#1E232C] text-right">${g.female.toLocaleString('vi-VN')}</td>
        <td class="p-2 border-r border-[#1E232C] text-right">${g.married.toLocaleString('vi-VN')}</td>
        <td class="p-2 border-r border-[#1E232C] text-right">${g.single.toLocaleString('vi-VN')}</td>
        <td class="p-2 border-r border-[#1E232C] text-right font-bold ${g.cas > 0 ? 'text-red-400' : 'text-slate-600'}">${g.cas}</td>
        <td class="p-2 text-right font-bold text-[#A7D15A]">${Math.round(g.avg_morale || 88)}%</td>
      </tr>
    `).join('');
  } catch (e) {}
}

function switchExcelSheet(sheet) {
  CURRENT_SHEET = sheet;
  const isRoster = sheet === 'roster';
  document.getElementById('sheet-roster').classList.toggle('hidden', !isRoster);
  document.getElementById('sheet-summary').classList.toggle('hidden', isRoster);

  const tabR = document.getElementById('tab-sheet-roster');
  const tabS = document.getElementById('tab-sheet-summary');
  tabR.className = isRoster
    ? 'px-3 h-6 bg-[#171B22] border-t-2 border-[#94B94F] text-[#A7D15A] mono font-bold text-[10.5px]'
    : 'px-3 h-6 bg-[#0F1216] text-slate-400 mono font-semibold text-[10.5px] hover:text-white';
  tabS.className = !isRoster
    ? 'px-3 h-6 bg-[#171B22] border-t-2 border-[#94B94F] text-[#A7D15A] mono font-bold text-[10.5px]'
    : 'px-3 h-6 bg-[#0F1216] text-slate-400 mono font-semibold text-[10.5px] hover:text-white';

  if (!isRoster) renderSummarySheet();
}

function jumpToCasualtiesSheet() {
  switchView('personnel');
  switchExcelSheet('roster');
  document.getElementById('per-status-filter').value = 'CASUALTY';
  applyPersonnelFilters();
}

function flashLossCell(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('loss-flash');
  void el.offsetWidth;
  el.classList.add('loss-flash');
}

function updateLossStripUI() {
  const L = SIM.losses;
  document.getElementById('ls-civ-total').textContent = (L.civDead + L.civInjured).toLocaleString('vi-VN');
  document.getElementById('ls-civ-sub').textContent = `(${L.civDead}/${L.civInjured})`;

  document.getElementById('ls-mil-total').textContent = (L.milKia + L.milHeavy + L.milLight).toLocaleString('vi-VN');
  document.getElementById('ls-mil-sub').textContent = `(${L.milKia}/${L.milHeavy}/${L.milLight})`;

  document.getElementById('ls-veh-total').textContent = (L.vehLand + L.vehAir + L.vehSea).toLocaleString('vi-VN');
  document.getElementById('ls-veh-sub').textContent = `(${L.vehLand}/${L.vehAir}/${L.vehSea})`;

  document.getElementById('ls-enemy-total').textContent = (L.enemyKia + L.enemyWia).toLocaleString('vi-VN');
  document.getElementById('ls-enemy-sub').textContent = `(${L.enemyKia}/${L.enemyWia}/${L.enemyVeh})`;

  const unclaimed = SIM.lootItems.filter(i => !i.claimed).length;
  document.getElementById('ls-loot-total').textContent = SIM.lootItems.length.toLocaleString('vi-VN');
  document.getElementById('ls-loot-sub').textContent = `(${unclaimed}/${SIM.lootItems.length})`;

  const budgetEl = document.getElementById('strip-budget');
  if (budgetEl) budgetEl.textContent = SIM.budgetB.toLocaleString('vi-VN') + ' TỶ';
}

function simulateSkirmish() {
  const friend = UNITS.find(u => u.id === SIM.selectedUnitId && u.side !== 'hostile' && u.hp > 0)
    || UNITS.find(u => u.side === 'friendly' && u.hp > 0);
  const hostile = UNITS.find(u => u.side === 'hostile' && u.hp > 0);
  if (!friend || !hostile) {
    showToast('Không còn cụm lực lượng đối phương để giao tranh — hãy tạo Chiến dịch [SCEN] mới!');
    return;
  }

  hostile.detected = true;
  const wx = getCurrentWeather();
  const dmgToHostile = 34 + Math.floor(Math.random() * 28);
  const dmgToFriend = 8 + Math.floor(Math.random() * 14);
  friend.ammoPct = Math.max(0, +(friend.ammoPct - 6).toFixed(1));

  launchProjectile(friend, hostile, {
    label: getWeaponLabelForUnit(friend, hostile),
    willHit: true,
    dmg: dmgToHostile,
    weatherName: wx.name
  });
  launchProjectile(hostile, friend, {
    label: getWeaponLabelForUnit(hostile, friend),
    willHit: true,
    dmg: dmgToFriend,
    weatherName: wx.name
  });

  const az = ALIFE_ZONES[Math.floor(Math.random() * Math.min(4, ALIFE_ZONES.length))];
  if (az) {
    const cDead = Math.floor(Math.random() * 3);
    const cInj = 1 + Math.floor(Math.random() * 5);
    SIM.losses.civDead += cDead;
    SIM.losses.civInjured += cInj;
    SIM.losses.civLogs.unshift({
      time: formatSimTime(SIM.timeMs),
      zone: az.name,
      detail: `Ảnh hưởng mảnh đạn & sóng xung kích giao tranh (+${cDead} thiệt mạng, +${cInj} bị thương)`
    });
    flashLossCell('loss-cell-civ');
  }

  updateLossStripUI();
  renderAllUnitsOnMap();
}

// ==================== HỘP THOẠI SCEN, FORGEN, HQ REQ, LOOT, LOSSES ====================
function openScenarioModal() {
  document.getElementById('modal-scenario').classList.add('open');
}

function openForgenModal() {
  const sel = document.getElementById('fg-alife');
  if (sel) {
    sel.innerHTML = ALIFE_ZONES.map(az =>
      `<option value="${az.id}">${az.name} (${az.pop.toLocaleString('vi-VN')} dân)</option>`
    ).join('');
  }
  updateForgenPreview();
  document.getElementById('modal-forgen').classList.add('open');
}

const FORGEN_TEMPLATES = {
  INF_BN: {
    label: 'Tiểu đoàn Bộ binh Cơ giới', domain: 'land', code: 'INF', spd: 42, radar: 16, rng: 9,
    manpower: 120, role: 'Bộ binh', vehiclePrefix: 'Xe thiết giáp chở quân #CG-',
    req: [{ code: 'INF-STV', qty: 120 }, { code: 'INF-ATGM', qty: 6 }, { code: 'LOG-FUEL', qty: 4 }, { code: 'LOG-MED', qty: 6 }],
    eq: ['540 súng trường STV-380', '16 xe thiết giáp chở quân', 'Tổ chống tăng']
  },
  ARM_CO: {
    label: 'Đại đội Tăng T-90S', domain: 'land', code: 'ARM', spd: 50, radar: 20, rng: 12,
    manpower: 45, role: 'Kíp xe tăng/TG', vehiclePrefix: 'Xe tăng T-90S #TG-',
    req: [{ code: 'ARM-T90', qty: 10 }, { code: 'LOG-FUEL', qty: 6 }, { code: 'LOG-MED', qty: 4 }],
    eq: ['10 Xe tăng chủ lực T-90S', 'Hệ thống phòng vệ Shtora-1']
  },
  ART_BN: {
    label: 'Tiểu đoàn Pháo 152mm', domain: 'land', code: 'ART', spd: 32, radar: 25, rng: 28,
    manpower: 90, role: 'Pháo - Phòng không', vehiclePrefix: 'Khẩu đội Pháo 152mm #PB-',
    req: [{ code: 'ART-152', qty: 12 }, { code: 'LOG-FUEL', qty: 5 }, { code: 'LOG-MED', qty: 4 }],
    eq: ['12 Lựu pháo 152mm D-20', 'Đài trinh sát pháo binh']
  },
  AIR_SQ: {
    label: 'Biên đội Tiêm kích Su-30MK2', domain: 'air', code: 'AIR', spd: 920, radar: 150, rng: 110,
    manpower: 24, role: 'Phi công', vehiclePrefix: 'Tiêm kích Su-30MK2 #KQ-',
    req: [{ code: 'AIR-SU30', qty: 2 }, { code: 'AIR-R77', qty: 8 }, { code: 'AIR-KH31', qty: 4 }],
    eq: ['2 Tiêm kích Su-30MK2', '8 Tên lửa R-77', '4 Tên lửa Kh-31A']
  },
  SAM_BT: {
    label: 'Khẩu đội Phòng không S-300', domain: 'land', code: 'SAM', spd: 25, radar: 160, rng: 150,
    manpower: 60, role: 'Pháo - Phòng không', vehiclePrefix: 'Xe phóng S-300 #PK-',
    req: [{ code: 'SAM-48N6', qty: 8 }, { code: 'LOG-FUEL', qty: 4 }],
    eq: ['2 Xe phóng tự hành 5P85SE', '8 Đạn tên lửa 48N6E2']
  }
};

function updateForgenPreview() {
  const tplKey = document.getElementById('fg-template').value;
  const sp = FORGEN_TEMPLATES[tplKey];
  const rows = sp.req.map(r => {
    const wh = WAREHOUSE.find(w => w.code === r.code);
    const stock = wh ? wh.stock : 0;
    const ok = stock >= r.qty;
    return `<div class="flex justify-between mono text-[10.5px]">
      <span>${wh ? wh.name : r.code}</span>
      <span class="${ok ? 'text-[#A7D15A]' : 'text-red-400 font-bold'}">Cần ${r.qty} / Kho ${stock}</span>
    </div>`;
  }).join('');
  document.getElementById('fg-req-box').innerHTML = `
    <div class="font-bold text-slate-200 mb-1">Định mức khấu trừ Kho [LOG] & Bổ sung [PER] (+${sp.manpower} chiến sĩ):</div>
    <div class="space-y-0.5">${rows}</div>
  `;
}

function executeCreateUnit() {
  const tplKey = document.getElementById('fg-template').value;
  const sp = FORGEN_TEMPLATES[tplKey];
  const allowUnder = document.getElementById('fg-allow-understrength').checked;
  const callsign = (document.getElementById('fg-callsign').value.trim() || 'DON-VI-MOI').toUpperCase();
  const [latStr, lngStr] = document.getElementById('fg-base').value.split(',');
  const lat = parseFloat(latStr) + (Math.random() - 0.5) * 0.04;
  const lng = parseFloat(lngStr) + (Math.random() - 0.5) * 0.04;

  const missing = sp.req.filter(r => {
    const wh = WAREHOUSE.find(w => w.code === r.code);
    return !wh || wh.stock < r.qty;
  });
  if (missing.length > 0 && !allowUnder) {
    showToast('Tổng kho không đủ khí tài! Hãy đặt nhập thêm hoặc bật tùy chọn thiếu biên chế.');
    return;
  }

  let fillRatio = 1;
  sp.req.forEach(r => {
    const wh = WAREHOUSE.find(w => w.code === r.code);
    if (wh) {
      const take = Math.min(wh.stock, r.qty);
      wh.stock -= take;
      fillRatio = Math.min(fillRatio, take / r.qty);
    }
  });
  const initHp = Math.max(45, Math.round(fillRatio * 100));

  const alifeId = document.getElementById('fg-alife').value;
  const az = ALIFE_ZONES.find(a => a.id === alifeId);
  if (az) az.pop = Math.max(1000, az.pop - sp.manpower);

  const newUnitId = 'u-fg-' + Date.now();
  const fullUnitName = `${sp.label} (${callsign})`;
  // Quân số mới được đồng bộ vào CSDL SQLite
        UNITS.push({
    id: newUnitId,
    name: fullUnitName, callsign: callsign, side: 'friendly', domain: sp.domain, code: sp.code,
    lat, lng, homeLat: lat, homeLng: lng,
    speedKmh: sp.spd, altText: sp.domain === 'air' ? '[7500M]' : '',
    radarKm: sp.radar, weaponRangeKm: sp.rng,
    roe: 'FREE', emcon: 'ACTIVE', hp: initHp, fireCooldownSec: 0,
    status: 'Đang huấn luyện ghép đội hình', order: 'Chờ lệnh triển khai từ Sở chỉ huy',
    target: null, attackTargetId: null, orderDelaySec: 0, prepTotalSec: 900, prepRemSec: 900,
    prepStage: 'Tiếp nhận khí tài từ Tổng kho & biên chế kíp chiến đấu',
    ammoPct: 100, fuelPct: 100, foodPct: 100, medPct: 100, burnRate: 'Trung bình (1.8%/h)',
    equipment: sp.eq
  });

  closeModal('modal-forgen');
  populateUnitFilterDropdown();
  applyPersonnelFilters();
  renderSummarySheet();
  if (SIM.activeView === 'logistics') renderLogisticsTable();
  renderAllUnitsOnMap();
  SFX.alert();
  addC2Log(`[FORGEN] Đã xuất kho thành lập ${fullUnitName} (${initHp}% biên chế, +${sp.manpower} chiến sĩ vào sổ [PER]).`);
  showToast(`Đã lập mới ${callsign} (-kho [LOG], +${sp.manpower} nhân sự [PER])`);
}

function generateRandomScenario() {
  const nationKey = document.getElementById('scen-nation').value;
  const theaterChoice = document.getElementById('scen-theater').value;
  const intensity = document.getElementById('scen-intensity').value;
  const wxChoice = document.getElementById('scen-weather').value;

  // Đọc cấu hình điều kiện Thắng / Thua người chơi đã chọn
  SIM.rules = {
    minControlPct: parseInt(document.getElementById('scen-rule-ctrl').value, 10) || 60,
    maxCivLoss: parseInt(document.getElementById('scen-rule-civ').value, 10),
    winByElimination: document.getElementById('scen-rule-elim').checked,
    loseOnCoreWipe: document.getElementById('scen-rule-wipe').checked
  };

  const doc = NATION_DOCTRINES[nationKey];
  const theaters = ['north', 'central', 'south', 'sea'];
  const th = theaterChoice === 'RANDOM' ? theaters[Math.floor(Math.random() * theaters.length)] : theaterChoice;

  const theaterPresets = {
    north:   { title: 'PHÒNG THỦ BIÊN GIỚI & VỊNH BẮC BỘ', center: [21.35, 106.85], zoom: 8, enemySpawn: [21.75, 107.35] },
    central: { title: 'BẢO VỆ MIỀN TRUNG & QUẦN ĐẢO HOÀNG SA', center: [16.08, 108.45], zoom: 8, enemySpawn: [16.35, 109.15] },
    south:   { title: 'PHÒNG THỦ ĐÔNG NAM BỘ & VÙNG BIỂN VŨNG TÀU', center: [10.85, 106.65], zoom: 8, enemySpawn: [11.15, 106.05] },
    sea:     { title: 'KIỂM SOÁT BIỂN ĐÔNG & QUẦN ĐẢO TRƯỜNG SA', center: [11.65, 109.45], zoom: 7, enemySpawn: [11.45, 110.25] }
  };
  const tp = theaterPresets[th];
  const enemyCount = intensity === 'LOW' ? 3 : (intensity === 'MED' ? 5 : 7);
  SIM.durationDays = intensity === 'LOW' ? 3 : (intensity === 'MED' ? 7 : 14);
  SIM.startMs = SIM.timeMs;
  SIM.campaignEnded = false;
  SIM.campaignResult = null;
  SIM.defeatReason = '';
  SIM.enemyNation = doc.name;
  SIM.scenarioName = `${tp.title} (${doc.codePrefix})`;
  document.getElementById('strip-scen-name').textContent = SIM.scenarioName;

  // 1. Reset sạch toàn bộ Báo cáo tổn thất về 0 & hồi phục hồ sơ quân nhân
  SIM.losses = {
    civDead: 0, civInjured: 0, civLogs: [],
    milKia: 0, milHeavy: 0, milLight: 0,
    vehLand: 0, vehAir: 0, vehSea: 0, vehLogs: [],
    enemyKia: 0, enemyWia: 0, enemyVeh: 0, enemyLogs: []
  };
  SIM.lootItems = [];
  regenerateCampaignCast('SCENARIO');
  ALIFE_ZONES.forEach(az => { az.mobilized = false; });

  // 2. Dựng lại Vùng kiểm soát đúng tại chiến trường & thoát chế độ Sandbox nếu đang bật
  if (SIM.sandboxMode && typeof toggleSandboxMode === 'function') toggleSandboxMode(false);
  SIM.layers.alife = true;
  CONTROL_ZONES = JSON.parse(JSON.stringify(THEATER_ZONES_PRESET[th]));
  // 3. Dọn địch/DQTV cũ, dọn tên lửa đang bay & tái bố trí chủ lực Quân Ta đúng chiến trường
  clearAllProjectiles();
  UNITS = UNITS.filter(u => u.side === 'friendly');
  if (UNITS.length === 0) {
    UNITS = JSON.parse(JSON.stringify(DEFAULT_FRIENDLY_TEMPLATE.filter(u => u.side === 'friendly')));
  }
  setSpeed(1);
  const layout = THEATER_FRIENDLY_LAYOUTS[th] || THEATER_FRIENDLY_LAYOUTS.central;
  const hqPos = layout.positions['u-hq305'];
  UNITS.forEach(u => {
    u.hp = 100; u.ammoPct = 95; u.fuelPct = 95;
    u.attackTargetId = null; u.target = null; u.prepRemSec = 0; u.orderDelaySec = 0;
    u._rtb = false; u.supplyMission = null; u.pdCooldownSec = 0;
    const p = layout.positions[u.id];
    if (p) {
      u.lat = p.lat; u.lng = p.lng;
      u.homeLat = p.lat; u.homeLng = p.lng;
      if (u.id === 'u-hq305') {
        u.name = layout.hqName;
        u.callsign = layout.hqCallsign;
      }
    } else if (hqPos) {
      // Các đơn vị FORGEN mới lập cũng tự cơ động triển khai gần BCH chiến trường mới
      const jLat = hqPos.lat + (Math.random() - 0.5) * 0.14;
      const jLng = hqPos.lng + (Math.random() - 0.5) * 0.14;
      u.lat = jLat; u.lng = jLng;
      u.homeLat = jLat; u.homeLng = jLng;
    }
  });

  // 4. Sinh lực lượng Đối phương theo học thuyết (tuân thủ ranh giới Đất / Biển)
  for (let i = 1; i <= enemyCount; i++) {
    const r = Math.random();
    let domain = 'land', code = 'ARM', spd = 45, alt = '', rng = 15;
    if (r < doc.seaRatio) { domain = 'sea'; code = 'DDG'; spd = 50; alt = '[SURF]'; rng = 110; }
    else if (r < doc.seaRatio + doc.airRatio) { domain = 'air'; code = 'AIR'; spd = 880; alt = '[10000M]'; rng = 95; }

    let elat = tp.enemySpawn[0] + (Math.random() - 0.5) * 0.45;
    let elng = tp.enemySpawn[1] + (Math.random() - 0.5) * 0.45;

    if (domain === 'sea' || domain === 'sub') {
      const safeSea = clampPointToSea(elat, elng);
      elat = safeSea.lat;
      elng = safeSea.lng;
    } else if (domain === 'land' && isPointAtSea(elat, elng)) {
      elng = getCoastLngAtLat(elat) - 0.25;
    }

    const newHostile = {
      id: `u-opfor-${Date.now()}-${i}`,
      name: `${doc.name} — Cụm ${i}`,
      callsign: `${doc.codePrefix}${i}`,
      side: 'hostile', domain, code,
      lat: elat, lng: elng, homeLat: elat, homeLng: elng,
      speedKmh: spd, altText: alt, radarKm: 145, weaponRangeKm: rng,
      roe: 'FREE', emcon: 'ACTIVE', hp: 100, fireCooldownSec: 0, detected: i === 1,
      status: 'Đang tiến công xâm nhập', order: 'Đánh chiếm vùng kiểm soát tiền phương',
      target: null, attackTargetId: null,
      orderDelaySec: 0, prepTotalSec: 0, prepRemSec: 0, prepStage: '',
      ammoPct: 95, fuelPct: 92, foodPct: 95, medPct: 95, burnRate: 'N/A',
      equipment: doc.lootPool.slice(0, 3)
    };
    newHostile.target = pickValidEnemyTarget(newHostile);
    UNITS.push(newHostile);
  }

  closeModal('modal-scenario');
  if (wxChoice === 'AUTO') {
    SIM.weather.autoCycle = true;
    setWeatherState('CLEAR', true);
  } else {
    SIM.weather.autoCycle = false;
    setWeatherState(wxChoice, false);
  }
  updateLossStripUI();
  applyPersonnelFilters();
  renderSummarySheet();
  renderControlZones();
  renderALifeZones();
  renderAllUnitsOnMap();
  flyMapTo(tp.center[0], tp.center[1], tp.zoom);
  SFX.alert();
  addC2Log(`[CHIẾN DỊCH MỚI] Khởi tạo "${SIM.scenarioName}" — Đã tái bố trí ${layout.hqCallsign} & lực lượng chủ lực (${enemyCount} cụm địch • ${SIM.durationDays} ngày • Tổn thất reset 0).`);
  showToast(`Đã tạo kịch bản mới: ${SIM.scenarioName}`);
}

function openHQReqModal() {
  const box = document.getElementById('hqreq-body');
  document.getElementById('hq-req-count').textContent = SIM.hqRequests.length;
  if (SIM.hqRequests.length === 0) {
    box.innerHTML = '<div class="mono text-xs text-slate-400">Hiện không có công điện chi viện nào đang chờ duyệt.</div>';
  } else {
    const req = SIM.hqRequests[0];
    box.innerHTML = `
      <div class="border border-[#23272F] bg-[#0D0F13] p-3 rounded-[3px] space-y-1">
        <div class="mono text-[10px] text-[#FCD34D] font-bold">${req.id} • ${req.from}</div>
        <div class="font-bold text-slate-100 text-xs">${req.title}</div>
        <div class="text-[11px] text-slate-400">${req.reason}</div>
      </div>
      <div class="space-y-2">
        ${req.items.map((it, idx) => {
          const wh = WAREHOUSE.find(w => w.code === it.code);
          const maxQty = wh ? Math.min(it.reqQty, wh.stock) : 0;
          it.approvedQty = Math.min(it.approvedQty, maxQty);
          return `
            <div class="border border-[#23272F] bg-[#14171D] p-2.5 rounded-[3px]">
              <div class="flex justify-between text-[11px] mono">
                <span class="text-slate-200">${it.name}</span>
                <span class="text-[#A7D15A]">Duyệt: <strong id="hq-qty-${idx}">${it.approvedQty}</strong> / Xin ${it.reqQty} (Kho: ${wh ? wh.stock : 0})</span>
              </div>
              <input type="range" min="0" max="${maxQty}" value="${it.approvedQty}" class="w-full mt-1.5 accent-[#94B94F]"
                oninput="SIM.hqRequests[0].items[${idx}].approvedQty = parseInt(this.value,10); document.getElementById('hq-qty-${idx}').textContent = this.value;" />
            </div>
          `;
        }).join('')}
      </div>
    `;
  }
  document.getElementById('modal-hqreq').classList.add('open');
}

function resolveHQRequest(action) {
  if (SIM.hqRequests.length === 0) { closeModal('modal-hqreq'); return; }
  const req = SIM.hqRequests.shift();
  if (action === 'APPROVE') {
    let totalSent = 0;
    req.items.forEach(it => {
      const wh = WAREHOUSE.find(w => w.code === it.code);
      if (wh && it.approvedQty > 0) {
        const actual = Math.min(wh.stock, it.approvedQty);
        wh.stock -= actual;
        totalSent += actual;
      }
    });
    UNITS.filter(u => u.side === 'friendly' && u.hp > 0).forEach(u => {
      u.ammoPct = Math.min(100, u.ammoPct + 12);
      u.fuelPct = Math.min(100, u.fuelPct + 12);
    });
    addC2Log(`[HQ CHI VIỆN] Đã duyệt xuất kho ${totalSent} hạng mục theo công điện ${req.id}.`);
    showToast(`Đã duyệt xuất kho ${totalSent} hạng mục cho HQ!`);
  } else {
    addC2Log(`[HQ CHI VIỆN] Đã từ chối công điện ${req.id} — HQ phải tự điều chỉnh kế hoạch.`);
    showToast(`Đã từ chối công điện ${req.id}.`);
  }
  document.getElementById('hq-req-count').textContent = SIM.hqRequests.length;
  if (SIM.activeView === 'logistics') renderLogisticsTable();
  closeModal('modal-hqreq');
}

function openLootModal() {
  const box = document.getElementById('loot-body');
  if (SIM.lootItems.length === 0) {
    box.innerHTML = '<div class="mono text-xs text-slate-500">Chưa có chiến lợi phẩm nào được thu giữ.</div>';
  } else {
    box.innerHTML = SIM.lootItems.map(lt => `
      <div class="border border-[#23272F] bg-[#14171D] p-2.5 rounded-[3px] flex items-center justify-between gap-2">
        <div>
          <div class="mono text-[10px] text-teal-400 font-bold">${lt.id} • Từ ${lt.source} • SL: ${lt.qty}</div>
          <div class="text-xs font-semibold text-slate-100">${lt.name}</div>
        </div>
        ${lt.claimed
          ? '<span class="mono text-[10px] text-slate-500 font-bold">ĐÃ XỬ LÝ</span>'
          : `<div class="flex gap-1.5">
              <button onclick="claimLootToUnit('${lt.id}')" class="r-chip active">TRANG BỊ NGAY</button>
              <button onclick="claimLootToWarehouse('${lt.id}')" class="r-chip">VỀ TỔNG KHO</button>
            </div>`
        }
      </div>
    `).join('');
  }
  document.getElementById('modal-loot').classList.add('open');
}

function claimLootToUnit(lootId) {
  const lt = SIM.lootItems.find(x => x.id === lootId && !x.claimed);
  const u = UNITS.find(x => x.id === SIM.selectedUnitId && x.side !== 'hostile' && x.hp > 0) || UNITS.find(x => x.side === 'friendly' && x.hp > 0);
  if (!lt || !u) return;
  lt.claimed = true;
  u.ammoPct = Math.min(100, u.ammoPct + 20);
  u.equipment.push(`[Thu giữ] ${lt.qty}x ${lt.name}`);
  addC2Log(`[CHIẾN LỢI PHẨM] ${u.callsign} đã tận dụng trực tiếp ${lt.qty}x ${lt.name} (+20% đạn dược).`);
  updateLossStripUI();
  renderUnitInspector();
  openLootModal();
}

function claimLootToWarehouse(lootId) {
  const lt = SIM.lootItems.find(x => x.id === lootId && !x.claimed);
  if (!lt) return;
  lt.claimed = true;
  SIM.budgetB = +(SIM.budgetB + 120 * lt.qty).toFixed(1);
  addC2Log(`[CHIẾN LỢI PHẨM] Đã chuyển ${lt.qty}x ${lt.name} về Tổng kho (+${120 * lt.qty} tỷ giá trị quy đổi).`);
  updateLossStripUI();
  openLootModal();
}

function openCivLossModal() {
  document.getElementById('loss-modal-title').textContent = 'BÁO CÁO THIỆT HẠI DÂN SỰ';
  const logs = SIM.losses.civLogs;
  document.getElementById('loss-modal-body').innerHTML = logs.length === 0
    ? '<div class="mono text-xs text-slate-500">Chưa ghi nhận thiệt hại dân sự nào.</div>'
    : logs.map(l => `<div class="p-2 border border-[#23272F] bg-[#14171D] rounded-[3px] text-[11px]"><span class="mono text-[#D4A74A]">${l.time}</span> • <strong>${l.zone}</strong>: ${l.detail}</div>`).join('');
  document.getElementById('modal-loss-detail').classList.add('open');
}

function openVehLossModal() {
  document.getElementById('loss-modal-title').textContent = 'SỔ KIỂM KÊ PHƯƠNG TIỆN TỔN THẤT';
  const logs = SIM.losses.vehLogs;
  document.getElementById('loss-modal-body').innerHTML = logs.length === 0
    ? '<div class="mono text-xs text-slate-500">Chưa ghi nhận phương tiện Quân Ta bị phá hủy.</div>'
    : logs.map(l => `<div class="p-2 border border-[#23272F] bg-[#14171D] rounded-[3px] text-[11px]"><span class="mono text-orange-400">${l.time}</span> • <strong>${l.unit}</strong>: ${l.detail}</div>`).join('');
  document.getElementById('modal-loss-detail').classList.add('open');
}

function openEnemyBdaModal() {
  document.getElementById('loss-modal-title').textContent = 'BÁO CÁO ĐÁNH GIÁ THIỆT HẠI ĐỐI PHƯƠNG (BDA)';
  const logs = SIM.losses.enemyLogs;
  document.getElementById('loss-modal-body').innerHTML = logs.length === 0
    ? '<div class="mono text-xs text-slate-500">Chưa ghi nhận thương vong phe đối phương.</div>'
    : logs.map(l => `<div class="p-2 border border-[#23272F] bg-[#14171D] rounded-[3px] text-[11px]"><span class="mono text-[#A7D15A]">${l.time}</span> • <strong>${l.target}</strong>: ${l.detail}</div>`).join('');
  document.getElementById('modal-loss-detail').classList.add('open');
}
