// STRATCOM C2 Studio — 11-mobile.js
// Touch-first navigation & interactions for iPhone 13 (390x844) & Honor Play (360x780).

let ACTIVE_MOBILE_DRAWER = 'map';
let MOBILE_MOVE_MODE = false;

function isMobileViewport() {
  return window.innerWidth <= 900 || window.innerHeight <= 500;
}

function closeMobileDrawers() {
  ['left-sidebar', 'right-sidebar', 'bottom-control-deck'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.remove('mobile-open');
  });
  const ops = document.getElementById('mobile-ops-sheet');
  if (ops) ops.classList.remove('open');
  ACTIVE_MOBILE_DRAWER = 'map';
  updateMobileDockActive('map');
}

function openMobileDrawer(tab) {
  if (tab === 'map' || tab === ACTIVE_MOBILE_DRAWER) {
    closeMobileDrawers();
    return;
  }
  closeMobileDrawers();
  if (SIM.activeView !== 'map') switchView('map');
  ACTIVE_MOBILE_DRAWER = tab;
  updateMobileDockActive(tab);

  if (tab === 'orbat') {
    document.getElementById('left-sidebar')?.classList.add('mobile-open');
  } else if (tab === 'unit') {
    renderUnitInspector();
    document.getElementById('right-sidebar')?.classList.add('mobile-open');
  } else if (tab === 'ctrl') {
    document.getElementById('bottom-control-deck')?.classList.add('mobile-open');
  } else if (tab === 'ops') {
    document.getElementById('mobile-ops-sheet')?.classList.add('open');
  }
}

function updateMobileDockActive(tab) {
  document.querySelectorAll('#mobile-bottom-dock .mob-dock-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
}

function toggleMobileMoveMode(forceState) {
  const sel = UNITS.find(u => u.id === SIM.selectedUnitId && u.hp > 0 && (u.side !== 'hostile' || SIM.sandboxMode));
  if (!sel && forceState !== false) {
    showToast('Hãy chạm chọn một đơn vị trước khi di chuyển!');
    return;
  }
  MOBILE_MOVE_MODE = typeof forceState === 'boolean' ? forceState : !MOBILE_MOVE_MODE;
  const btn = document.getElementById('mobile-tap-move-btn');
  if (btn) {
    btn.classList.toggle('active', MOBILE_MOVE_MODE);
    btn.textContent = MOBILE_MOVE_MODE ? '✕ HỦY DI CHUYỂN' : `📍 DI CHUYỂN ${sel ? sel.callsign : ''}`;
  }
  const hud = document.getElementById('hud-mode-label');
  if (hud) hud.textContent = MOBILE_MOVE_MODE ? 'CHẠM ĐỂ DI CHUYỂN' : 'TRACK';
  if (MOBILE_MOVE_MODE) {
    closeMobileDrawers();
    showToast(`Chạm lên bất kỳ điểm nào trên bản đồ để điều ${sel.callsign} cơ động!`);
  }
}

function updateMobileMoveButton() {
  const btn = document.getElementById('mobile-tap-move-btn');
  if (!btn) return;
  const sel = UNITS.find(u => u.id === SIM.selectedUnitId && u.hp > 0 && (u.side !== 'hostile' || SIM.sandboxMode));
  if (sel && isMobileViewport()) {
    btn.classList.add('visible');
    if (!MOBILE_MOVE_MODE) btn.textContent = `📍 DI CHUYỂN ${sel.callsign}`;
  } else {
    btn.classList.remove('visible');
    MOBILE_MOVE_MODE = false;
    btn.classList.remove('active');
  }
}

// Long-press (450ms) on MapLibre canvas opens the exact same CO2 tactical context menu on touch screens
function initMobileTouchGestures() {
  const mapEl = document.getElementById('map');
  if (!mapEl) return;
  let pressTimer = null;
  let startX = 0, startY = 0;

  mapEl.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) {
      clearTimeout(pressTimer);
      return;
    }
    const t = e.touches[0];
    startX = t.clientX;
    startY = t.clientY;
    clearTimeout(pressTimer);
    pressTimer = setTimeout(() => {
      if (!map) return;
      const rect = mapEl.getBoundingClientRect();
      const lngLat = map.unproject([startX - rect.left, startY - rect.top]);
      openMapContextMenu(startX, startY, { lat: lngLat.lat, lng: lngLat.lng }, null, null);
    }, 460);
  }, { passive: true });

  mapEl.addEventListener('touchmove', (e) => {
    if (!pressTimer || e.touches.length !== 1) return;
    const t = e.touches[0];
    if (Math.hypot(t.clientX - startX, t.clientY - startY) > 12) {
      clearTimeout(pressTimer);
      pressTimer = null;
    }
  }, { passive: true });

  mapEl.addEventListener('touchend', () => { clearTimeout(pressTimer); pressTimer = null; }, { passive: true });
  mapEl.addEventListener('touchcancel', () => { clearTimeout(pressTimer); pressTimer = null; }, { passive: true });

  window.addEventListener('resize', () => {
    updateMobileMoveButton();
    if (map) setTimeout(() => map.resize(), 120);
  });
}

document.addEventListener('DOMContentLoaded', initMobileTouchGestures);
