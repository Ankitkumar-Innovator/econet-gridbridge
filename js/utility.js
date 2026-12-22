/* Approval toggles + peak-load shifting (Ramisha)*/

/* TODO (Swapnomoy): Expand approval rules or peak-hour controls here */
const state = GridBridgeDB.load();
const list = document.getElementById('utilityList');

function render() {
  list.innerHTML = state.phases.map(p => `
    <div class="card">
      <span class="tag ${p.status === 'Approved' ? 'tag-green' : p.noiseDb > state.limits.maxNoiseDb ? 'tag-red' : 'tag-amber'}">${p.status}</span>
      <h2 class="mt-1">${p.name}</h2>
      <p class="muted mt-1">Requested: ${p.requestedMW} MW · Grid: ${p.gridMW} MW · Battery: ${p.batteryMW} MW</p>
      <p class="muted">Permit: ${p.permitStatus} · Noise: ${p.noiseDb} dB</p>
      <div class="utility-actions">
        <button class="btn btn-sm" data-approve="${p.id}" ${p.noiseDb > state.limits.maxNoiseDb ? 'disabled' : ''}>Approve Phase</button>
        <button class="btn btn-outline btn-sm" data-hold="${p.id}">Hold / Request Change</button>
      </div>
    </div>
  `).join('');

  list.querySelectorAll('[data-approve]').forEach(btn => {
    btn.addEventListener('click', () => {
      const p = state.phases.find(x => x.id === btn.dataset.approve);
      p.status = 'Approved';
      GridBridgeDB.save(state);
      render();
    });
  });

  list.querySelectorAll('[data-hold]').forEach(btn => {
    btn.addEventListener('click', () => {
      const p = state.phases.find(x => x.id === btn.dataset.hold);
      p.status = 'On Hold — Needs Adjustment';
      GridBridgeDB.save(state);
      render();
    });
  });
}

render();