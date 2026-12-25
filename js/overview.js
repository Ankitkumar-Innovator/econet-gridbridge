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

document.getElementById('noiseLimitBadge').textContent = `Limit: ${maxDb} dB`;

function getTagClass(text) {
  const val = text.toLowerCase();
  if (val.includes('cleared') || val.includes('approved')) return 'tag-green';
  if (val.includes('alert') || val.includes('overload')) return 'tag-red';
  return 'tag-amber';
}

// 1. KPI Cards
const noiseExceeded = avgNoise > maxDb;
stats.innerHTML = `
  <div class="card metric-card">
    <span class="metric-label">Approved Phases</span>
    <span class="metric-value">${approvedCount} / ${state.phases.length}</span>
    <span class="metric-sub">${approvedCount === state.phases.length ? 'All phases cleared' : 'Staged rollout active'}</span>
  </div>
  <div class="card metric-card">
    <span class="metric-label">Planned Capacity</span>
    <span class="metric-value">${totalMW} MW</span>
    <span class="metric-sub">Grid + modular battery</span>
  </div>
  <div class="card metric-card">
    <span class="metric-label">Average Noise</span>
    <span class="metric-value">${avgNoise} dB</span>
    <span class="metric-sub">${noiseExceeded ? `Exceeds ${maxDb} dB cap` : `Within ${maxDb} dB community limit`}</span>
  </div>
`;

// 2. Water & Noise (dB) Threshold Bars
chartsWrap.innerHTML = state.phases.map(p => {
  const dbPct = Math.min(100, Math.round((p.noiseDb / 70) * 100));
  const dbState = p.noiseDb > maxDb ? 'danger' : p.noiseDb >= maxDb - 3 ? 'warn' : 'safe';
  const recycleMatch = p.waterUse.match(/(\d+)%/);
  const waterPct = recycleMatch ? Number(recycleMatch[1]) : 90;

  return `
    <div class="bar-item">
      <div class="bar-meta">
        <span>${p.name} — Noise</span>
        <strong>${p.noiseDb} / ${maxDb} dB</strong>
      </div>
      <div class="bar-track">
        <div class="bar-fill ${dbState}" style="width: ${dbPct}%"></div>
      </div>
    </div>
    <div class="bar-item">
      <div class="bar-meta">
        <span>${p.name} — Water Recycled</span>
        <strong>${waterPct}% closed-loop</strong>
      </div>
      <div class="bar-track">
        <div class="bar-fill safe" style="width: ${waterPct}%"></div>
      </div>
    </div>
  `;
}).join('');

// 3. Phase Rollout Timeline
timelineWrap.innerHTML = state.phases.map(p => {
  const isDone = p.status.toLowerCase().includes('approved');
  const isActive = p.id === state.selectedPhaseId;
  const dotClass = isDone ? 'done' : isActive ? 'active' : '';

  return `
    <div class="timeline-item ${dotClass}">
      <div class="timeline-title">
        <span>${p.name}</span>
        <span class="tag ${getTagClass(p.status)}">${p.status}</span>
      </div>
      <p class="muted mt-1">
        ${p.gridMW} MW grid + ${p.batteryMW} MW battery • ${p.coolingMode}
      </p>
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
            <td>${p.noiseDb} dB</td>
            <td><span class="tag ${getTagClass(p.permitStatus)}">${p.permitStatus}</span></td>
            <td><span class="tag ${getTagClass(p.status)}">${p.status}</span></td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  </div>
`;
