// STRATCOM LOGISTICS C2 — 11-mobile.js
// Touch-first navigation for iPhone 13 (390x844) & Honor Play (360x780).

let ACTIVE_MOBILE_DRAWER = 'map';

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
  updateMobileDockActive(SIM.activeView === 'map' ? 'map' : SIM.activeView);
}

function openMobileDrawer(tab) {
  if (tab === 'factories' || tab === 'logistics' || tab === 'personnel') {
    closeMobileDrawers();
    switchView(tab);
    updateMobileDockActive(tab);
    return;
  }
  if (tab === 'map') {
    closeMobileDrawers();
    if (SIM.activeView !== 'map') switchView('map');
    updateMobileDockActive('map');
    return;
  }
  if (tab === ACTIVE_MOBILE_DRAWER && SIM.activeView === 'map') {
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
  }
}

function updateMobileDockActive(tab) {
  document.querySelectorAll('#mobile-bottom-dock .mob-dock-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
}

function updateMobileMoveButton() {
  // Direct combat movement is disabled in Logistics C2 mode (NPC controls all combat units).
}

function initMobileTouchGestures() {
  window.addEventListener('resize', () => {
    if (map) setTimeout(() => map.resize(), 120);
  });
}

document.addEventListener('DOMContentLoaded', initMobileTouchGestures);
