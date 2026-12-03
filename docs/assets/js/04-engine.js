// STRATCOM C2 Studio — 04-engine.js
// Classic script (not a module): all files share one global scope and load in numeric order.
// Top-level code must only *declare* things; cross-file calls happen later (events / window.onload).

// ==================== ĐỘNG CƠ MÔ PHỎNG THỜI GIAN THỰC 1:1 ====================
let lastFrameMs = performance.now();
let uiTickAccum = 0;

function simLoop(now) {
  const realDtSec = Math.min(0.2, (now - lastFrameMs) / 1000);
  lastFrameMs = now;

  if (SIM.speed > 0 && !SIM.campaignEnded) {
    const dtSec = realDtSec * SIM.speed;
    SIM.timeMs += dtSec * 1000;

    updateUnitsMotionAndPrep(dtSec);
    updateProjectiles(dtSec);
    updateShipments(dtSec);

    uiTickAccum += realDtSec;
    if (uiTickAccum >= 0.45) {
      uiTickAccum = 0;
      runWeatherEngine(dtSec);
      runSensorAndCombatEngine(dtSec);
      runZoneControlEngine();
      if (SIM.zombieMode) runZombieEngine(dtSec);
      runHQCommanderAI(dtSec);
      runUnitTacticalAutonomy(dtSec);
      if (!SIM.zombieMode) runEnemyInfrastructureAI(dtSec);
      checkALifeMilitiaMobilization();
      runBudgetAndHQAutomation(dtSec);
      evaluateCampaignObjectives();
      renderAllUnitsOnMap();
    } else {
      syncUnitMarkerPositions();
    }
  }

  updateClockDisplay();
  requestAnimationFrame(simLoop);
}

function updateUnitsMotionAndPrep(dtSec) {
  let needsRefresh = false;
  const wx = getCurrentWeather();

  UNITS.forEach(u => {
    if (u.hp <= 0) return;

    // 1. Giảm Order Delay
    if (u.orderDelaySec > 0) {
      u.orderDelaySec = Math.max(0, u.orderDelaySec - dtSec);
      if (u.orderDelaySec === 0) needsRefresh = true;
      return;
    }

    // 2. Giảm thời gian chuẩn bị (Prep Time chịu ảnh hưởng thời tiết)
    if (u.prepRemSec > 0) {
      u.prepRemSec = Math.max(0, u.prepRemSec - (dtSec / wx.prepMult));
      if (u.prepRemSec === 0) {
        u.status = 'Đang thực thi nhiệm vụ';
        addC2Log(`[TRIỂN KHAI] ${u.callsign} hoàn tất chuẩn bị và bắt đầu cơ động.`);
        needsRefresh = true;
      }
      return;
    }

    // 3. Không quân tự động RTB về sân bay gần nhất khi cạn dầu / đạn
    if (u.side === 'friendly' && u.domain === 'air' && !u._rtb && (u.fuelPct < 24 || u.ammoPct < 12)) {
      const base = findNearestBase(u.lat, u.lng, 'air');
      u._rtb = true;
      u.attackTargetId = null;
      u.target = base ? { lat: base.lat, lng: base.lng } : { lat: u.homeLat, lng: u.homeLng };
      u.order = `RTB khẩn cấp về ${base ? base.code : 'căn cứ'} để tiếp dầu & nạp tên lửa`;
      u.status = 'Đang quay về sân bay (RTB)';
      addC2Log(`[RTB] ${u.callsign} cạn nhiên liệu/vũ khí — tự động quay về ${base ? base.name : 'căn cứ'}.`);
    }

    // 4. Tiêu hao hậu cần theo thời gian thực (tăng khi thời tiết xấu)
    const dtHrs = dtSec / 3600;
    const fuelBurn = (u.domain === 'air' ? 18.5 : (u.domain === 'land' && u.target ? 2.4 : 0.7)) * wx.fuelMult;
    u.fuelPct = Math.max(0, u.fuelPct - fuelBurn * dtHrs);
    u.foodPct = Math.max(0, u.foodPct - 0.35 * wx.fuelMult * dtHrs);

    // 5. Di chuyển trắc địa theo tốc độ thực tế (ảnh hưởng theo binh chủng & thời tiết)
    if (u.target) {
      const distKm = haversineKm(u.lat, u.lng, u.target.lat, u.target.lng);
      const domainWxMult = u.domain === 'air' ? wx.airSpd : (u.domain === 'sea' ? wx.seaSpd : (u.domain === 'sub' ? 0.96 : wx.landSpd));
      const effSpeed = (u.fuelPct <= 5 ? u.speedKmh * 0.35 : u.speedKmh) * domainWxMult;
      const stepKm = effSpeed * dtHrs;

      if (distKm <= Math.max(0.15, stepKm)) {
        u.lat = u.target.lat;
        u.lng = u.target.lng;
        if (Array.isArray(u.routeWaypoints) && u.routeWaypoints.length > 1) {
          u.routeWaypoints.shift();
          u.target = { lat: u.routeWaypoints[0][0], lng: u.routeWaypoints[0][1] };
          needsRefresh = true;
          return;
        }
        u.routeWaypoints = null;
        u.finalDest = null;
        u.target = null;

        if (u.code === 'SUP' && u.supplyMission) {
          if (u.supplyMission.stage === 'TO_UNIT') {
            const rec = UNITS.find(x => x.id === u.supplyMission.targetUnitId && x.hp > 0);
            if (rec) {
              rec.ammoPct = Math.min(100, rec.ammoPct + 30);
              rec.fuelPct = Math.min(100, rec.fuelPct + 35);
              rec.foodPct = Math.min(100, rec.foodPct + 35);
              rec.medPct = Math.min(100, rec.medPct + 30);

              // Sửa chữa khí tài & hồi phục HP thực địa cho đơn vị bị hư hại
              let repairMsg = '';
              if (rec.hp < 100) {
                const medWh = WAREHOUSE.find(w => w.code === 'LOG-MED');
                if (medWh && medWh.stock > 0) medWh.stock -= 1;
                const oldHp = rec.hp;
                rec.hp = Math.min(100, rec.hp + 25);
                repairMsg = ` & sửa chữa hồi phục +${rec.hp - oldHp}% HP (hiện ${rec.hp}%)`;
              }
              addC2Log(`[TIẾP VẬN & SỬA CHỮA] ${u.callsign} đã tiếp liệu cho ${rec.callsign}${repairMsg}.`);
              showToast(`${u.callsign} hoàn tất tiếp vận${repairMsg ? ' & sửa chữa HP' : ''} cho ${rec.callsign}!`);
            }
            u.supplyMission.stage = 'RETURN';
            assignLandRoute(u, u.homeLat, u.homeLng);
            u.order = 'Hoàn tất giao hàng — Quay về Tổng kho Hòa Khánh';
            u.status = 'Đang quay về Tổng kho';
          } else {
            u.supplyMission = null;
            u.fuelPct = 100;
            u.hp = Math.min(100, u.hp + 20);
            u.order = 'Trực tiếp vận cơ động tuyến sau tại Tổng kho';
            u.status = 'Sẵn sàng tiếp vận';
            addC2Log(`[HẬU CẦN] ${u.callsign} đã quay về Tổng kho an toàn, sẵn sàng chuyến tiếp vận mới.`);
          }
        } else if (u._rtb) {
          u._rtb = false;
          u.fuelPct = 100;
          u.ammoPct = 100;
          const repaired = Math.min(100, u.hp + 35) - u.hp;
          u.hp = Math.min(100, u.hp + 35);
          u.prepTotalSec = 420;
          u.prepRemSec = 420;
          u.prepStage = 'Tiếp dầu Jet A-1, treo tên lửa & bảo dưỡng kỹ thuật tại sân bay';
          addC2Log(`[TIẾP LIỆU & BẢO DƯỠNG] ${u.callsign} đã hạ cánh an toàn, nạp đầy vũ khí/nhiên liệu${repaired > 0 ? ' và sửa chữa +' + repaired + '% HP' : ''}.`);
        } else {
          u.status = 'Đã chiếm lĩnh vị trí / Trực chiến';
          if (u.side === 'hostile' && !SIM.sandboxMode) {
            u.target = pickValidEnemyTarget(u);
          }
        }
        needsRefresh = true;
      } else {
        const ratio = stepKm / distKm;
        let nextLat = u.lat + (u.target.lat - u.lat) * ratio;
        let nextLng = u.lng + (u.target.lng - u.lng) * ratio;

        // Chống tuyệt đối tàu chiến / tàu ngầm chạy cắt qua bán đảo hoặc đất liền!
        if ((u.domain === 'sea' || u.domain === 'sub') && !isPointAtSea(nextLat, nextLng)) {
          const dLat = nextLat - u.lat;
          const dLng = nextLng - u.lng;
          let steered = false;
          for (const deg of [35, -35, 70, -70, 105, -105]) {
            const rad = deg * Math.PI / 180;
            const cLat = u.lat + (dLat * Math.cos(rad) - dLng * Math.sin(rad));
            const cLng = u.lng + (dLat * Math.sin(rad) + dLng * Math.cos(rad));
            if (isPointAtSea(cLat, cLng)) {
              nextLat = cLat;
              nextLng = cLng;
              steered = true;
              break;
            }
          }
          if (!steered) {
            const safe = clampPointToSea(u.lat, u.lng);
            nextLat = safe.lat;
            nextLng = safe.lng;
            u.target = null;
            u.status = 'Đã dừng ngoài khơi tránh cạn bờ';
          }
        }
        u.lat = nextLat;
        u.lng = nextLng;
      }
    }
  });

  if (needsRefresh) renderAllUnitsOnMap();
}

function canUnitEngage(attacker, target) {
  if (attacker.code === 'SUP') return false;
  if (attacker.code === 'SAM') return target.domain === 'air';
  if (attacker.domain === 'sub') {
    if (target.domain === 'land') return attacker.depthLayer !== 'DEEP'; // Lặn sâu -180m không phóng được KALIBR vào bờ
    return target.domain === 'sea' || target.domain === 'sub';
  }
  if (attacker.domain === 'sea') {
    if (target.domain === 'sub' && target.depthLayer === 'DEEP') {
      // Tàu nổi không thể dùng tên lửa chống hạm bắn tàu ngầm lặn sâu -> chỉ bắn Ngư lôi ASW trong tầm <= 28km
      return haversineKm(attacker.lat, attacker.lng, target.lat, target.lng) <= 28;
    }
    return target.domain !== 'land' || attacker.weaponRangeKm >= 80;
  }
  if (attacker.domain === 'air') {
    if (target.domain === 'sub' && target.depthLayer === 'DEEP') return false; // Máy bay tiêm kích không đánh tàu ngầm lặn sâu -180m
    return true;
  }
  return target.domain === 'land';
}

function runSensorAndCombatEngine(dtSec) {
  const friendlies = UNITS.filter(u => u.side !== 'hostile' && u.hp > 0);
  const hostiles = UNITS.filter(u => u.side === 'hostile' && u.hp > 0);
  const wx = getCurrentWeather();

  // 1. Cảm biến phát hiện mục tiêu (FoW chịu ảnh hưởng thời tiết + CHE KHUẤT ĐỊA HÌNH SRTM DEM)
  const losPairs = [];
  hostiles.forEach(h => {
    if (h.detected) return;
    for (const f of friendlies) {
      // Tàu ngầm lặn sâu (-180m) chỉ bị phát hiện bởi Sonar tàu nổi/tàu ngầm trong cự ly <= 28km
      if (h.domain === 'sub' && h.depthLayer === 'DEEP') {
        if ((f.domain === 'sea' || f.domain === 'sub') && haversineKm(f.lat, f.lng, h.lat, h.lng) <= 28) {
          h.detected = true;
          SFX.ping();
          addC2Log(`[SONAR CHỐNG NGẦM] ${f.callsign} phát hiện tàu ngầm địch ${h.callsign} ở độ sâu -180m!`);
          break;
        }
        continue;
      }
      const jamPenalty = isUnitJammed(f) ? 0.55 : 1.0;
      const altSigMult = (h.domain === 'air' && h.altLayer === 'NOE') ? 0.58 : ((h.domain === 'air' && h.altLayer === 'HIGH') ? 1.2 : 1.0);
      const effRad = (f.emcon === 'PASSIVE' ? f.radarKm * 0.45 : f.radarKm) * wx.radarMult * jamPenalty * altSigMult;
      if (haversineKm(f.lat, f.lng, h.lat, h.lng) <= effRad) {
        losPairs.push({
          id: `${f.id}|${h.id}`,
          f, h,
          lat1: f.lat, lng1: f.lng, h1: getUnitAltitudeM(f),
          lat2: h.lat, lng2: h.lng, h2: getUnitAltitudeM(h)
        });
        break;
      }
    }
  });
  if (losPairs.length > 0 && !SIM._losCheckBusy) {
    SIM._losCheckBusy = true;
    fetch('/api/dem/batch-los', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pairs: losPairs.map(p => ({ id: p.id, lat1: p.lat1, lng1: p.lng1, h1: p.h1, lat2: p.lat2, lng2: p.lng2, h2: p.h2 }))
      })
    })
      .then(r => r.json())
      .then(d => {
        (d.results || []).forEach(r => {
          const pair = losPairs.find(p => p.id === r.id);
          if (!pair || pair.h.detected) return;
          if (r.clear) {
            pair.h.detected = true;
            SFX.ping();
            addC2Log(`[RADAR SRTM] ${pair.f.callsign} phát hiện mục tiêu địch ${pair.h.callsign} (${pair.h.code}) — LOS thông thoáng!`);
            renderAllUnitsOnMap();
          } else if (!pair.h._maskedLogged) {
            pair.h._maskedLogged = true;
            addC2Log(`[CHE KHUẤT ĐỊA HÌNH] Sóng Radar ${pair.f.callsign} bị dãy núi cao ${Math.round(r.max_terrain_m)}m che khuất mục tiêu ẩn nấp!`);
          }
        });
      })
      .catch(() => {})
      .finally(() => { SIM._losCheckBusy = false; });
  }

  // 2. Tự động khai hỏa khi lọt tầm bắn
  UNITS.forEach(u => {
    if (u.hp <= 0 || u.isZombie || u.prepRemSec > 0 || u.ammoPct <= 1 || u.roe === 'HOLD' || u.code === 'SUP') return;
    if (u.fireCooldownSec > 0) {
      u.fireCooldownSec = Math.max(0, u.fireCooldownSec - Math.max(5, dtSec));
      return;
    }

    const enemies = u.side === 'hostile' ? friendlies : hostiles.filter(h => h.detected);
    let tgt = u.attackTargetId ? enemies.find(e => e.id === u.attackTargetId) : null;

    if (!tgt && u.roe === 'FREE') {
      tgt = enemies.find(e => canUnitEngage(u, e) && haversineKm(u.lat, u.lng, e.lat, e.lng) <= u.weaponRangeKm);
    }
    if (!tgt) return;
    if (!canUnitEngage(u, tgt)) return;

    const dist = haversineKm(u.lat, u.lng, tgt.lat, tgt.lng);
    if (dist > u.weaponRangeKm) return;

    // Khai hỏa (Độ chính xác & sát thương chịu ảnh hưởng thời tiết, tên lửa bay đúng tốc độ thực tế theo khoảng cách)
    u.fireCooldownSec = u.code === 'SAM' ? 28 : 40;
    u.ammoPct = Math.max(0, +(u.ammoPct - (u.code === 'SAM' ? 8 : 5)).toFixed(1));
    const mslLabel = getWeaponLabelForUnit(u, tgt);
    const cmdAccBonus = u.commander ? (0.85 + (u.commander.competence / 100) * 0.28) : 1.0;
    const ewAccMult = (isUnitJammed(u) || isUnitJammed(tgt)) ? 0.62 : 1.0;
    const vetAccBonus = 1.0 + (u.veteranBonus || 0);
    const willHit = Math.random() <= Math.min(0.98, wx.accMult * cmdAccBonus * ewAccMult * vetAccBonus);
    const baseDmg = (u.code === 'SAM' ? 38 : 22) + Math.floor(Math.random() * 18);
    const dmg = Math.max(8, Math.round(baseDmg * wx.accMult));

    launchProjectile(u, tgt, {
      label: mslLabel,
      willHit,
      dmg,
      weatherName: wx.name
    });
  });
}

function recordCombatCasualties(attacker, victim, destroyed) {
  if (victim.side === 'hostile') {
    const kia = (destroyed ? 18 : 4) + Math.floor(Math.random() * 8);
    const wia = (destroyed ? 12 : 6) + Math.floor(Math.random() * 8);
    SIM.losses.enemyKia += kia;
    SIM.losses.enemyWia += wia;
    if (destroyed) {
      SIM.losses.enemyVeh += 1;
      // Sinh chiến lợi phẩm
      const doc = Object.values(NATION_DOCTRINES).find(d => d.name === SIM.enemyNation) || NATION_DOCTRINES.DRAGON;
      const lootName = doc.lootPool[Math.floor(Math.random() * doc.lootPool.length)];
      SIM.lootItems.unshift({
        id: 'LT-' + Date.now().toString().slice(-4) + Math.floor(Math.random() * 9),
        name: lootName,
        source: victim.callsign,
        qty: 1 + Math.floor(Math.random() * 3),
        claimed: false
      });
      flashLossCell('loss-cell-loot');
    }
    SIM.losses.enemyLogs.unshift({
      time: formatSimTime(SIM.timeMs),
      target: victim.callsign,
      detail: `Bị ${attacker.callsign} đánh trúng (+${kia} KIA, +${wia} WIA${destroyed ? ', tiêu diệt hoàn toàn' : ''})`
    });
    flashLossCell('loss-cell-enemy');
  } else {
    // Ánh xạ & lưu bền vững thương vong thực tế theo hoàn cảnh trận đánh vào CSDL SQLite
    const casCount = destroyed
      ? (victim.domain === 'sea' || victim.domain === 'sub' ? 35 : (victim.domain === 'air' ? 2 : 24))
      : (victim.domain === 'sea' || victim.domain === 'sub' ? 6 : 3);
    const atkDistKm = (attacker && typeof attacker.lat === 'number')
      ? haversineKm(attacker.lat, attacker.lng, victim.lat, victim.lng)
      : 45;
    fetch('/api/soldiers/casualty', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        unit_id: victim.id,
        unit_name: victim.name,
        count: casCount,
        sim_time: formatSimTime(SIM.timeMs),
        coords: `${victim.lat.toFixed(3)}N, ${victim.lng.toFixed(3)}E`,
        agent: `Hỏa lực từ ${attacker.callsign}`,
        destroyed: !!destroyed,
        domain: victim.domain || 'land',
        attacker_dist_km: atkDistKm,
        sub_deep: victim.domain === 'sub' && victim.depthLayer === 'DEEP'
      })
    })
      .then(r => r.json())
      .then(res => {
        SIM.losses.milKia += (res.kia || 0);
        SIM.losses.milHeavy += (res.heavy || 0);
        SIM.losses.milLight += (res.light || 0);
        SOLDIER_PAGE_CACHE = {};
        updateLossStripUI();
        if (destroyed) {
          addC2Log(
            `[BÁO CÁO TỔN THẤT ${victim.callsign}] Tỷ lệ sống sót ${res.survival_pct}%: ` +
            `${res.kia} Hy sinh • ${res.heavy + res.light} Bị thương • ${res.dispersed} Tan rã rút về tuyến sau • ${res.pow} Tù binh (POW).`
          );
        }
        if (SIM.activeView === 'personnel') {
          applyPersonnelFilters();
          if (CURRENT_SHEET === 'summary') renderSummarySheet();
        }
      })
      .catch(() => {});
    flashLossCell('loss-cell-mil');

    if (destroyed || Math.random() < 0.4) {
      if (victim.domain === 'air') SIM.losses.vehAir++;
      else if (victim.domain === 'sea' || victim.domain === 'sub') SIM.losses.vehSea++;
      else SIM.losses.vehLand++;
      SIM.losses.vehLogs.unshift({
        time: formatSimTime(SIM.timeMs),
        unit: victim.callsign,
        detail: `${destroyed ? 'Mất hoàn toàn' : 'Hư hại nặng khí tài'} do hỏa lực từ ${attacker.callsign}`
      });
      flashLossCell('loss-cell-veh');
    }
  }
}

function runZoneControlEngine() {
  let changed = false;
  CONTROL_ZONES.forEach(cz => {
    const avgLat = cz.coords.reduce((s, p) => s + p[0], 0) / cz.coords.length;
    const avgLng = cz.coords.reduce((s, p) => s + p[1], 0) / cz.coords.length;
    const fNear = UNITS.filter(u => u.side !== 'hostile' && u.hp > 0 && haversineKm(u.lat, u.lng, avgLat, avgLng) < 42).length;
    const hNear = UNITS.filter(u => u.side === 'hostile' && u.hp > 0 && haversineKm(u.lat, u.lng, avgLat, avgLng) < 42).length;
    if (hNear > fNear) {
      cz.controlPct = Math.max(0, cz.controlPct - 1.5);
      changed = true;
    } else if (fNear > hNear && cz.controlPct < 100) {
      cz.controlPct = Math.min(100, cz.controlPct + 0.8);
      changed = true;
    }
  });
  if (changed) renderControlZones();
}

function checkALifeMilitiaMobilization() {
  const hostiles = UNITS.filter(u => u.side === 'hostile' && u.hp > 0);
  ALIFE_ZONES.forEach(az => {
    if (az.mobilized) return;
    const nearHostile = hostiles.find(h => haversineKm(az.lat, az.lng, h.lat, h.lng) <= az.radiusKm + 14);
    if (nearHostile) {
      az.mobilized = true;
      const mId = 'u-dq-' + az.id + '-' + Date.now().toString().slice(-3);
      UNITS.push({
        id: mId, name: az.militiaName, callsign: az.militiaCode,
        side: 'militia', domain: az.domain, code: az.domain === 'sea' ? 'MLT-S' : 'MLT',
        lat: az.lat, lng: az.lng, homeLat: az.lat, homeLng: az.lng,
        speedKmh: az.domain === 'sea' ? 28 : 14, altText: az.domain === 'sea' ? '[SURF]' : '',
        radarKm: 28, weaponRangeKm: 18, roe: 'FREE', emcon: 'PASSIVE', hp: 100, fireCooldownSec: 0,
        status: 'Huy động nhanh tại chỗ', order: `Chốt chặn bảo vệ ${az.name}`,
        target: null, attackTargetId: nearHostile.id, orderDelaySec: 0, prepTotalSec: 300, prepRemSec: 300,
        prepStage: 'Nhận vũ khí tại Ban CHQS địa phương (5 phút)',
        ammoPct: 85, fuelPct: 90, foodPct: 90, medPct: 85, burnRate: 'Thấp (0.7%/h)',
        equipment: ['Súng trường STV / AK', 'Vũ khí chống tăng tại chỗ', 'Tổ trinh sát địa phương']
      });

      // Bổ sung 45 chiến sĩ DQTV vào Sổ Nhân sự [PER]
      // Quân số DQTV được quản lý bền vững trong SQLite
      renderALifeZones();          renderALifeZones();
      SFX.alert();
      addC2Log(`[DQTV] Địch áp sát ${az.name} — Tự động huy động ${az.militiaName} (${az.militiaCode}, +45 chiến sĩ)!`);
      showToast(`Huy động khẩn cấp: ${az.militiaName}!`);
    }
  });
}

function updateShipments(dtSec) {
  let arrived = false;
  const wx = getCurrentWeather();
  for (let i = SIM.shipments.length - 1; i >= 0; i--) {
    const s = SIM.shipments[i];
    s.etaSec = Math.max(0, s.etaSec - dtSec * wx.supplyMult);
    if (s.etaSec === 0) {
      const wh = WAREHOUSE.find(w => w.code === s.code);
      if (wh) wh.stock += s.qty;
      addC2Log(`[NHẬP KHO] Lô ${s.id} (+${s.qty} ${s.name}) đã cập Tổng kho an toàn.`);
      SIM.shipments.splice(i, 1);
      arrived = true;
    }
  }
  if (arrived && SIM.activeView === 'logistics') renderLogisticsTable();
  else if (SIM.activeView === 'logistics') renderShipmentList();
}

function runBudgetAndHQAutomation(dtSec) {
  // Cộng Ngân sách Quốc phòng mỗi 6 giờ mô phỏng theo % vùng kiểm soát
  SIM.budgetAccrualTimerSec += dtSec;
  if (SIM.budgetAccrualTimerSec >= 21600) {
    SIM.budgetAccrualTimerSec = 0;
    const avgCtrl = CONTROL_ZONES.reduce((a, b) => a + b.controlPct, 0) / Math.max(1, CONTROL_ZONES.length);
    const income = Math.round(350 * (avgCtrl / 100));
    SIM.budgetB = +(SIM.budgetB + income).toFixed(1);
    addC2Log(`[NGÂN SÁCH] Giải ngân bổ sung +${income} tỷ VNĐ theo tỷ lệ kiểm soát địa bàn (${Math.round(avgCtrl)}%).`);
    updateLossStripUI();
  }

  // HQ tự động gửi công điện chi viện nếu có đơn vị cạn đạn/dầu dưới 35%
  SIM.hqCheckTimerSec += dtSec;
  if (SIM.hqCheckTimerSec >= 1800) {
    SIM.hqCheckTimerSec = 0;
    const lowUnit = UNITS.find(u => u.side === 'friendly' && u.hp > 0 && (u.ammoPct < 35 || u.fuelPct < 35));
    if (lowUnit && SIM.hqRequests.length < 3) {
      SIM.hqRequests.push({
        id: 'REQ-' + String(Math.floor(10 + Math.random() * 89)),
        from: `HQ-305 (Yêu cầu cho ${lowUnit.callsign})`,
        title: `Bổ sung khẩn cấp hậu cần cho ${lowUnit.callsign}`,
        reason: `Đơn vị đang cạn dự trữ (Đạn ${Math.round(lowUnit.ammoPct)}% / Dầu ${Math.round(lowUnit.fuelPct)}%).`,
        items: [
          { code: 'LOG-FUEL', name: 'Bồn nhiên liệu Quân sự (10.000L)', reqQty: 4, approvedQty: 4 },
          { code: 'LOG-MED', name: 'Cơ số Vật tư Quân y & Sửa chữa', reqQty: 4, approvedQty: 4 }
        ]
      });
      document.getElementById('hq-req-count').textContent = SIM.hqRequests.length;
      SFX.alert();
      addC2Log(`[CÔNG ĐIỆN HQ] HQ-305 gửi yêu cầu chi viện khẩn cho ${lowUnit.callsign}.`);
    }
  }
}
