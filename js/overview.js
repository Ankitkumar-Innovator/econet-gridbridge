/* Water, noise (dB), and timeline rendering (Shapnom)*/

/* TODO (Ramisha): Enhance KPI cards, water/noise bars, or timeline display here */
const state = GridBridgeDB.load();
const stats = document.getElementById('overviewStats');
const tableWrap = document.getElementById('overviewTable');

const approvedCount = state.phases.filter(p => p.status === 'Approved').length;
const avgNoise = Math.round(state.phases.reduce((sum, p) => sum + p.noiseDb, 0) / state.phases.length);
const totalMW = state.phases.reduce((sum, p) => sum + p.gridMW + p.batteryMW, 0);

stats.innerHTML = `
  <div class="card"><div class="muted">Approved Phases</div><h2>${approvedCount} / ${state.phases.length}</h2></div>
  <div class="card"><div class="muted">Planned Capacity</div><h2>${totalMW} MW</h2></div>
  <div class="card"><div class="muted">Average Noise</div><h2>${avgNoise} dB <span class="muted">(limit ${state.limits.maxNoiseDb})</span></h2></div>
`;

tableWrap.innerHTML = `
  <table class="simple-table">
    <thead>
      <tr>
        <th>Phase</th>
        <th>Grid + Battery</th>
        <th>Water Use</th>
        <th>Noise</th>
        <th>Permit</th>
        <th>Status</th>
      </tr>
    </thead>
    <tbody>
      ${state.phases.map(p => `
        <tr>
          <td><strong>${p.name}</strong></td>
          <td>${p.gridMW} + ${p.batteryMW} MW</td>
          <td>${p.waterUse}</td>
          <td>${p.noiseDb} dB</td>
          <td>${p.permitStatus}</td>
          <td>${p.status}</td>
        </tr>
      `).join('')}
    </tbody>
  </table>
`;