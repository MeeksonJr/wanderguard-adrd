import { SimulationEngine, SCENARIOS } from './simulation.js';
import { Scene3D } from './scene3d.js';
import { Editor2D } from './editor2d.js';
import { AudioFeedback } from './audio.js';

// 1. Register Offline PWA Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// 2. Initialize Core Modules
const sim = new SimulationEngine({
  onCaregiverNotification: (entry) => handleCaregiverNotification(entry),
});
const audio = new AudioFeedback();
const canvasContainer = document.getElementById('canvas-container');
const builderCanvas = document.getElementById('builder-canvas');

const scene3d = new Scene3D(canvasContainer, sim, {
  onDoorToggled: () => renderDoorButtons(),
  onCustomZoneAdded: () => {
    if (window.innerWidth <= 820) {
      setDrawMode(false);
    }
  },
});

const editor2d = new Editor2D(builderCanvas, sim, {
  onBlueprintChanged: (selected) => updateSelectionSubbar(selected),
});

// 3. DOM Elements
const statusPill = document.getElementById('status-pill');
const statusPillText = document.getElementById('status-pill-text');
const btnMode3D = document.getElementById('btn-mode-3d');
const btnMode2D = document.getElementById('btn-mode-2d');
const btnModeBuilder = document.getElementById('btn-mode-builder');
const btnTogglePanel = document.getElementById('btn-toggle-panel');
const btnClosePanel = document.getElementById('btn-close-panel');
const btnReopenPanel = document.getElementById('btn-reopen-panel');
const reopenPanelLabel = document.getElementById('reopen-panel-label');
const btnAudioToggle = document.getElementById('btn-audio-toggle');
const btnInstallApp = document.getElementById('btn-install-app');

const simControlsDock = document.getElementById('sim-controls-dock');
const triageDrawer = document.getElementById('triage-drawer');
const builderOverlay = document.getElementById('builder-overlay');

const btnDrawZone = document.getElementById('btn-draw-zone');
const btnClearZones = document.getElementById('btn-clear-zones');
const btnExitDraw = document.getElementById('btn-exit-draw');
const drawBanner = document.getElementById('draw-banner');
const btnToggleEntropy = document.getElementById('btn-toggle-entropy');
const btnToggleRF = document.getElementById('btn-toggle-rf');
const btnToggleSundown = document.getElementById('btn-toggle-sundown');

const drawerHandle = document.getElementById('drawer-handle');
const drawerSummaryLine = document.getElementById('drawer-summary-line');

const ttrValue = document.getElementById('ttr-value');
const riskScoreVal = document.getElementById('risk-score-val');
const riskBarFill = document.getElementById('risk-bar-fill');
const valStrideCv = document.getElementById('val-stride-cv');
const valRmsJerk = document.getElementById('val-rms-jerk');
const valEntropy = document.getElementById('val-entropy');
const valVelocity = document.getElementById('val-velocity');
const valLegacyAlarms = document.getElementById('val-legacy-alarms');
const valOurAlarms = document.getElementById('val-our-alarms');
const llmTierBadge = document.getElementById('llm-tier-badge');
const llmSummary = document.getElementById('llm-summary');
const llmScript = document.getElementById('llm-script');
const llmJsonPre = document.getElementById('llm-json-pre');
const stepTier1 = document.getElementById('step-tier1');
const stepTier2 = document.getElementById('step-tier2');
const stepTier3 = document.getElementById('step-tier3');

const btnTriggerRedirect = document.getElementById('btn-trigger-redirect');
const btnIntercept = document.getElementById('btn-intercept');
const scenarioButtonsEl = document.getElementById('scenario-buttons');
const doorButtonsEl = document.getElementById('door-buttons');

// Room-Exit, Caregiver Notification & Sensor Log Elements
const caregiverToast = document.getElementById('caregiver-toast');
const toastBadge = document.getElementById('toast-badge');
const toastTime = document.getElementById('toast-time');
const toastTitle = document.getElementById('toast-title');
const toastDetail = document.getElementById('toast-detail');
const btnDismissToast = document.getElementById('btn-dismiss-toast');
const btnToastTriage = document.getElementById('btn-toast-triage');
const btnToastRedirect = document.getElementById('btn-toast-redirect');

const btnEnablePush = document.getElementById('btn-enable-push');
const valCurrentRoom = document.getElementById('val-current-room');
const badgeLocationSharing = document.getElementById('badge-location-sharing');
const valLiveCoords = document.getElementById('val-live-coords');
const btnSimDoorTest = document.getElementById('btn-sim-door-test');
const sensorFeedList = document.getElementById('sensor-feed-list');

// Builder Controls
const selectPreset = document.getElementById('select-preset');
const inputTraceFile = document.getElementById('input-trace-file');
const traceControls = document.getElementById('trace-controls');
const rangeTraceOpacity = document.getElementById('range-trace-opacity');
const rangeTraceScale = document.getElementById('range-trace-scale');
const btnClearTrace = document.getElementById('btn-clear-trace');
const btnExportJson = document.getElementById('btn-export-json');
const inputImportJson = document.getElementById('input-import-json');
const btnConvert3D = document.getElementById('btn-convert-3d');

const builderSubbar = document.getElementById('builder-subbar');
const subbarRoom = document.getElementById('subbar-room');
const inputRoomName = document.getElementById('input-room-name');
const subbarFurniture = document.getElementById('subbar-furniture');
const subbarSelection = document.getElementById('subbar-selection');
const selectedLabel = document.getElementById('selected-label');
const btnRotateSelected = document.getElementById('btn-rotate-selected');
const btnDoorStateSelected = document.getElementById('btn-door-state-selected');
const btnDeleteSelected = document.getElementById('btn-delete-selected');
const btnFit2D = document.getElementById('btn-fit-2d');

// Install Modal
const installModal = document.getElementById('install-modal');
const btnCloseModal = document.getElementById('btn-close-modal');
const installPromptSection = document.getElementById('install-prompt-section');
const btnNativeInstall = document.getElementById('btn-native-install');
let deferredInstallPrompt = null;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  installPromptSection.classList.remove('hidden');
});

btnInstallApp.addEventListener('click', async () => {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    const result = await deferredInstallPrompt.userChoice;
    if (result.outcome === 'accepted') deferredInstallPrompt = null;
  } else {
    installModal.classList.remove('hidden');
  }
});

btnNativeInstall.addEventListener('click', async () => {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    deferredInstallPrompt = null;
    installModal.classList.add('hidden');
  }
});

btnCloseModal.addEventListener('click', () => installModal.classList.add('hidden'));
installModal.addEventListener('click', (e) => {
  if (e.target === installModal) installModal.classList.add('hidden');
});

// 4. App View Mode Switcher ('3D' | '2D' | 'BUILDER') & Collapsible Triage Panel
let activeAppMode = '3D';
let panelOpen = true;

function setPanelOpen(open) {
  panelOpen = open;
  triageDrawer.classList.toggle('panel-closed', !open);
  simControlsDock.classList.toggle('panel-closed-dock', !open);
  btnTogglePanel.classList.toggle('active', open);
  btnTogglePanel.textContent = open ? 'Hide Triage' : 'Open Triage';
  btnReopenPanel.classList.toggle('hidden', open || activeAppMode === 'BUILDER');
}

btnTogglePanel.addEventListener('click', () => setPanelOpen(!panelOpen));
btnClosePanel.addEventListener('click', () => setPanelOpen(false));
btnReopenPanel.addEventListener('click', () => setPanelOpen(true));

function setAppMode(mode) {
  const wasBuilder = activeAppMode === 'BUILDER';
  activeAppMode = mode;

  btnMode3D.classList.toggle('active', mode === '3D');
  btnMode2D.classList.toggle('active', mode === '2D');
  btnModeBuilder.classList.toggle('active', mode === 'BUILDER');

  if (mode === 'BUILDER') {
    sim.paused = true;
    setDrawMode(false);
    simControlsDock.classList.add('hidden');
    triageDrawer.classList.add('hidden');
    btnReopenPanel.classList.add('hidden');
    btnTogglePanel.classList.add('hidden');
    caregiverToast.classList.add('hidden');
    builderOverlay.classList.remove('hidden');
    editor2d.setActive(true);
    updateBuilderSubbars();
  } else {
    if (wasBuilder) {
      // Compile 2D edits straight into 3D Digital Twin & A* Navigation Grid!
      sim.rebuildNavigation();
      scene3d.rebuildFromBlueprint();
      renderDoorButtons();
    }
    sim.paused = false;
    editor2d.setActive(false);
    builderOverlay.classList.add('hidden');
    simControlsDock.classList.remove('hidden');
    triageDrawer.classList.remove('hidden');
    btnTogglePanel.classList.remove('hidden');
    setPanelOpen(panelOpen);
    scene3d.setViewMode(mode);
  }
}

btnMode3D.addEventListener('click', () => setAppMode('3D'));
btnMode2D.addEventListener('click', () => setAppMode('2D'));
btnModeBuilder.addEventListener('click', () => setAppMode('BUILDER'));
btnConvert3D.addEventListener('click', () => setAppMode('3D'));

// 5. 2D Builder Tools & Sub-bars
function updateSelectionSubbar(sel) {
  if (!sel || editor2d.tool !== 'select') {
    subbarSelection.classList.add('hidden');
    refreshSubbarVisibility();
    return;
  }
  subbarSelection.classList.remove('hidden');
  selectedLabel.textContent = `Selected: ${sel.kind.toUpperCase()} (${sel.id})`;
  btnRotateSelected.classList.toggle('hidden', sel.kind !== 'furniture' && sel.kind !== 'door');
  btnDoorStateSelected.classList.toggle('hidden', sel.kind !== 'door');
  btnDeleteSelected.classList.toggle('hidden', sel.kind === 'spawn');
  refreshSubbarVisibility();
}

function updateBuilderSubbars() {
  subbarRoom.classList.toggle('hidden', editor2d.tool !== 'room');
  subbarFurniture.classList.toggle('hidden', editor2d.tool !== 'furniture');
  updateSelectionSubbar(editor2d.selected);
  refreshSubbarVisibility();
}

function refreshSubbarVisibility() {
  const anyVisible =
    !subbarRoom.classList.contains('hidden') ||
    !subbarFurniture.classList.contains('hidden') ||
    !subbarSelection.classList.contains('hidden');
  builderSubbar.classList.toggle('hidden', !anyVisible);
}

document.querySelectorAll('.btool-btn[data-tool]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.btool-btn[data-tool]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    editor2d.setTool(btn.dataset.tool);
    updateBuilderSubbars();
  });
});

document.querySelectorAll('.sub-btn[data-room-type]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.sub-btn[data-room-type]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    editor2d.roomType = btn.dataset.roomType;
  });
});

inputRoomName.addEventListener('input', () => {
  editor2d.roomLabel = inputRoomName.value.trim() || 'New Room';
});

document.querySelectorAll('.sub-btn[data-furn]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.sub-btn[data-furn]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    editor2d.furnitureType = btn.dataset.furn;
  });
});

btnRotateSelected.addEventListener('click', () => editor2d.rotateSelected());
btnDoorStateSelected.addEventListener('click', () => editor2d.cycleSelectedDoorState());
btnDeleteSelected.addEventListener('click', () => editor2d.deleteSelected());
btnFit2D.addEventListener('click', () => editor2d.fitView());

// Presets, Image Trace & JSON Export/Import
if (sim.blueprint.id && selectPreset.querySelector(`option[value="${sim.blueprint.id}"]`)) {
  selectPreset.value = sim.blueprint.id;
}

selectPreset.addEventListener('change', () => {
  sim.loadPreset(selectPreset.value);
  editor2d.selected = null;
  editor2d.fitView();
  scene3d.rebuildFromBlueprint();
  renderDoorButtons();
  updateBuilderSubbars();
});

inputTraceFile.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    editor2d.setTraceImage(reader.result);
    traceControls.classList.remove('hidden');
  };
  reader.readAsDataURL(file);
  e.target.value = '';
});

rangeTraceOpacity.addEventListener('input', () => {
  editor2d.traceOpacity = Number(rangeTraceOpacity.value);
  editor2d.render();
});

rangeTraceScale.addEventListener('input', () => {
  editor2d.traceScale = Number(rangeTraceScale.value);
  editor2d.render();
});

btnClearTrace.addEventListener('click', () => {
  editor2d.setTraceImage(null);
  traceControls.classList.add('hidden');
});

btnExportJson.addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(sim.blueprint, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${sim.blueprint.id || 'wanderguard-floorplan'}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

inputImportJson.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      if (parsed && Array.isArray(parsed.walls) && Array.isArray(parsed.doors)) {
        sim.loadBlueprint(parsed);
        editor2d.selected = null;
        editor2d.fitView();
        scene3d.rebuildFromBlueprint();
        renderDoorButtons();
        updateBuilderSubbars();
      }
    } catch {
      // Ignore invalid JSON file
    }
  };
  reader.readAsText(file);
  e.target.value = '';
});

// Keyboard shortcut Delete inside 2D Builder
window.addEventListener('keydown', (e) => {
  if (activeAppMode === 'BUILDER' && (e.key === 'Delete' || e.key === 'Backspace')) {
    if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
    editor2d.deleteSelected();
  }
});

// 6. Scenario & Simulation Controls
function renderScenarioButtons() {
  scenarioButtonsEl.innerHTML = '';
  for (const s of SCENARIOS) {
    const btn = document.createElement('button');
    btn.className = `scenario-btn ${sim.scenario === s.id ? 'active' : ''}`;
    btn.textContent = s.label;
    btn.title = s.description;
    btn.addEventListener('click', () => {
      sim.setScenario(s.id);
      sim.dismissToast();
      caregiverToast.classList.add('hidden');
      renderScenarioButtons();
      renderDoorButtons();
    });
    scenarioButtonsEl.appendChild(btn);
  }
}

let lastDoorButtonsKey = '';

function renderDoorButtons() {
  const nextKey = sim.doors.map((d) => `${d.id}:${d.name}:${d.state}:${d.sensorState}`).join('|');
  if (nextKey === lastDoorButtonsKey) return;
  lastDoorButtonsKey = nextKey;

  doorButtonsEl.innerHTML = '';
  for (const door of sim.doors) {
    const sState = door.sensorState || 'CLOSED';
    const btn = document.createElement('button');
    btn.className = `door-btn door-state-${door.state}`;
    btn.innerHTML = `<strong>${door.id} · ${door.state}</strong><span>${door.name}</span><span class="door-sensor-tag">Sensor: ${sState}</span>`;
    btn.addEventListener('click', () => {
      sim.cycleDoorState(door.id);
      scene3d.syncDoors();
      renderDoorButtons();
    });
    doorButtonsEl.appendChild(btn);
  }
}

let toastTimer = null;

function renderSensorFeed() {
  if (!sensorFeedList) return;
  if (sim.notifications.length === 0) {
    sensorFeedList.innerHTML = '<div class="feed-empty">Waiting for door contact or room-exit events...</div>';
    return;
  }
  sensorFeedList.innerHTML = sim.notifications
    .slice(0, 6)
    .map(
      (n) =>
        `<div class="feed-item ${n.urgent ? 'feed-urgent' : ''}"><span class="feed-meta">${n.timestamp} · ${n.kind}</span><strong>${n.title}</strong></div>`
    )
    .join('');
}

function handleCaregiverNotification(entry) {
  renderSensorFeed();
  renderDoorButtons();
  audio.playDoorSensorChime(entry.urgent);

  if (activeAppMode !== 'BUILDER' && caregiverToast) {
    caregiverToast.classList.remove('hidden');
    caregiverToast.classList.toggle('toast-urgent', Boolean(entry.urgent));
    toastBadge.textContent = entry.urgent ? 'CRITICAL EXIT SENSOR' : 'ROOM / DOOR SENSOR';
    toastTime.textContent = entry.timestamp;
    toastTitle.textContent = entry.title;
    toastDetail.textContent = entry.detail;

    if (toastTimer) clearTimeout(toastTimer);
    if (!entry.urgent) {
      toastTimer = setTimeout(() => caregiverToast.classList.add('hidden'), 9000);
    }
  }

  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      new Notification(entry.title, {
        body: entry.detail,
        icon: './icons/icon-192.png',
        tag: 'wanderguard-sensor',
      });
    } catch {
      // Ignore mobile browsers requiring ServiceWorkerRegistration.showNotification
    }
  }
}

btnDismissToast.addEventListener('click', () => {
  sim.dismissToast();
  caregiverToast.classList.add('hidden');
});

btnToastTriage.addEventListener('click', () => {
  if (activeAppMode === 'BUILDER') setAppMode('3D');
  setPanelOpen(true);
  if (window.innerWidth <= 820) triageDrawer.classList.add('expanded');
  caregiverToast.classList.add('hidden');
});

btnToastRedirect.addEventListener('click', () => {
  sim.triggerRedirect();
  audio.playTier1CalmingCue();
  caregiverToast.classList.add('hidden');
});

btnEnablePush.addEventListener('click', async () => {
  if (typeof Notification === 'undefined') {
    btnEnablePush.textContent = 'Push: N/A';
    return;
  }
  try {
    const res = await Notification.requestPermission();
    btnEnablePush.textContent = res === 'granted' ? 'Push: On' : 'Push: Denied';
    btnEnablePush.classList.toggle('active', res === 'granted');
  } catch {
    btnEnablePush.textContent = 'Push: N/A';
  }
});

if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
  btnEnablePush.textContent = 'Push: On';
  btnEnablePush.classList.add('active');
}

btnSimDoorTest.addEventListener('click', () => {
  const closedDoors = sim.doors.filter((d) => d.sensorState === 'CLOSED');
  const pool = closedDoors.length > 0 ? closedDoors : sim.doors;
  if (pool.length === 0) return;
  const nearest = pool.reduce((best, cur) =>
    Math.hypot(cur.x - sim.x, cur.z - sim.z) < Math.hypot(best.x - sim.x, best.z - sim.z) ? cur : best
  );
  sim.triggerDoorSensor(nearest.id, 'MANUAL_UI_TEST');
  scene3d.syncDoors();
});

function setDrawMode(flag) {
  scene3d.setDrawMode(flag);
  btnDrawZone.classList.toggle('active', flag);
  drawBanner.classList.toggle('hidden', !flag);
}

btnAudioToggle.addEventListener('click', () => {
  const next = !audio.enabled;
  audio.setEnabled(next);
  btnAudioToggle.textContent = next ? 'Audio: On' : 'Audio: Off';
  btnAudioToggle.classList.toggle('active', next);
});

btnDrawZone.addEventListener('click', () => setDrawMode(!scene3d.drawMode));
btnExitDraw.addEventListener('click', () => setDrawMode(false));

btnClearZones.addEventListener('click', () => {
  sim.clearCustomZones();
  scene3d.syncCustomZones();
});

btnToggleEntropy.addEventListener('click', () => {
  const next = !scene3d.showEntropy;
  scene3d.setShowEntropy(next);
  btnToggleEntropy.classList.toggle('active', next);
});

btnToggleRF.addEventListener('click', () => {
  const next = !scene3d.showRF;
  scene3d.setShowRF(next);
  btnToggleRF.classList.toggle('active', next);
});

btnToggleSundown.addEventListener('click', () => {
  sim.setSundowning(!sim.sundowning);
  btnToggleSundown.classList.toggle('active', sim.sundowning);
  scene3d.syncDoors();
  renderDoorButtons();
});

btnTriggerRedirect.addEventListener('click', () => {
  sim.triggerRedirect();
  audio.playTier1CalmingCue();
});

btnIntercept.addEventListener('click', () => {
  sim.interceptResident();
  renderScenarioButtons();
});

drawerHandle.addEventListener('click', () => {
  triageDrawer.classList.toggle('expanded');
});

renderScenarioButtons();
renderDoorButtons();
scene3d.syncDoors();

// 7. Main 60fps Loop + 10Hz Telemetry HUD Updates
let prevTime = performance.now();
let lastHudUpdate = 0;

function updateHUD() {
  const risk = sim.riskScore;
  riskScoreVal.textContent = risk.toFixed(2);
  riskBarFill.style.width = `${Math.round(risk * 100)}%`;

  if (sim.activeTier >= 3) {
    riskBarFill.style.background = '#F43F5E';
    statusPill.className = 'status-pill status-urgent';
    statusPillText.textContent = 'PRE-EMPTIVE ALERT';
    audio.playTier1CalmingCue();
    audio.playTier3NursePing();
  } else if (sim.activeTier === 2 || sim.activeTier === 1) {
    riskBarFill.style.background = '#F59E0B';
    statusPill.className = 'status-pill status-caution';
    statusPillText.textContent = 'ELEVATED';
    if (sim.activeTier === 2) audio.playTier1CalmingCue();
  } else {
    riskBarFill.style.background = '#10B981';
    statusPill.className = 'status-pill status-nominal';
    statusPillText.textContent = 'NOMINAL';
  }

  valCurrentRoom.textContent = sim.currentRoom;
  if (sim.locationSharingActive) {
    badgeLocationSharing.textContent = 'LIVE BROADCASTING';
    badgeLocationSharing.className = 'loc-badge loc-live';
    valLiveCoords.textContent = `(${sim.x.toFixed(1)}m, ${sim.z.toFixed(1)}m)`;
  } else {
    badgeLocationSharing.textContent = 'ROOM STANDBY';
    badgeLocationSharing.className = 'loc-badge loc-standby';
    valLiveCoords.textContent = 'Masked (In Room)';
  }
  renderDoorButtons();

  ttrValue.textContent = sim.timeToBreach !== null ? `${sim.timeToBreach}s` : '--';
  valStrideCv.textContent = `${sim.strideCV.toFixed(1)}%`;
  valRmsJerk.textContent = `${sim.rmsJerk.toFixed(1)} m/s³`;
  valEntropy.textContent = sim.spatialEntropy.toFixed(2);
  valVelocity.textContent = `${sim.speed.toFixed(2)} m/s`;
  valLegacyAlarms.textContent = String(sim.legacyFalseAlarms);
  valOurAlarms.textContent = String(sim.wanderguardFalseAlarms);

  const payload = sim.getLLMTriagePayload();
  llmTierBadge.textContent = payload.triage_tier;
  llmSummary.textContent = payload.clinical_summary;
  llmScript.textContent = `De-escalation Script: ${payload.de_escalation_script}`;
  llmJsonPre.textContent = JSON.stringify(payload, null, 2);

  stepTier1.classList.toggle('active', sim.activeTier >= 1 || sim.redirectActive);
  stepTier2.classList.toggle('active', sim.activeTier >= 2 || sim.redirectActive);
  stepTier3.classList.toggle('active', sim.activeTier >= 3);

  const expanded = triageDrawer.classList.contains('expanded');
  drawerSummaryLine.textContent = `Risk ${risk.toFixed(2)} · TTR ${ttrValue.textContent} · ${
    expanded ? 'Hide ▼' : 'Clinical Triage ▲'
  }`;

  reopenPanelLabel.textContent = `◀ Open Triage · Risk ${risk.toFixed(2)}${
    sim.timeToBreach !== null ? ` (${sim.timeToBreach}s)` : ''
  }`;
  btnReopenPanel.classList.toggle('alert-urgent', sim.activeTier >= 3);
  btnReopenPanel.classList.toggle('alert-caution', sim.activeTier === 1 || sim.activeTier === 2);
}

function animate(now) {
  requestAnimationFrame(animate);
  const dt = (now - prevTime) / 1000;
  prevTime = now;

  if (activeAppMode !== 'BUILDER') {
    sim.step(dt);
    scene3d.update(now / 1000);

    if (now - lastHudUpdate > 100) {
      lastHudUpdate = now;
      updateHUD();
    }
  }
}

requestAnimationFrame(animate);

// Expose Hardware Telemetry Bridge for Wear OS Smartwatch & ESP32 Door Sensors
window.WanderGuardTelemetry = {
  sim,
  injectHardwarePacket: (packet) => sim.injectHardwarePacket(packet),
};
