// STRATCOM C2 Studio — 03-combat.js
// Classic script (not a module): all files share one global scope and load in numeric order.
// Top-level code must only *declare* things; cross-file calls happen later (events / window.onload).

// ==================== TÊN LỬA BÁM ĐỊA HÌNH (SRTM TERCOM) & GPU WEBGL RENDER ====================
const WEAPON_PROFILES = {
  'SAM-48N6': { speedKmh: 7200, mach: 'M5.8' },
  'R-77':     { speedKmh: 4900, mach: 'M4.0' },
  'KH-31A':   { speedKmh: 3600, mach: 'M3.0' },
  'ASM':      { speedKmh: 3200, mach: 'M2.6' },
  'KALIBR':   { speedKmh: 1050, mach: 'M0.85'},
  'ART-152':  { speedKmh: 2200, mach: 'M1.8' },
  'MSL':      { speedKmh: 1800, mach: 'M1.5' },
  'ASW-TORP': { speedKmh: 95,   mach: '51KT' },
  'TEST-71':  { speedKmh: 85,   mach: '46KT' }
};

const ACTIVE_PROJECTILES = [];
const ACTIVE_FLASHES = [];
const ACTIVE_BEAMS = [];

function clearAllProjectiles() {
  while (ACTIVE_PROJECTILES.length > 0) {
    const p = ACTIVE_PROJECTILES.pop();
    if (p.marker) p.marker.remove();
  }
  syncProjectilesGPU();
}

function getWeaponLabelForUnit(u, target) {
  if (target && target.domain === 'sub') {
    return u.domain === 'sub' ? 'TEST-71' : 'ASW-TORP';
  }
  if (u.code === 'SAM') return 'SAM-48N6';
  if (u.code === 'ART') return 'ART-152';
  if (u.domain === 'sub') {
    return (u.depthLayer === 'DEEP') ? 'TEST-71' : 'KALIBR';
  }
  if (u.domain === 'air') return target.domain === 'air' ? 'R-77' : 'KH-31A';
  if (u.domain === 'sea') return u.side === 'hostile' ? 'ASM' : 'KH-31A';
  return 'MSL';
}

function spawnImpactFlash(lat, lng, color) {
  const id = Date.now() + Math.random();
  ACTIVE_FLASHES.push({ id, lat, lng, color, radius: 11 });
  syncProjectilesGPU();
  setTimeout(() => {
    const idx = ACTIVE_FLASHES.findIndex(x => x.id === id);
    if (idx >= 0) ACTIVE_FLASHES.splice(idx, 1);
    syncProjectilesGPU();
  }, 550);
}

function spawnInterceptBeam(fromLat, fromLng, toLat, toLng) {
  const id = Date.now() + Math.random();
  ACTIVE_BEAMS.push({ id, fromLat, fromLng, toLat, toLng });
  syncProjectilesGPU();
  setTimeout(() => {
    const idx = ACTIVE_BEAMS.findIndex(x => x.id === id);
    if (idx >= 0) ACTIVE_BEAMS.splice(idx, 1);
    syncProjectilesGPU();
  }, 420);
}

function syncProjectilesGPU() {
  if (!map || !mapLoaded) return;
  const trailFeatures = ACTIVE_PROJECTILES.map(p => ({
    type: 'Feature',
    properties: { color: p.color, width: 1.5 },
    geometry: { type: 'LineString', coordinates: [[p.startLng, p.startLat], [p.lng, p.lat]] }
  }));
  ACTIVE_BEAMS.forEach(b => {
    trailFeatures.push({
      type: 'Feature',
      properties: { color: '#38BDF8', width: 2.2 },
      geometry: { type: 'LineString', coordinates: [[b.fromLng, b.fromLat], [b.toLng, b.toLat]] }
    });
  });
  const headFeatures = ACTIVE_PROJECTILES.map(p => ({
    type: 'Feature',
    properties: { color: p.color },
    geometry: { type: 'Point', coordinates: [p.lng, p.lat] }
  }));
  const flashFeatures = ACTIVE_FLASHES.map(f => ({
    type: 'Feature',
    properties: { color: f.color, radius: f.radius },
    geometry: { type: 'Point', coordinates: [f.lng, f.lat] }
  }));

  const sT = map.getSource('proj-trails'); if (sT) sT.setData({ type: 'FeatureCollection', features: trailFeatures });
  const sH = map.getSource('proj-heads'); if (sH) sH.setData({ type: 'FeatureCollection', features: headFeatures });
  const sF = map.getSource('impact-flashes'); if (sF) sF.setData({ type: 'FeatureCollection', features: flashFeatures });
}

function launchProjectile(attacker, target, opts = {}) {
  if (!map || !attacker || !target) return;
  const label = opts.label || getWeaponLabelForUnit(attacker, target);
  const wp = WEAPON_PROFILES[label] || WEAPON_PROFILES.MSL;
  const isFriendly = attacker.side !== 'hostile';
  const color = isFriendly ? '#A7D15A' : '#F87171';

  const distKm = haversineKm(attacker.lat, attacker.lng, target.lat, target.lng);
  const etaSec = Math.max(1, Math.round((distKm / wp.speedKmh) * 3600));
  const dy = target.lat - attacker.lat;
  const dx = (target.lng - attacker.lng) * Math.cos(attacker.lat * Math.PI / 180);
  const deg = (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360;

  // Use DOM label only when total projectiles <= 30 (GPU circles handle 100s at 60 FPS)
  let marker = null;
  const makeHtml = (rotDeg, remKm, aglStr) => `<div class="missile-wrap" style="color:${color}">
    <svg class="missile-svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" style="transform:translate(-50%,-50%) rotate(${rotDeg}deg)">
      <path d="M12 2L15 9V17L18 20V22L12 19.5L6 22V20L9 17V9L12 2Z"/>
    </svg>
    <div class="missile-atc">${label} ${wp.mach}${aglStr} • ${remKm.toFixed(1)}km</div>
  </div>`;

  if (ACTIVE_PROJECTILES.length < 30) {
    const el = document.createElement('div');
    el.innerHTML = makeHtml(deg, distKm, '');
    marker = new maplibregl.Marker({ element: el, anchor: 'center' })
      .setLngLat([attacker.lng, attacker.lat])
      .addTo(map);
  }

  const proj = {
    id: 'PRJ-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
    attackerId: attacker.id,
    attackerCallsign: attacker.callsign,
    targetId: target.id,
    targetCallsign: target.callsign,
    startLat: attacker.lat,
    startLng: attacker.lng,
    lat: attacker.lat,
    lng: attacker.lng,
    totalDistKm: Math.max(0.5, distKm),
    lastTgtLat: target.lat,
    lastTgtLng: target.lng,
    speedKmh: wp.speedKmh,
    mach: wp.mach,
    label,
    isFriendly,
    color,
    willHit: opts.willHit !== undefined ? opts.willHit : true,
    dmg: opts.dmg || 25,
    weatherName: opts.weatherName || '',
    infraTarget: opts.infraTarget || null,
    terrainProfile: null,
    marker,
    makeHtml
  };

  // Fetch real SRTM Terrain-Following (TERCOM) / Ballistic altitude profile from backend
  fetch('/api/dem/missile-profile', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      lat1: attacker.lat, lng1: attacker.lng,
      lat2: target.lat, lng2: target.lng,
      weapon: label
    })
  })
    .then(r => r.json())
    .then(prof => { proj.terrainProfile = prof; })
    .catch(() => {});

  ACTIVE_PROJECTILES.push(proj);
  syncProjectilesGPU();

  SFX.launch();
  addC2Log(`[PHÓNG ĐẠN] ${attacker.callsign} phóng ${label} (${wp.mach}) về phía ${target.callsign} — Cự ly ${distKm.toFixed(1)} km (ETA ${formatDuration(etaSec)}).`);
}

function updateProjectiles(dtSec) {
  UNITS.forEach(u => {
    if (u.pdCooldownSec > 0) u.pdCooldownSec = Math.max(0, u.pdCooldownSec - dtSec);
  });

  if (ACTIVE_PROJECTILES.length === 0) return;
  const dtHrs = dtSec / 3600;
  const wx = getCurrentWeather();

  for (let i = ACTIVE_PROJECTILES.length - 1; i >= 0; i--) {
    const p = ACTIVE_PROJECTILES[i];
    const isInfra = !!p.infraTarget;
    const tgt = isInfra ? p.infraTarget : UNITS.find(u => u.id === p.targetId && u.hp > 0);

    if (!tgt) {
      if (p.marker) p.marker.remove();
      ACTIVE_PROJECTILES.splice(i, 1);
      continue;
    }

    // Point Defense (SAM-300 & Gepard)
    if (!p.isFriendly && p.label !== 'ART-152') {
      const defenders = UNITS.filter(u =>
        u.side === 'friendly' && u.hp > 0 && u.prepRemSec === 0 &&
        u.roe !== 'HOLD' && u.ammoPct >= 2 && (u.pdCooldownSec || 0) <= 0 &&
        (u.code === 'SAM' || u.code === 'FFG')
      );
      let shotDown = false;
      for (const def of defenders) {
        const pdRangeKm = def.code === 'SAM' ? 58 : 26;
        const dKm = haversineKm(def.lat, def.lng, p.lat, p.lng);
        if (dKm <= pdRangeKm) {
          def.pdCooldownSec = def.code === 'SAM' ? 16 : 12;
          def.ammoPct = Math.max(0, +(def.ammoPct - 2).toFixed(1));
          spawnInterceptBeam(def.lat, def.lng, p.lat, p.lng);
          // Terrain-following cruise missiles over mountains have slight radar-masking evasion bonus
          const tercomBonus = (p.terrainProfile && p.terrainProfile.terrain_masking_pct > 15) ? 0.85 : 1.0;
          const basePok = (def.code === 'SAM' ? 0.72 : 0.58) * tercomBonus;
          if (Math.random() <= basePok * wx.accMult) {
            spawnImpactFlash(p.lat, p.lng, '#38BDF8');
            if (p.marker) p.marker.remove();
            ACTIVE_PROJECTILES.splice(i, 1);
            SFX.ping();
            addC2Log(`[ĐÁNH CHẶN] ${def.callsign} bắn hạ thành công ${p.label} của ${p.attackerCallsign} trên không (cự ly ${dKm.toFixed(1)} km)!`);
            shotDown = true;
          } else {
            addC2Log(`[PHÒNG THỦ ĐIỂM] ${def.callsign} phóng đạn đánh chặn ${p.label} ở ${dKm.toFixed(1)} km nhưng trượt mục tiêu!`);
          }
          break;
        }
      }
      if (shotDown) continue;
    }

    p.lastTgtLat = tgt.lat;
    p.lastTgtLng = tgt.lng;

    const distKm = haversineKm(p.lat, p.lng, tgt.lat, tgt.lng);
    const stepKm = p.speedKmh * dtHrs;

    if (distKm <= Math.max(0.25, stepKm)) {
      if (p.marker) p.marker.remove();
      ACTIVE_PROJECTILES.splice(i, 1);

      const atk = UNITS.find(u => u.id === p.attackerId) || { id: p.attackerId, callsign: p.attackerCallsign, side: p.isFriendly ? 'friendly' : 'hostile', domain: 'land' };

      if (!p.willHit) {
        spawnImpactFlash(tgt.lat, tgt.lng, '#94A3B8');
        addC2Log(`[TRƯỢT MỤC TIÊU] ${p.label} từ ${p.attackerCallsign} đánh trượt ${tgt.callsign || tgt.name}${p.weatherName ? ' do ' + p.weatherName : ''}.`);
      } else if (isInfra) {
        resolveInfrastructureImpact(p, tgt);
      } else {
        spawnImpactFlash(tgt.lat, tgt.lng, p.color);
        tgt.hp = Math.max(0, tgt.hp - p.dmg);
        const destroyed = tgt.hp <= 0;
        recordCombatCasualties(atk, tgt, destroyed);
        addC2Log(`[TRÚNG ĐÍCH] ${p.label} từ ${p.attackerCallsign} đánh trúng ${tgt.callsign} (-${p.dmg}% HP${destroyed ? ' • TIÊU DIỆT!' : ''}).`);
        updateLossStripUI();
        renderAllUnitsOnMap();
        evaluateCampaignObjectives();
      }
    } else {
      const ratio = stepKm / distKm;
      p.lat += (tgt.lat - p.lat) * ratio;
      p.lng += (tgt.lng - p.lng) * ratio;

      if (p.marker) {
        const dy = tgt.lat - p.lat;
        const dx = (tgt.lng - p.lng) * Math.cos(p.lat * Math.PI / 180);
        const deg = (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360;
        let aglStr = '';
        if (p.terrainProfile && p.terrainProfile.waypoints && p.terrainProfile.waypoints.length > 0) {
          const prog = Math.max(0, Math.min(1, 1 - (distKm / p.totalDistKm)));
          const idx = Math.min(p.terrainProfile.waypoints.length - 1, Math.round(prog * (p.terrainProfile.waypoints.length - 1)));
          const wp = p.terrainProfile.waypoints[idx];
          aglStr = ` • AGL ${Math.round(wp.alt_agl_m)}m (ASL ${Math.round(wp.alt_asl_m)}m)`;
        }
        p.marker.setLngLat([p.lng, p.lat]);
        p.marker.getElement().innerHTML = p.makeHtml(deg, distKm - stepKm, aglStr);
      }
    }
  }
  syncProjectilesGPU();
}

// ==================== CHỈ HUY CO2, CONTEXT MENU (ĐƠN VỊ + CẦU OSM) & KHÓA MỤC TIÊU ====================
function openMapContextMenu(x, y, latlng, clickedUnit, clickedBridge = null) {
  ctxLatLng = latlng;
  ctxBridge = clickedBridge;
  const menu = document.getElementById('ctx-menu');
  const title = document.getElementById('ctx-title');
  const box = document.getElementById('ctx-items-box');
  const sel = UNITS.find(u => u.id === SIM.selectedUnitId && u.hp > 0);

  if (clickedBridge) {
    const eff = clickedBridge.effective_status || clickedBridge.status;
    title.textContent = `CẦU CHIẾN LƯỢC: ${clickedBridge.name}`;
    box.innerHTML = `
      <div class="px-2.5 py-1 text-[9.5px] mono text-slate-400 border-b border-[#23272F]">
        Tuyến: ${clickedBridge.road} • Trạng thái: <strong class="${eff === 'INTACT' ? 'text-[#A7D15A]' : 'text-red-400'}">${eff}</strong>
      </div>
      ${clickedBridge.status !== 'DESTROYED' ? `
        <button class="ctx-item text-red-400 font-bold" onclick="setBridgeStatusAction('${clickedBridge.id}', 'DESTROYED')">
          <span>Đánh sập cầu (Cắt đứt giao thông địch)</span><span>BOOM</span>
        </button>
      ` : `
        <button class="ctx-item text-[#A7D15A] font-bold" onclick="setBridgeStatusAction('${clickedBridge.id}', 'INTACT')">
          <span>Công binh bắc cầu phao / Khôi phục</span><span>FIX</span>
        </button>
      `}
      <button class="ctx-item" onclick="hideContextMenu()"><span>Đóng</span><span>ESC</span></button>
    `;
  } else if (clickedUnit && clickedUnit.side === 'hostile') {
    title.textContent = `MỤC TIÊU ĐỊCH: ${clickedUnit.callsign}`;
    box.innerHTML = `
      <button class="ctx-item text-red-400 font-bold" onclick="assignAttackTarget('${sel ? sel.id : 'u-sam1'}', '${clickedUnit.id}'); hideContextMenu()">
        <span>Khóa & Tấn công bằng ${sel && sel.side !== 'hostile' ? sel.callsign : 'SAM-300'}</span><span>FIRE</span>
      </button>
      <button class="ctx-item text-[#FCD34D]" onclick="ctxAllFocusTarget('${clickedUnit.id}')">
        <span>Tập trung hỏa lực toàn mặt trận</span><span>ALL</span>
      </button>
    `;
  } else if (SIM.sandboxMode && clickedUnit && clickedUnit.side !== 'hostile' && sel && sel.side === 'hostile') {
    title.textContent = `MỤC TIÊU PHE XANH: ${clickedUnit.callsign}`;
    box.innerHTML = `
      <button class="ctx-item text-red-400 font-bold" onclick="assignAttackTarget('${sel.id}', '${clickedUnit.id}'); hideContextMenu()">
        <span>🎯 Phe Đỏ (${sel.callsign}) khóa & bắn ${clickedUnit.callsign}</span><span>FIRE</span>
      </button>
    `;
  } else if (SIM.sandboxMode && sel && sel.side === 'hostile') {
    title.textContent = `LỆNH PHE ĐỎ (SANDBOX): ${sel.callsign}`;
    box.innerHTML = `
      <button class="ctx-item text-red-400 font-bold" onclick="ctxIssueCO2('ATTACK')">
        <span>Di chuyển / Tiến công tới điểm này${sel.domain === 'land' ? ' (Bám đường OSM)' : ''}</span><span>MOVE</span>
      </button>
      <button class="ctx-item text-[#FCD34D]" onclick="holdUnitPosition('${sel.id}'); hideContextMenu()">
        <span>Dừng tại chỗ / Hủy lộ trình</span><span>HOLD</span>
      </button>
      <button class="ctx-item text-red-300" onclick="deleteSandboxUnit('${sel.id}'); hideContextMenu()">
        <span>Xóa đơn vị Phe Đỏ này</span><span>DEL</span>
      </button>
    `;
  } else if (sel && sel.side !== 'hostile') {
    title.textContent = `LỆNH CO2 CHO ${sel.callsign}`;
    box.innerHTML = `
      <button class="ctx-item text-[#A7D15A] font-bold" onclick="ctxIssueCO2('ATTACK')">
        <span>Tiến công / Cơ động tới điểm này${sel.domain === 'land' ? ' (Bám đường OSM)' : ''}</span><span>ATK</span>
      </button>
      <button class="ctx-item text-sky-300" onclick="ctxIssueCO2('DEFEND')">
        <span>Phòng thủ / Chốt chặn khu vực</span><span>DEF</span>
      </button>
      <button class="ctx-item text-[#FCD34D]" onclick="ctxIssueCO2('RETREAT')">
        <span>Rút lui chiến thuật về vị trí này</span><span>RET</span>
      </button>
      <button class="ctx-item text-red-300" onclick="holdUnitPosition('${sel.id}'); hideContextMenu()">
        <span>Dừng khẩn cấp / Hủy lộ trình</span><span>HOLD</span>
      </button>
    `;
  } else {
    title.textContent = 'CHỌN ĐƠN VỊ QUÂN TA ĐỂ RA LỆNH';
    box.innerHTML = `<button class="ctx-item" onclick="hideContextMenu()"><span>Đóng</span><span>ESC</span></button>`;
  }

  menu.style.left = Math.min(window.innerWidth - 285, x) + 'px';
  menu.style.top = Math.min(window.innerHeight - 175, y) + 'px';
  menu.style.display = 'block';
}

function hideContextMenu() {
  document.getElementById('ctx-menu').style.display = 'none';
}

async function ctxIssueCO2(orderType) {
  hideContextMenu();
  const u = UNITS.find(x => x.id === SIM.selectedUnitId && x.hp > 0 && (x.side !== 'hostile' || SIM.sandboxMode));
  if (!u || !ctxLatLng) return;

  let atSea = isPointAtSea(ctxLatLng.lat, ctxLatLng.lng);
  try {
    const ev = await fetch(`/api/dem/elevation?lat=${ctxLatLng.lat.toFixed(4)}&lng=${ctxLatLng.lng.toFixed(4)}`).then(r => r.json());
    if (typeof ev.elevation_m === 'number' && ev.elevation_m > 1.5) atSea = false;
  } catch (e) {}
  if (u.domain === 'land' && atSea) {
    showToast(`Lệnh bị hủy: ${u.callsign} là đơn vị Lục quân, không thể cơ động ra ngoài biển!`);
    return;
  }
  if ((u.domain === 'sea' || u.domain === 'sub') && !atSea) {
    showToast(`Lệnh bị hủy: ${u.callsign} là đơn vị Hải quân, không thể di chuyển lên đất liền!`);
    return;
  }

  const labels = { ATTACK: 'Tiến công', DEFEND: 'Phòng thủ', RETREAT: 'Rút lui' };
  const wx = getCurrentWeather();
  if (u.domain === 'air' && wx.airHazard) {
    showToast(`Cấm xuất kích: ${u.callsign} không thể cất cánh trong điều kiện ${wx.name}!`);
    return;
  }

  const routedOk = await assignLandRoute(u, ctxLatLng.lat, ctxLatLng.lng);
  if (!routedOk) return;

  u.attackTargetId = null;
  if (SIM.sandboxMode && u.side === 'hostile') {
    u.orderDelaySec = 0;
    u.prepTotalSec = 0;
    u.prepRemSec = 0;
    u.order = `Cơ động Phe Đỏ tới ${ctxLatLng.lat.toFixed(2)}N, ${ctxLatLng.lng.toFixed(2)}E`;
    u.status = 'Đang cơ động (Phe Đỏ - Sandbox)';
    SFX.ping();
    addC2Log(`[🎮 SANDBOX PHE ĐỎ] ${u.callsign} cơ động tới ${ctxLatLng.lat.toFixed(2)}N, ${ctxLatLng.lng.toFixed(2)}E.`);
    renderAllUnitsOnMap();
    return;
  }
  const cmdMod = getCommanderOrderModifiers(u);
  u.orderDelaySec = Math.max(4, Math.round(18 * cmdMod.delayMult));
  u.prepTotalSec = Math.max(60, Math.round((u.domain === 'air' ? 360 : 600) * wx.prepMult * cmdMod.prepMult));
  u.prepRemSec = u.prepTotalSec;
  u.prepStage = `Triển khai kế hoạch ${labels[orderType]} (${cmdMod.tag})`;
  u.order = `${labels[orderType]} tới ${ctxLatLng.lat.toFixed(2)}N, ${ctxLatLng.lng.toFixed(2)}E`;
  u.status = 'Đang nhận lệnh & chuẩn bị';

  if (u.id === 'u-hq305') {
    const hq = getActiveHQCommander();
    const subs = UNITS.filter(x => x.side === 'friendly' && x.domain === 'land' && x.id !== 'u-hq305' && x.code !== 'SUP' && x.code !== 'SAM' && x.hp > 0);
    // Tư lệnh HQ giỏi & sáng tạo sẽ bố trí đội hình Gọng kìm / Bọc sườn theo binh chủng; Tư lệnh yếu dàn hàng ngang chính diện
    const isFlankDoctrine = hq.tacticalIQ >= 78 && hq.creativity >= 75;
    subs.forEach((s, idx) => {
      const sMod = getCommanderOrderModifiers(s);
      let offLat, offLng, roleTag;
      if (isFlankDoctrine) {
        // Pháo lùi tuyến sau yểm trợ, Tăng bọc sườn cánh phải, Bộ binh áp sát cánh trái
        if (s.code === 'ART') { offLat = -0.05; offLng = -0.06; roleTag = 'Yểm trợ hỏa lực chiều sâu'; }
        else if (s.code === 'ARM') { offLat = 0.055; offLng = -0.02; roleTag = 'Mũi thọc sườn thiết giáp'; }
        else { offLat = -0.045; offLng = 0.015; roleTag = 'Gọng kìm bao vây bộ binh'; }
      } else {
        offLat = (idx % 2 === 0 ? 0.03 : -0.03);
        offLng = -0.03 * (idx + 1);
        roleTag = `Tiến công chính diện cánh ${idx + 1}`;
      }
      const tLat = ctxLatLng.lat + offLat;
      const tLng = ctxLatLng.lng + offLng;
      if (!isPointAtSea(tLat, tLng)) {
        assignLandRoute(s, tLat, tLng);
        const hqDelayMult = hq.tacticalIQ >= 80 ? 0.72 : (hq.tacticalIQ < 55 ? 1.45 : 1.0);
        s.orderDelaySec = Math.max(6, Math.round((25 + idx * 8) * hqDelayMult * sMod.delayMult));
        s.prepTotalSec = Math.max(90, Math.round(480 * hqDelayMult * sMod.prepMult));
        s.prepRemSec = s.prepTotalSec;
        s.order = `[HQ ${hq.shortName}] ${roleTag}`;
        s.status = `Nhận phân nhiệm (${sMod.tag})`;
      }
    });
    addC2Log(`[HQ-AI • ${hq.rank} ${hq.name}] Ban hành phương án ${isFlankDoctrine ? 'HIỆP ĐỒNG GỌNG KÌM & BỌC SƯỜN' : 'TIẾN CÔNG CHÍNH DIỆN'} cho ${subs.length} đơn vị (IQ ${hq.tacticalIQ} • Sáng tạo ${hq.creativity}).`);
  } else {
    const cName = u.commander ? `${u.commander.rank} ${u.commander.name}` : u.callsign;
    addC2Log(`[CO2 • ${cmdMod.tag}] ${u.callsign} (${cName}) nhận lệnh ${labels[orderType]} — Delay ${u.orderDelaySec}s • Prep ${formatDuration(u.prepTotalSec)}.`);
  }

  SFX.ping();
  renderAllUnitsOnMap();
}

function toggleTargetMode(forceState) {
  SIM.targetingMode = typeof forceState === 'boolean' ? forceState : !SIM.targetingMode;
  document.getElementById('map-mode-banner').classList.toggle('hidden', !SIM.targetingMode);
  document.getElementById('btn-target-mode').classList.toggle('danger', SIM.targetingMode);
  document.getElementById('hud-mode-label').textContent = SIM.targetingMode ? 'TARGET LOCK' : 'TRACK';
}

function assignAttackTarget(attackerId, targetId) {
  const atk = UNITS.find(u => u.id === attackerId && u.hp > 0);
  const tgt = UNITS.find(u => u.id === targetId && u.hp > 0);
  if (!atk || !tgt) return;
  if (atk.code === 'SUP') {
    showToast(`${atk.callsign} là đơn vị Hậu cần không có vũ khí tấn công!`);
    return;
  }
  if (!canUnitEngage(atk, tgt)) {
    showToast(`${atk.callsign} (${atk.code}) không thể đánh mục tiêu ${tgt.callsign} (${tgt.domain.toUpperCase()})!`);
    return;
  }
  const wx = getCurrentWeather();
  if (atk.domain === 'air' && wx.airHazard) {
    showToast(`Cấm xuất kích: ${atk.callsign} không thể cất cánh trong điều kiện ${wx.name}!`);
    return;
  }
  atk.attackTargetId = tgt.id;
  atk.target = null;
  atk.order = `Khóa & Tiêu diệt ${tgt.callsign}`;
  atk.status = 'Đang khóa mục tiêu (FIRE)';
  SFX.ping();
  addC2Log(`[KHÓA MỤC TIÊU] ${atk.callsign} đã khóa mục tiêu ${tgt.callsign} (Cự ly ${haversineKm(atk.lat, atk.lng, tgt.lat, tgt.lng).toFixed(1)} km).`);
  renderAllUnitsOnMap();
}

function clearAttackTarget(unitId) {
  const u = UNITS.find(x => x.id === unitId);
  if (!u) return;
  u.attackTargetId = null;
  u.order = 'Trực chiến theo ROE hiện tại';
  u.status = 'Đã hủy khóa mục tiêu';
  renderAllUnitsOnMap();
}

function holdUnitPosition(unitId) {
  const u = UNITS.find(x => x.id === unitId && x.hp > 0);
  if (!u) return;
  u.target = null;
  u.routeWaypoints = null;
  u.finalDest = null;
  u.attackTargetId = null;
  u.orderDelaySec = 0;
  u.prepRemSec = 0;
  u.prepTotalSec = 0;
  u.prepStage = '';
  u.status = 'Dừng tại chỗ / Chốt giữ vị trí (HOLD POS)';
  u.order = 'Giữ nguyên vị trí hiện tại';
  SFX.ping();
  addC2Log(`[HOLD POS] ${u.callsign} đã dừng khẩn cấp và chốt giữ tại vị trí hiện tại.`);
  showToast(`${u.callsign}: Đã dừng khẩn cấp (HOLD POS)!`);
  renderAllUnitsOnMap();
}

function ctxAllFocusTarget(targetId) {
  hideContextMenu();
  const tgt = UNITS.find(u => u.id === targetId && u.hp > 0);
  if (!tgt) return;
  let count = 0;
  UNITS.forEach(u => {
    if (u.side !== 'hostile' && u.hp > 0 && canUnitEngage(u, tgt)) {
      u.attackTargetId = tgt.id;
      u.status = `Tập trung hỏa lực vào ${tgt.callsign}`;
      count++;
    }
  });
  SFX.alert();
  addC2Log(`[TẬP TRUNG HỎA LỰC] ${count} đơn vị Quân Ta đồng loạt khóa mục tiêu ${tgt.callsign}!`);
  showToast(`Đã lệnh ${count} đơn vị tập trung hỏa lực vào ${tgt.callsign}!`);
  renderAllUnitsOnMap();
}

// ==================== ĐO CỰ LY / LOS THỰC TẾ THEO SRTM DEM ====================
function toggleLosTool() {
  SIM.losMode = !SIM.losMode;
  SIM.losFirstPoint = null;
  if (!SIM.losMode) closeLosProfile();
  document.getElementById('btn-los-tool').classList.toggle('active', SIM.losMode);
  showToast(SIM.losMode ? 'Chế độ Đo cự ly / SRTM LOS: Nhấp 2 điểm trên bản đồ.' : 'Đã tắt công cụ Đo cự ly / LOS.');
}

function closeLosProfile() {
  document.getElementById('los-profile-panel').classList.remove('open');
  if (map && mapLoaded && map.getSource('los-line')) {
    map.getSource('los-line').setData({ type: 'FeatureCollection', features: [] });
  }
}

async function handleLosClick(latlng) {
  if (!SIM.losFirstPoint) {
    SIM.losFirstPoint = latlng;
    showToast('Đã chọn điểm đầu — nhấp điểm thứ hai để tính mặt cắt SRTM DEM & LOS.');
    return;
  }
  const p1 = SIM.losFirstPoint;
  const p2 = latlng;
  SIM.losFirstPoint = null;
  SIM.losMode = false;
  document.getElementById('btn-los-tool').classList.remove('active');

  try {
    const res = await fetch('/api/dem/los', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat1: p1.lat, lng1: p1.lng, h1: 25, lat2: p2.lat, lng2: p2.lng, h2: 25, radio: true, samples: 64 })
    }).then(r => r.json());

    const color = res.clear ? '#A7D15A' : '#EF4444';
    const features = [{
      type: 'Feature',
      properties: { color },
      geometry: { type: 'LineString', coordinates: [[p1.lng, p1.lat], [p2.lng, p2.lat]] }
    }];
    if (!res.clear && res.obstruction_point) {
      features.push({
        type: 'Feature',
        properties: { color: '#EF4444' },
        geometry: { type: 'Point', coordinates: [res.obstruction_point.lng, res.obstruction_point.lat] }
      });
    }
    if (map && mapLoaded && map.getSource('los-line')) {
      map.getSource('los-line').setData({ type: 'FeatureCollection', features });
    }

    renderLosProfileHUD(res);
    addC2Log(`[SRTM LOS] Cự ly ${res.distance_km} km • Đỉnh cao nhất ${res.max_terrain_m}m • Kết quả: ${res.clear ? 'THÔNG THOÁNG' : `BỊ NÚI CHE KHUẤT (+${res.max_obstruction_m}m tại ${res.obstruction_point.dist_km} km)`}.`);
  } catch (e) {
    showToast('Lỗi tính toán SRTM LOS: ' + e.message);
  }
}

function renderLosProfileHUD(res) {
  const panel = document.getElementById('los-profile-panel');
  const sum = document.getElementById('los-prof-summary');
  const svg = document.getElementById('los-prof-svg');
  const statusBadge = res.clear
    ? '<span class="text-[#A7D15A] font-bold">● LOS THÔNG THOÁNG</span>'
    : `<span class="text-red-400 font-bold">✕ BỊ CHE KHUẤT (+${res.max_obstruction_m}m)</span>`;
  sum.innerHTML = `
    <span>CỰ LY: <strong class="text-white">${res.distance_km} km</strong></span>
    <span>ĐỈNH CAO: <strong class="text-amber-300">${res.max_terrain_m}m</strong></span>
    ${statusBadge}
  `;

  const prof = res.profile || [];
  if (prof.length < 2) { panel.classList.add('open'); return; }
  const W = 360, H = 95, padL = 6, padR = 6, padT = 10, padB = 12;
  const maxH = Math.max(200, ...prof.map(p => Math.max(p.ground_m, p.ray_m))) * 1.12;
  const maxD = Math.max(0.1, res.distance_km);
  const sx = d => padL + (d / maxD) * (W - padL - padR);
  const sy = h => H - padB - (Math.max(0, h) / maxH) * (H - padT - padB);

  const groundPts = prof.map(p => `${sx(p.dist_km).toFixed(1)},${sy(p.ground_m).toFixed(1)}`).join(' ');
  const areaPts = `${sx(0).toFixed(1)},${H - padB} ${groundPts} ${sx(maxD).toFixed(1)},${H - padB}`;
  const rayPts = prof.map(p => `${sx(p.dist_km).toFixed(1)},${sy(p.ray_m).toFixed(1)}`).join(' ');
  const rayColor = res.clear ? '#A7D15A' : '#F87171';

  let peakMark = '';
  if (!res.clear && res.obstruction_point) {
    const ox = sx(res.obstruction_point.dist_km).toFixed(1);
    const oy = sy(res.obstruction_point.ground_m).toFixed(1);
    peakMark = `<circle cx="${ox}" cy="${oy}" r="3.5" fill="#EF4444" stroke="#FFF" stroke-width="1"/>`;
  }

  svg.innerHTML = `
    <line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" stroke="#23272F" stroke-width="1"/>
    <polygon points="${areaPts}" fill="rgba(148,185,79,0.22)" stroke="#94B94F" stroke-width="1.2"/>
    <polyline points="${rayPts}" fill="none" stroke="${rayColor}" stroke-width="1.5" stroke-dasharray="4 2"/>
    ${peakMark}
    <text x="8" y="12" fill="#94A3B8" font-size="8" font-family="monospace">MAX ${Math.round(maxH)}m</text>
    <text x="${W - 48}" y="${H - 2}" fill="#94A3B8" font-size="8" font-family="monospace">${res.distance_km}km</text>
  `;
  panel.classList.add('open');
}

function toggleLayer(name) {
  SIM.layers[name] = !SIM.layers[name];
  const btn = document.getElementById('btn-layer-' + name);
  if (btn) btn.classList.toggle('active', SIM.layers[name]);
  if (name === 'zones') renderControlZones();
  if (name === 'alife') renderALifeZones();
  if (name === 'roads') refreshRoadsAndBridges();
  renderAllUnitsOnMap();
}

function flyToTheater(th) {
  const views = {
    north:   [21.25, 106.55, 8],
    central: [16.12, 108.42, 9],
    south:   [10.82, 106.65, 8],
    sea:     [12.20, 110.20, 7]
  };
  if (views[th]) flyMapTo(views[th][0], views[th][1], views[th][2]);
}
