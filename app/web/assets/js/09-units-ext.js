// STRATCOM C2 Studio — 09-units-ext.js
// Classic script (not a module): all files share one global scope and load in numeric order.
// Top-level code must only *declare* things; cross-file calls happen later (events / window.onload).

// ==================== PHÂN LỚP ĐỘ CAO 3D, CHỐNG NGẦM ASW, EW JAMMING, SỬA TẠI CHỖ & BỔ SUNG TÂN BINH ====================
function getUnitAltitudeM(u) {
  if (u.domain === 'air') {
    if (u.altLayer === 'NOE') return 150;
    if (u.altLayer === 'MED') return 3500;
    return 9000;
  }
  if (u.domain === 'sub') return 5;
  return u.code === 'SAM' ? 35 : 20;
}

function isUnitJammed(u) {
  if (!u) return false;
  return UNITS.some(j =>
    j.hp > 0 && j.ewJamming && j.side !== u.side &&
    haversineKm(j.lat, j.lng, u.lat, u.lng) <= 65
  );
}

function setAirAltitudeLayer(unitId, layer) {
  const u = UNITS.find(x => x.id === unitId && x.domain === 'air');
  if (!u) return;
  u.altLayer = layer;
  u.altText = layer === 'NOE' ? '[150M NOE]' : (layer === 'MED' ? '[3500M]' : '[9000M]');
  SFX.ping();
  const desc = layer === 'NOE' ? 'Bay bám địa hình 150m (ẩn sau núi SRTM, giảm 42% tín hiệu Radar)'
    : (layer === 'MED' ? 'Độ cao trung bình 3.500m (cân bằng)' : 'Độ cao 9.000m (tiết kiệm dầu, tầm Radar tối đa)');
  addC2Log(`[ĐỘ CAO 3D] ${u.callsign} chuyển tầng bay sang ${layer} — ${desc}.`);
  renderAllUnitsOnMap();
}

function setSubDepthLayer(unitId, layer) {
  const u = UNITS.find(x => x.id === unitId && x.domain === 'sub');
  if (!u) return;
  u.depthLayer = layer;
  u.altText = layer === 'DEEP' ? '[-180M DEEP]' : '[-18M PERI]';
  SFX.ping();
  const desc = layer === 'DEEP'
    ? 'Lặn sâu -180m (Tàng hình Radar, miễn nhiễm tên lửa chống hạm, chỉ dùng ngư lôi TEST-71)'
    : 'Độ sâu kính tiềm vọng -18m (Sẵn sàng phóng tên lửa hành trình KALIBR)';
  addC2Log(`[ĐỘ SÂU TÀU NGẦM] ${u.callsign} chuyển sang ${desc}.`);
  renderAllUnitsOnMap();
}

function toggleEWJamming(unitId) {
  const u = UNITS.find(x => x.id === unitId && x.hp > 0);
  if (!u) return;
  u.ewJamming = !u.ewJamming;
  if (u.ewJamming) u.emcon = 'ACTIVE';
  SFX.ping();
  addC2Log(`[⚡ TÁC CHIẾN ĐIỆN TỬ EW] ${u.callsign} đã ${u.ewJamming ? 'BẬT gây nhiễu Radar & tên lửa địch (bán kính 65 km, giảm -38% độ chính xác địch)' : 'TẮT chế độ gây nhiễu điện tử'}.`);
  showToast(`${u.callsign}: EW Jamming ${u.ewJamming ? 'BẬT (65 km)' : 'TẮT'}`);
  renderAllUnitsOnMap();
}

function fieldRepairUnitNow(unitId) {
  const u = UNITS.find(x => x.id === unitId && x.hp > 0);
  if (!u) return;
  if (u.hp >= 100) { showToast(`${u.callsign} đã đạt 100% HP!`); return; }
  if (SIM.budgetB < 30) { showToast('Ngân sách không đủ 30 Tỷ để sửa chữa kỹ thuật tại trận địa!'); return; }
  SIM.budgetB -= 30;
  document.getElementById('strip-budget').textContent = SIM.budgetB.toLocaleString('vi-VN') + ' TỶ';
  const oldHp = u.hp;
  u.hp = Math.min(100, u.hp + 30);
  SFX.ping();
  addC2Log(`[🔧 SỬA CHỮA TẠI CHỖ] Tổ kỹ thuật sửa chữa trực tiếp ${u.callsign} tại trận địa (+${u.hp - oldHp}% HP → ${u.hp}%, -30 Tỷ).`);
  showToast(`${u.callsign}: Đã sửa chữa tại chỗ lên ${u.hp}% HP!`);
  renderAllUnitsOnMap();
}

async function reinforceUnitNow(unitId) {
  const u = UNITS.find(x => x.id === unitId && x.hp > 0);
  if (!u) return;
  if (SIM.budgetB < 40) { showToast('Ngân sách không đủ 40 Tỷ cho đợt bổ sung tân binh tuyến sau!'); return; }
  const az = ALIFE_ZONES.find(a => a.pop > 2000) || ALIFE_ZONES[0];
  const srcRegion = az ? az.name.split('-')[0].trim() : 'Dự bị động viên';
  if (az) az.pop = Math.max(500, az.pop - 25);

  const roleMap = { INF: 'Bộ binh', HQ: 'Bộ binh', ARM: 'Kíp xe tăng/TG', ART: 'Pháo - Phòng không', SAM: 'Pháo - Phòng không', SUP: 'Quân y & Hậu cần' };
  const role = u.domain === 'air' ? 'Phi công' : ((u.domain === 'sea' || u.domain === 'sub') ? 'Thủy thủ' : (roleMap[u.code] || 'Bộ binh'));

  try {
    const res = await fetch('/api/soldiers/reinforce', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        unit_id: u.id,
        unit_name: u.name,
        role,
        vehicle: (u.equipment && u.equipment[0]) ? u.equipment[0] : 'Khí tài biên chế bổ sung',
        count: 25,
        source_region: srcRegion
      })
    }).then(r => r.json());

    SIM.budgetB -= 40;
    document.getElementById('strip-budget').textContent = SIM.budgetB.toLocaleString('vi-VN') + ' TỶ';
    u.hp = Math.min(100, u.hp + 20);
    SQLITE_TOTAL_SOLDIERS = res.total_soldiers || (SQLITE_TOTAL_SOLDIERS + 25);
    SOLDIER_PAGE_CACHE = {};
    SFX.ping();
    addC2Log(`[🪖 TĂNG VIỆN QUÂN SỐ SQLITE] Đã bổ sung +25 tân binh từ ${srcRegion} vào ${u.callsign} (+20% HP → ${u.hp}% • Tổng quân số SQLite: ${SQLITE_TOTAL_SOLDIERS.toLocaleString('vi-VN')}).`);
    showToast(`Đã tăng viện +25 tân binh vào ${u.callsign} (Lưu SQLite)!`);
    renderAllUnitsOnMap();
  } catch (e) {
    showToast('Lỗi bổ sung quân số SQLite: ' + e.message);
  }
}

function renderUnitSpecialtyPanel(u) {
  if (!u || u.side === 'hostile') return '';
  const canEW = ['HQ', 'SAM', 'FFG'].includes(u.code) || u.domain === 'air';
  const canFieldRepair = ['SAM', 'HQ', 'ART'].includes(u.code) && u.hp < 100;
  const curAlt = u.altLayer || 'HIGH';
  const curDepth = u.depthLayer || 'DEEP';

  let html = '<div class="border border-[#23272F] bg-[#0D1015] p-2 rounded-[3px] space-y-1.5">';
  html += '<div class="mono text-[9px] font-bold uppercase text-slate-500">CHUYÊN SÂU 3D • EW • TĂNG VIỆN</div>';

  if (u.domain === 'air') {
    html += `<div class="grid grid-cols-3 gap-1">
      <button onclick="setAirAltitudeLayer('${u.id}','HIGH')" class="r-chip px-1 ${curAlt === 'HIGH' ? 'active' : ''}">9000M</button>
      <button onclick="setAirAltitudeLayer('${u.id}','MED')" class="r-chip px-1 ${curAlt === 'MED' ? 'active' : ''}">3500M</button>
      <button onclick="setAirAltitudeLayer('${u.id}','NOE')" class="r-chip px-1 ${curAlt === 'NOE' ? 'warn' : ''}" title="Bay bám địa hình ẩn sau núi SRTM">150M NOE</button>
    </div>`;
  }
  if (u.domain === 'sub') {
    html += `<div class="grid grid-cols-2 gap-1">
      <button onclick="setSubDepthLayer('${u.id}','PERISCOPE')" class="r-chip px-1 ${curDepth === 'PERISCOPE' ? 'warn' : ''}">-18M TIỀM VỌNG</button>
      <button onclick="setSubDepthLayer('${u.id}','DEEP')" class="r-chip px-1 ${curDepth === 'DEEP' ? 'active' : ''}">-180M LẶN SÂU</button>
    </div>`;
  }
  if (canEW) {
    html += `<button onclick="toggleEWJamming('${u.id}')" class="r-chip w-full ${u.ewJamming ? 'bio active' : ''}">⚡ EW GÂY NHIỄU (65KM): ${u.ewJamming ? 'ĐANG BẬT' : 'TẮT'}</button>`;
  }
  if (canFieldRepair) {
    html += `<button onclick="fieldRepairUnitNow('${u.id}')" class="r-chip active w-full">🔧 SỬA CHỮA TẠI TRẬN ĐỊA (-30 TỶ)</button>`;
  }
  html += `<button onclick="reinforceUnitNow('${u.id}')" class="r-chip w-full">🪖 BỔ SUNG +25 TÂN BINH (SQLITE • -40 TỶ)</button>`;
  html += `<button onclick="regroupVeteransNow('${u.id}')" class="r-chip warn w-full" title="Gom binh sĩ Tan rã & Thương binh hồi phục (giàu kinh nghiệm thực chiến) vào đơn vị này">🎖 GOM CỰU BINH TAN RÃ / HỒI PHỤC (-15 TỶ)</button>`;
  if (u.veteranBonus > 0) {
    html += `<div class="mono text-[9px] text-amber-300 text-center">★ CỰU BINH TÁI BIÊN CHẾ (+${Math.round(u.veteranBonus * 100)}% CHÍNH XÁC)</div>`;
  }
  html += '</div>';
  return html;
}

async function regroupVeteransNow(unitId) {
  const u = UNITS.find(x => x.id === unitId && x.hp > 0);
  if (!u) return;
  if (SIM.budgetB < 15) {
    showToast('Ngân sách không đủ 15 Tỷ trang bị lại cho cựu binh!');
    return;
  }
  try {
    const res = await fetch('/api/soldiers/regroup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        target_unit_id: u.id,
        target_unit_name: u.name,
        count: 30,
        sim_time: formatSimTime(SIM.timeMs)
      })
    }).then(r => r.json());

    if (!res.ok || res.regrouped === 0) {
      showToast(res.message || 'Hiện chưa có binh sĩ Tan rã hoặc Thương binh hồi phục nào để gom!');
      return;
    }
    SIM.budgetB -= 15;
    document.getElementById('strip-budget').textContent = SIM.budgetB.toLocaleString('vi-VN') + ' TỶ';
    u.hp = Math.min(100, u.hp + 25);
    u.veteranBonus = Math.min(0.18, (u.veteranBonus || 0) + 0.06);
    if (u.commander) {
      u.commander.competence = Math.min(100, u.commander.competence + 4);
    }
    SOLDIER_PAGE_CACHE = {};
    SFX.ping();
    addC2Log(`[🎖 GOM CỰU BINH THỰC CHIẾN] Đã tái biên chế ${res.regrouped} cựu binh Tan rã/Hồi phục (XP TB ${res.avg_xp}/100) vào ${u.callsign} (+25% HP, +6% chính xác hỏa lực, +4 năng lực chỉ huy)!`);
    showToast(`Đã gom ${res.regrouped} Cựu binh (XP ${res.avg_xp}) vào ${u.callsign}!`);
    renderAllUnitsOnMap();
  } catch (e) {
    showToast('Lỗi gom cựu binh SQLite: ' + e.message);
  }
}

window.onload = async function () {
  // Khởi động ngay mặt trận Miền Trung do Bộ Tư lệnh NPC tự động tác chiến
  if (UNITS.length === 0 && typeof DEFAULT_FRIENDLY_TEMPLATE !== 'undefined') {
    UNITS = JSON.parse(JSON.stringify(DEFAULT_FRIENDLY_TEMPLATE));
    SIM.scenarioName = 'CHIẾN DỊCH HẬU CẦN MIỀN TRUNG — ĐÀ NẴNG';
    SIM.enemyNation = 'Liên quân Đối phương';
    SIM.hqAutoAI = true;
    const scenEl = document.getElementById('strip-scen-name');
    if (scenEl) scenEl.textContent = SIM.scenarioName;
  }
  initUnitCommanders();
  if (typeof initLogisticsC2 === 'function') initLogisticsC2();
  initMapLibreMap();
  setSpeed(1);
  const alifeBtn = document.getElementById('btn-layer-alife');
  if (alifeBtn) alifeBtn.classList.toggle('active', SIM.layers.alife);
  await populateUnitFilterDropdown();
  await applyPersonnelFilters();
  updateWeatherUI();
  updateLossStripUI();
  renderLeftObjectives();
  renderUnitInspector();
  try {
    const h = await fetch('/api/health').then(r => r.json());
    if (h.version) APP_VERSION_STR = h.version;
    addC2Log(`[STRATCOM LOGISTICS C2 v10.0] Khởi động Tổng cục Hậu cần & Công nghiệp Quốc phòng — NPC tự động điều hành tác chiến tiền phương.`, true);
  } catch (e) {
    addC2Log('[STRATCOM LOGISTICS C2 v10.0] Khởi động chế độ Tổng cục Hậu cần & Công nghiệp Quốc phòng.', true);
  }
  addC2Log('[NHIỆM VỤ] Vận hành 6 Xưởng sản xuất [FAC], Đặt mua khí tài và Điều phối đoàn vận tải [LOG] ra Điểm Tập Kết / Chiến trường theo Chỉ thị HQ!', true);
  requestAnimationFrame(simLoop);
};
