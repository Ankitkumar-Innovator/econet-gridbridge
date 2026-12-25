/* Water, noise (dB), and timeline rendering (Shapnom) */
/* Enhanced Campus Snapshot, interactive filters, acoustic mitigation, and CSV export (Ramisha) */

let activeFilter = 'all';

function getTagClass(text) {
  const val = text.toLowerCase();
  if (val.includes('cleared') || val.includes('approved')) return 'tag-green';
  if (val.includes('alert') || val.includes('overload') || val.includes('review')) return 'tag-red';
  return 'tag-amber';
}

function renderOverview() {
  const state = GridBridgeDB.load();
  const maxDb = state.limits.maxNoiseDb;
  const maxGrid = state.limits.maxGridMW;

  const banner = document.getElementById('complianceBanner');
  const stats = document.getElementById('overviewStats');
  const chartsWrap = document.getElementById('overviewCharts');
  const timelineWrap = document.getElementById('overviewTimeline');
  const tableWrap = document.getElementById('overviewTable');

  document.getElementById('noiseLimitBadge').textContent = `Limits: ${maxDb} dB | ${maxGrid} MW Grid`;
  document.getElementById('lastUpdatedText').textContent = `Updated ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

  // Filter phases based on active button
  const visiblePhases = state.phases.filter(p => {
    if (activeFilter === 'alerts') return p.noiseDb > maxDb || p.status.toLowerCase().includes('alert');
    if (activeFilter !== 'all') return p.id === activeFilter;
    return true;
  });

  // 0. Community Compliance Alert Banner
  const flaggedPhases = state.phases.filter(p => p.noiseDb > maxDb || p.gridMW > maxGrid);
  if (flaggedPhases.length > 0) {
    const names = flaggedPhases.map(p => `${p.name} (${p.noiseDb} dB)`).join(', ');
    banner.innerHTML = `
      <div class="alert alert-danger">
        <strong>Community Threshold Alert:</strong> ${names} exceeds the ${maxDb} dB acoustic cap.
        Use acoustic mitigation below or shift peak loads in Utility view.
      </div>
    `;
  } else {
    banner.innerHTML = `
      <div class="alert alert-success">
        <strong>All Phases Compliant:</strong> Acoustic noise (≤ ${maxDb} dB) and grid draw (≤ ${maxGrid} MW) meet community permit standards.
      </div>
    `;
  }

  // 1. Campus Snapshot (KPI Cards)
  const approvedCount = state.phases.filter(p => p.status === 'Approved').length;
  const avgNoise = Math.round(state.phases.reduce((sum, p) => sum + p.noiseDb, 0) / state.phases.length);
  const totalMW = state.phases.reduce((sum, p) => sum + p.gridMW + p.batteryMW, 0);
  const totalBatteryMW = state.phases.reduce((sum, p) => sum + p.batteryMW, 0);
  const avgWaterPct = Math.round(
    state.phases.reduce((sum, p) => {
      const m = p.waterUse.match(/(\d+)%/);
      return sum + (m ? Number(m[1]) : 90);
    }, 0) / state.phases.length
  );
  const noiseExceeded = avgNoise > maxDb;

  stats.innerHTML = `
    <div class="card">
      <div class="muted">Approved Phases</div>
      <div class="kpi-value">${approvedCount} / ${state.phases.length}</div>
      <span class="tag ${approvedCount === state.phases.length ? 'tag-green' : 'tag-amber'}">
        ${approvedCount === state.phases.length ? 'All Phases Cleared' : 'Staged Rollout'}
      </span>
      <div class="kpi-sub">${totalMW} MW total (${totalBatteryMW} MW battery offset)</div>
    </div>
    <div class="card">
      <div class="muted">Closed-Loop Water Recycling</div>
      <div class="kpi-value">${avgWaterPct}%</div>
      <span class="tag tag-green">~${(totalMW * 1.4).toFixed(1)}M gal/yr saved</span>
      <div class="kpi-sub">Dry-cooler liquid loop active</div>
    </div>
    <div class="card">
      <div class="muted">Average Campus Noise</div>
      <div class="kpi-value">${avgNoise} dB</div>
      <span class="tag ${noiseExceeded ? 'tag-red' : 'tag-green'}">
        ${noiseExceeded ? `Exceeds ${maxDb} dB Limit` : `Within ${maxDb} dB Limit`}
      </span>
      <div class="kpi-sub">Cap: ${maxDb} dB at property line</div>
    </div>
  `;

  // 2. Noise (dB), Water & Power Mix Bars
  if (visiblePhases.length === 0) {
    chartsWrap.innerHTML = `<p class="muted">No phases match this filter.</p>`;
  } else {
    chartsWrap.innerHTML = visiblePhases.map(p => {
      const dbPct = Math.min(100, Math.round((p.noiseDb / 70) * 100));
      const dbState = p.noiseDb > maxDb ? 'danger' : p.noiseDb >= maxDb - 3 ? 'warn' : 'safe';
      const recycleMatch = p.waterUse.match(/(\d+)%/);
      const waterPct = recycleMatch ? Number(recycleMatch[1]) : 90;

      const totalPhaseMW = p.gridMW + p.batteryMW;
      const gridPct = Math.round((p.gridMW / totalPhaseMW) * 100);
      const battPct = 100 - gridPct;

      return `
        <div class="phase-chart-block">
          <div class="phase-chart-title">
            <span>${p.name}</span>
            ${p.noiseDb > maxDb ? `<button class="btn btn-sm" data-mitigate="${p.id}" type="button">Apply Acoustic Barrier (-5 dB)</button>` : `<span class="tag tag-green">Acoustic OK</span>`}
          </div>

          <div class="bar-item">
            <div class="bar-meta">
              <span>Acoustic Noise Level</span>
              <strong>${p.noiseDb} / ${maxDb} dB</strong>
            </div>
            <div class="bar-track">
              <div class="bar-fill ${dbState}" style="width: ${dbPct}%"></div>
            </div>
          </div>

          <div class="bar-item">
            <div class="bar-meta">
              <span>Cooling Water Recycled</span>
              <strong>${waterPct}% closed-loop</strong>
            </div>
            <div class="bar-track">
              <div class="bar-fill safe" style="width: ${waterPct}%"></div>
            </div>
          </div>

          <div class="bar-item">
            <div class="bar-meta">
              <span>Power Mix (${p.gridMW} MW Grid / ${p.batteryMW} MW Battery)</span>
              <strong>${gridPct}% / ${battPct}%</strong>
            </div>
            <div class="bar-track">
              <div class="bar-seg-grid" style="width: ${gridPct}%"></div>
              <div class="bar-seg-battery" style="width: ${battPct}%"></div>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  // Bind Acoustic Mitigation Button
  chartsWrap.querySelectorAll('[data-mitigate]').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = state.phases.find(x => x.id === btn.dataset.mitigate);
      if (!target) return;
      target.noiseDb = Math.max(45, target.noiseDb - 5);
      if (target.noiseDb <= maxDb) {
        target.permitStatus = 'Cleared';
        if (target.status.startsWith('Alert')) {
          target.status = 'Pending Utility';
        }
      }
      GridBridgeDB.save(state);
      renderOverview();
    });
  });

  // 3. Phase Rollout Timeline
  timelineWrap.innerHTML = visiblePhases.map((p, idx) => {
    const isDone = p.status.toLowerCase().includes('approved');
    const isAlert = p.noiseDb > maxDb || p.status.toLowerCase().includes('alert');
    const isActive = p.id === state.selectedPhaseId;
    const dotClass = isAlert ? 'alert' : isDone ? 'done' : isActive ? 'active' : '';

    return `
      <div class="timeline-item ${dotClass}">
        <div class="timeline-top">
          <strong>Stage ${idx + 1}: ${p.name}</strong>
          <span class="tag ${getTagClass(p.status)}">${p.status}</span>
        </div>
        <p class="muted mt-1">
          ${p.gridMW} MW grid + ${p.batteryMW} MW battery • ${p.coolingMode}
        </p>
        <div class="timeline-tags">
          <span class="tag ${getTagClass(p.permitStatus)}">Permit: ${p.permitStatus}</span>
          <span class="tag tag-blue">${p.loadShifted ? 'Peak-Shifted Dispatch' : 'Standard Dispatch'}</span>
        </div>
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
            <th>Dispatch</th>
            <th>Permit</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          ${visiblePhases.map(p => `
            <tr>
              <td><strong>${p.name}</strong></td>
              <td>${p.gridMW} + ${p.batteryMW} MW</td>
              <td>${p.waterUse}</td>
              <td>${p.noiseDb} dB</td>
              <td>${p.loadShifted ? 'Peak-Shifted' : 'Standard'}</td>
              <td><span class="tag ${getTagClass(p.permitStatus)}">${p.permitStatus}</span></td>
              <td><span class="tag ${getTagClass(p.status)}">${p.status}</span></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

// Filter Buttons
document.querySelectorAll('#phaseFilters [data-filter]').forEach(btn => {
  btn.addEventListener('click', () => {
    activeFilter = btn.dataset.filter;
    document.querySelectorAll('#phaseFilters [data-filter]').forEach(b => {
      b.classList.toggle('btn-outline', b.dataset.filter !== activeFilter);
    });
    renderOverview();
  });
});

// Export CSV Report
document.getElementById('exportCsvBtn').addEventListener('click', () => {
  const state = GridBridgeDB.load();
  const headers = ['Phase', 'Requested MW', 'Grid MW', 'Battery MW', 'Water Use', 'Noise dB', 'Permit Status', 'Status'];
  const rows = state.phases.map(p => [
    `"${p.name}"`, p.requestedMW, p.gridMW, p.batteryMW, `"${p.waterUse}"`, p.noiseDb, `"${p.permitStatus}"`, `"${p.status}"`
  ]);
  const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'gridbridge-community-overview.csv';
  a.click();
  URL.revokeObjectURL(url);
});

// Reset Demo Data
document.getElementById('resetOverviewBtn').addEventListener('click', () => {
  GridBridgeDB.reset();
  renderOverview();
});

// Auto-refresh if Planner or Utility updates localStorage in another tab
window.addEventListener('storage', renderOverview);

renderOverview();
