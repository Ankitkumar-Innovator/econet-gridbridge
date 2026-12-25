/* Water, noise (dB), and timeline rendering (Shapnom) */
/* Enhanced KPI cards, water/noise bars, and timeline display (Ramisha) */

/* Water, noise (dB), and timeline rendering (Shapnom) */
/* Enhanced KPI cards, water/noise bars, and timeline display (Ramisha) */

const state = GridBridgeDB.load();
const stats = document.getElementById('overviewStats');
const chartsWrap = document.getElementById('overviewCharts');
const timelineWrap = document.getElementById('overviewTimeline');
const tableWrap = document.getElementById('overviewTable');

const approvedCount = state.phases.filter(p => p.status === 'Approved').length;
const avgNoise = Math.round(state.phases.reduce((sum, p) => sum + p.noiseDb, 0) / state.phases.length);
const totalMW = state.phases.reduce((sum, p) => sum + p.gridMW + p.batteryMW, 0);
const maxDb = state.limits.maxNoiseDb;

// 1. KPI Stats Boxes (.stats)
const noiseExceeded = avgNoise > maxDb;
stats.innerHTML = `
  <div class="stats">
    <div class="stats-label">Approved Phases</div>
    <div class="stats-value">${approvedCount} / ${state.phases.length}</div>
    <div id="status">${approvedCount === state.phases.length ? 'All Phases Approved' : 'Rollout In Progress'}</div>
  </div>
  <div class="stats">
    <div class="stats-label">Planned Capacity</div>
    <div class="stats-value">${totalMW} MW</div>
    <div class="stats-label">Grid + Modular Battery</div>
  </div>
  <div class="stats">
    <div class="stats-label">Average Noise</div>
    <div class="stats-value">${avgNoise} dB</div>
    <div id="${noiseExceeded ? 'alert' : 'status'}">
      ${noiseExceeded ? `Exceeds ${maxDb} dB limit` : `Within ${maxDb} dB limit`}
    </div>
  </div>
`;

// 2. Water & Noise (dB) Bars
chartsWrap.innerHTML = state.phases.map(p => {
  const dbPct = Math.min(100, Math.round((p.noiseDb / 70) * 100));
  const dbClass = p.noiseDb > maxDb ? 'danger' : p.noiseDb >= maxDb - 3 ? 'warn' : '';
  const recycleMatch = p.waterUse.match(/(\d+)%/);
  const waterPct = recycleMatch ? Number(recycleMatch[1]) : 90;

  return `
    <div>
      <div class="bar-meta">
        <span>${p.name} — Noise</span>
        <span class="${p.noiseDb > maxDb ? 'status-alert' : 'status-ok'}">${p.noiseDb} / ${maxDb} dB</span>
      </div>
      <div class="bar-track">
        <div class="bar-fill ${dbClass}" style="width: ${dbPct}%"></div>
      </div>
    </div>
    <div>
      <div class="bar-meta">
        <span>${p.name} — Water Recycled</span>
        <span class="status-ok">${waterPct}% closed-loop</span>
      </div>
      <div class="bar-track">
        <div class="bar-fill" style="width: ${waterPct}%"></div>
      </div>
    </div>
  `;
}).join('');

// 3. Phase Rollout Timeline
timelineWrap.innerHTML = state.phases.map(p => {
  const isDone = p.status.toLowerCase().includes('approved');
  const isActive = p.id === state.selectedPhaseId;
  const dotClass = isDone ? 'done' : isActive ? 'active' : '';
  const statusClass = isDone ? 'status-ok' : p.noiseDb > maxDb ? 'status-alert' : '';

  return `
    <div class="timeline-item ${dotClass}">
      <div><strong>${p.name}</strong> — <span class="${statusClass}">${p.status}</span></div>
      <div class="stats-label">${p.gridMW} MW grid + ${p.batteryMW} MW battery • ${p.coolingMode}</div>
    </div>
  `;
}).join('');

// 4. Phase Summary Table
tableWrap.innerHTML = `
  <div class="table-wrap">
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
            <td class="${p.noiseDb > maxDb ? 'status-alert' : 'status-ok'}">${p.noiseDb} dB</td>
            <td>${p.permitStatus}</td>
            <td class="${p.status === 'Approved' ? 'status-ok' : p.noiseDb > maxDb ? 'status-alert' : ''}">${p.status}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  </div>
`;
