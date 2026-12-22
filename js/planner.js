/* Phase selector + overload/permit alert logic (Swapnomoy) */

/* TODO (Shapnom): Customize phase metrics, extra alerts, or validation logic here */
const state = GridBridgeDB.load();
const select = document.getElementById('phaseSelect');
const details = document.getElementById('plannerDetails');
const alertBox = document.getElementById('plannerAlert');
const shiftBtn = document.getElementById('shiftLoadBtn');
const submitBtn = document.getElementById('submitRequestBtn');

function render() {
  select.innerHTML = state.phases
    .map(p => `<option value="${p.id}" ${p.id === state.selectedPhaseId ? 'selected' : ''}>${p.name}</option>`)
    .join('');

  const phase = state.phases.find(p => p.id === state.selectedPhaseId);
  const overNoise = phase.noiseDb > state.limits.maxNoiseDb;

  details.innerHTML = `
    <div class="grid grid-3">
      <div class="card"><strong>Status</strong><div class="mt-1">${phase.status}</div></div>
      <div class="card"><strong>Power Split</strong><div class="mt-1">${phase.gridMW} MW grid + ${phase.batteryMW} MW battery</div></div>
      <div class="card"><strong>Cooling & Noise</strong><div class="mt-1">${phase.waterUse} · ${phase.noiseDb} dB</div></div>
    </div>
  `;

  if (overNoise) {
    alertBox.innerHTML = `<div class="alert alert-danger"><strong>Alert:</strong> Noise level (${phase.noiseDb} dB) exceeds local limit (${state.limits.maxNoiseDb} dB). Apply fallback before submitting.</div>`;
    submitBtn.disabled = true;
  } else {
    alertBox.innerHTML = `<div class="alert alert-success"><strong>OK:</strong> Phase is within power and noise limits.</div>`;
    submitBtn.disabled = false;
  }
}

select.addEventListener('change', (e) => {
  state.selectedPhaseId = e.target.value;
  GridBridgeDB.save(state);
  render();
});

shiftBtn.addEventListener('click', () => {
  const phase = state.phases.find(p => p.id === state.selectedPhaseId);
  phase.noiseDb = 52;
  phase.loadShifted = true;
  phase.permitStatus = 'Cleared (Acoustic Mode)';
  phase.status = 'Ready for Utility';
  GridBridgeDB.save(state);
  render();
});

submitBtn.addEventListener('click', () => {
  const phase = state.phases.find(p => p.id === state.selectedPhaseId);
  phase.status = 'Pending Utility';
  GridBridgeDB.save(state);
  render();
});

render();