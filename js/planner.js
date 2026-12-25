/* Planner View logic synced with GridBridgeDB (Owner: Shapnom) */
const phaseSelect = document.getElementById('phase');
const gridEl = document.getElementById('grid');
const batteryEl = document.getElementById('battery');
const capacityEl = document.getElementById('capacity');
const loadEl = document.getElementById('load');
const waterEl = document.getElementById('water');
const noiseEl = document.getElementById('noise');
const statusEl = document.getElementById('status');
const alertBox = document.getElementById('alert');
const fallbackBtn = document.getElementById('fallback');
const submitBtn = document.getElementById('submit');

const statusBadge = document.getElementById('statusBadge');
const coolingBadge = document.getElementById('coolingBadge');
const permitBadge = document.getElementById('permitBadge');
const fallbackStateEl = document.getElementById('fallbackState');
const gridLimitLabel = document.getElementById('gridLimitLabel');
const noiseLimitLabel = document.getElementById('noiseLimitLabel');
const noiseCapValue = document.getElementById('noiseCapValue');
const loadRatioText = document.getElementById('loadRatioText');
const noiseRatioText = document.getElementById('noiseRatioText');
const loadBar = document.getElementById('loadBar');
const noiseBar = document.getElementById('noiseBar');

const state = window.GridBridgeDB ? GridBridgeDB.load() : {
  selectedPhaseId: 'hall-1',
  limits: { maxGridMW: 25, maxNoiseDb: 55 },
  phases: []
};

function normalizePhaseId(value) {
  if (!value) return 'hall-1';
  const cleaned = String(value).toLowerCase().replace(/\s+/g, '-');
  if (cleaned.startsWith('hall-2')) return 'hall-2';
  if (cleaned.startsWith('hall-1')) return 'hall-1';
  return cleaned;
}

function getActivePhase() {
  const id = normalizePhaseId(phaseSelect.value || state.selectedPhaseId);
  let phase = state.phases.find(p => p.id === id);
  if (!phase) {
    phase = {
      id,
      name: id === 'hall-2' ? 'Hall 2 — Expansion Phase' : 'Hall 1 — Early AI Launch',
      requestedMW: id === 'hall-2' ? 32 : 22,
      gridMW: id === 'hall-2' ? 25 : 15,
      batteryMW: 7,
      coolingMode: 'Closed-Loop Liquid (Dry Cooler)',
      waterUse: id === 'hall-2' ? 'Low (90% recycled)' : 'Low (92% recycled)',
      noiseDb: id === 'hall-2' ? 59 : 50,
      status: 'Pending Utility',
      loadShifted: false,
      permitStatus: id === 'hall-2' ? 'Noise Review' : 'Cleared'
    };
    state.phases.push(phase);
  }
  if (typeof phase.requestedMW !== 'number') {
    phase.requestedMW = phase.gridMW + phase.batteryMW;
  }
  return phase;
}

function setMeter(el, ratio, isDanger) {
  const clamped = Math.max(0, Math.min(100, Math.round(ratio)));
  el.style.width = `${clamped}%`;
  el.classList.remove('is-ok', 'is-warn', 'is-danger');
  if (isDanger) {
    el.classList.add('is-danger');
  } else if (clamped >= 88) {
    el.classList.add('is-warn');
  } else {
    el.classList.add('is-ok');
  }
}

function persistState() {
  if (window.GridBridgeDB) {
    GridBridgeDB.save(state);
  }
}

function updatePlanner() {
  const phase = getActivePhase();
  const maxGridMW = state.limits?.maxGridMW ?? 25;
  const maxNoiseDb = state.limits?.maxNoiseDb ?? 55;

  const totalCapacity = Number(phase.gridMW) + Number(phase.batteryMW);
  const requestedLoad = Number(phase.requestedMW ?? totalCapacity);
  const noiseDb = Number(phase.noiseDb);

  const overLoad = requestedLoad > totalCapacity;
  const overGrid = Number(phase.gridMW) > maxGridMW;
  const overNoise = noiseDb > maxNoiseDb;
  const hasAlert = overLoad || overGrid || overNoise;

  gridEl.textContent = `${phase.gridMW} MW`;
  batteryEl.textContent = `${phase.batteryMW} MW`;
  capacityEl.textContent = `${totalCapacity} MW`;
  loadEl.textContent = `${requestedLoad} MW`;
  waterEl.textContent = phase.waterUse;
  noiseEl.textContent = `${noiseDb} dB`;

  gridLimitLabel.textContent = `Grid cap: ${maxGridMW} MW`;
  noiseLimitLabel.textContent = `Limit: ${maxNoiseDb} dB`;
  noiseCapValue.textContent = `${maxNoiseDb} dB`;
  fallbackStateEl.textContent = phase.loadShifted ? 'Acoustic + Shifted' : 'Standard';

  coolingBadge.textContent = `Cooling: ${phase.coolingMode || 'Closed-Loop Liquid (Dry Cooler)'}`;
  permitBadge.textContent = `Permit: ${phase.permitStatus || 'Pending'}`;

  const loadPct = totalCapacity > 0 ? (requestedLoad / totalCapacity) * 100 : 100;
  loadRatioText.textContent = `${Math.round(loadPct)}% of capacity`;
  setMeter(loadBar, loadPct, overLoad || overGrid);

  const noisePct = maxNoiseDb > 0 ? (noiseDb / maxNoiseDb) * 100 : 100;
  noiseRatioText.textContent = overNoise
    ? `+${noiseDb - maxNoiseDb} dB over limit`
    : `${maxNoiseDb - noiseDb} dB margin`;
  setMeter(noiseBar, noisePct, overNoise);

  statusBadge.classList.remove('tag-green', 'tag-amber', 'tag-red');
  alertBox.classList.remove('alert-success', 'alert-warn', 'alert-danger');

  if (hasAlert) {
    const reasons = [];
    if (overLoad) reasons.push(`load (${requestedLoad} MW) exceeds capacity (${totalCapacity} MW)`);
    if (overGrid) reasons.push(`grid draw (${phase.gridMW} MW) exceeds cap (${maxGridMW} MW)`);
    if (overNoise) reasons.push(`noise (${noiseDb} dB) exceeds limit (${maxNoiseDb} dB)`);

    statusEl.textContent = 'Warning — Phase Not Ready for Submission';
    statusEl.style.color = 'var(--danger-text)';
    statusBadge.textContent = 'Alert — Needs Fallback';
    statusBadge.classList.add('tag-red');

    alertBox.classList.add('alert-danger');
    alertBox.textContent = `Limit alert: ${reasons.join(' and ')}. Apply fallback before submitting.`;
    submitBtn.disabled = true;
  } else {
    statusEl.textContent = `Phase Ready (${phase.status})`;
    statusEl.style.color = 'var(--success-text)';
    statusBadge.textContent = phase.status || 'Ready';
    statusBadge.classList.add(phase.status === 'Approved' ? 'tag-green' : 'tag-amber');

    alertBox.classList.add('alert-success');
    alertBox.textContent = 'All grid, battery, water, and acoustic limits are within range.';
    submitBtn.disabled = false;
  }
}

phaseSelect.value = normalizePhaseId(state.selectedPhaseId);

phaseSelect.addEventListener('change', () => {
  state.selectedPhaseId = normalizePhaseId(phaseSelect.value);
  persistState();
  updatePlanner();
});

fallbackBtn.addEventListener('click', () => {
  const phase = getActivePhase();
  const maxNoiseDb = state.limits?.maxNoiseDb ?? 55;
  const maxGridMW = state.limits?.maxGridMW ?? 25;

  phase.gridMW = Math.min(Number(phase.gridMW), maxGridMW);
  phase.requestedMW = Math.min(Number(phase.requestedMW), Number(phase.gridMW) + Number(phase.batteryMW));
  if (Number(phase.noiseDb) > maxNoiseDb) {
    phase.noiseDb = Math.max(48, maxNoiseDb - 3);
  }
  phase.waterUse = 'Low (94% recycled)';
  phase.loadShifted = true;
  phase.permitStatus = 'Cleared (Acoustic Mode)';
  phase.status = 'Ready for Utility';

  persistState();
  updatePlanner();
});

submitBtn.addEventListener('click', () => {
  const phase = getActivePhase();
  const totalCapacity = Number(phase.gridMW) + Number(phase.batteryMW);
  const maxGridMW = state.limits?.maxGridMW ?? 25;
  const maxNoiseDb = state.limits?.maxNoiseDb ?? 55;

  if (
    Number(phase.requestedMW) > totalCapacity ||
    Number(phase.gridMW) > maxGridMW ||
    Number(phase.noiseDb) > maxNoiseDb
  ) {
    alert('Resolve the alert before submitting!');
    return;
  }

  phase.status = 'Pending Utility';
  state.selectedPhaseId = phase.id;
  persistState();

  const legacyRequest = {
    phase: phase.id === 'hall-2' ? 'Hall 2' : 'Hall 1',
    grid: phase.gridMW,
    battery: phase.batteryMW,
    load: phase.requestedMW,
    noise: phase.noiseDb,
    water: phase.waterUse,
    status: 'Pending'
  };

  try {
    localStorage.setItem('gridbridge_phase_request', JSON.stringify(legacyRequest));
    alertBox.classList.remove('alert-danger', 'alert-warn');
    alertBox.classList.add('alert-success');
    alertBox.textContent = `${phase.name} submitted to Utility. Status synced across all views.`;
    updatePlanner();
  } catch {
    alert('Browser storage unavailable. Please try again.');
  }
});

updatePlanner();