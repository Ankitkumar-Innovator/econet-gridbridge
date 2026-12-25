/* Utility / Grid Coordinator module (Swapnomoy)
 *
 * What this file does:
 *  - shows every phase request as a card (power split, permit, noise, cooling, water)
 *  - checks a request before approval (permit, noise, grid limit, power split)
 *  - approves a phase, or puts it on hold with "Hold / Request Change"
 *  - simulates peak-hour load shifting using the existing `loadShifted` flag
 *  - keeps in sync with the Planner and Overview pages through GridBridgeDB
 *
 * It only uses the shared GridBridgeDB (js/data.js). It adds no storage key of its own.
 */
(function () {
  'use strict';

  // ---- Page elements (the script stops quietly if the page is not the Utility page) ----
  const listEl = document.getElementById('utilityList');
  const limitsEl = document.getElementById('utilityLimits');
  const feedbackEl = document.getElementById('utilityFeedback');
  const loadSelect = document.getElementById('loadPhaseSelect');
  const loadBadge = document.getElementById('loadStateBadge');
  const loadSummary = document.getElementById('loadSummary');
  const shiftBtn = document.getElementById('shiftLoadBtn');
  const restoreBtn = document.getElementById('restoreLoadBtn');

  if (!listEl) return;
  if (typeof GridBridgeDB === 'undefined') {
    listEl.textContent = 'Shared data could not be loaded (js/data.js). Please check the script order.';
    return;
  }

  // ---- Status names used across the prototype ----
  const STATUS = {
    PENDING: 'Pending Utility',
    APPROVED: 'Approved',
    HOLD: 'On Hold — Needs Adjustment',
    ALERT: 'Alert — Needs Adjustment',
    READY: 'Ready for Utility'
  };

  let state = GridBridgeDB.load();
  let loadPhaseId = null; // phase chosen in the load-management panel

  // =====================================================================
  // Small helpers
  // =====================================================================

  /** Create an element and set its text safely (no innerHTML, so stored data cannot inject HTML). */
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function phases() {
    return Array.isArray(state.phases) ? state.phases : [];
  }

  function findPhase(id) {
    return phases().find(function (p) { return p.id === id; });
  }

  /** Limits from the shared state; falls back to the defaults in data.js only if a value is missing. */
  function getLimits() {
    const defaults = (typeof DEFAULT_STATE !== 'undefined' && DEFAULT_STATE.limits) ? DEFAULT_STATE.limits : {};
    return Object.assign({}, defaults, state.limits);
  }

  /** Text for a value in the cards; shows a dash if the value is missing. */
  function show(value) {
    return (value === undefined || value === null || value === '') ? '—' : String(value);
  }

  function num(value) {
    return (typeof value === 'number' && isFinite(value)) ? value : NaN;
  }

  /** Always read the newest saved data before changing anything, so Planner changes are never overwritten. */
  function refreshState() {
    state = GridBridgeDB.load();
  }

  /** Save through the shared manager. Returns false if the browser refuses (for example storage is full). */
  function save() {
    try {
      GridBridgeDB.save(state);
      return true;
    } catch (err) {
      return false;
    }
  }

  // =====================================================================
  // Approval validation
  // =====================================================================

  /**
   * Checks one phase request. Returns { ok, checks } where every check is
   * { key, ok, text } and `text` explains the result in plain words.
   */
  function validatePhase(phase, limits) {
    const requested = num(phase.requestedMW);
    const grid = num(phase.gridMW);
    const battery = num(phase.batteryMW);
    const noise = num(phase.noiseDb);
    const maxGrid = num(limits.maxGridMW);
    const maxNoise = num(limits.maxNoiseDb);
    const checks = [];

    // 1. Permit: any value starting with "Cleared" counts (the Planner fallback sets "Cleared (Acoustic Mode)")
    const permit = String(phase.permitStatus == null ? '' : phase.permitStatus).trim();
    if (/^cleared/i.test(permit)) {
      checks.push({ key: 'permit', ok: true, text: 'Permit: ' + permit });
    } else {
      checks.push({
        key: 'permit', ok: false,
        text: 'Permit is "' + (permit || 'not set') + '". It must be cleared before approval.'
      });
    }

    // 2. Noise against the configured limit
    if (isNaN(noise) || noise < 0 || isNaN(maxNoise)) {
      checks.push({ key: 'noise', ok: false, text: 'Noise level or noise limit is missing or invalid.' });
    } else if (noise > maxNoise) {
      checks.push({ key: 'noise', ok: false, text: 'Noise is ' + noise + ' dB, above the ' + maxNoise + ' dB limit.' });
    } else {
      checks.push({ key: 'noise', ok: true, text: 'Noise: ' + noise + ' dB (limit ' + maxNoise + ' dB)' });
    }

    // 3. Grid MW against the grid limit (battery MW is not grid capacity)
    if (isNaN(grid) || grid < 0 || isNaN(maxGrid)) {
      checks.push({ key: 'grid', ok: false, text: 'Grid MW or grid limit is missing or invalid.' });
    } else if (grid > maxGrid) {
      checks.push({ key: 'grid', ok: false, text: 'Grid request is ' + grid + ' MW, above the ' + maxGrid + ' MW grid limit.' });
    } else {
      checks.push({ key: 'grid', ok: true, text: 'Grid: ' + grid + ' MW (limit ' + maxGrid + ' MW)' });
    }

    // 4. Power split: requested MW must equal grid MW + battery MW
    if (isNaN(requested) || isNaN(grid) || isNaN(battery) || requested < 0 || grid < 0 || battery < 0) {
      checks.push({ key: 'split', ok: false, text: 'Power values are missing or invalid, so the split cannot be checked.' });
    } else if (Math.abs(requested - (grid + battery)) > 0.001) {
      checks.push({
        key: 'split', ok: false,
        text: 'Requested ' + requested + ' MW does not match grid ' + grid + ' MW + battery ' + battery +
              ' MW (' + (grid + battery) + ' MW).'
      });
    } else {
      checks.push({ key: 'split', ok: true, text: 'Power split: ' + grid + ' + ' + battery + ' = ' + requested + ' MW' });
    }

    return { ok: checks.every(function (c) { return c.ok; }), checks: checks };
  }

  // =====================================================================
  // Feedback messages (uses the alert classes from base.css)
  // =====================================================================

  function showFeedback(kind, title, message, reasons) {
    feedbackEl.textContent = '';
    const box = el('div', 'alert alert-' + kind);
    box.appendChild(el('strong', '', title + ' '));
    box.appendChild(document.createTextNode(message || ''));
    if (reasons && reasons.length) {
      const ul = el('ul');
      reasons.forEach(function (r) { ul.appendChild(el('li', '', r)); });
      box.appendChild(ul);
    }
    feedbackEl.appendChild(box);
  }

  function clearFeedback() {
    feedbackEl.textContent = '';
  }

  // =====================================================================
  // Rendering
  // =====================================================================

  function statusClass(status) {
    switch (status) {
      case STATUS.APPROVED: return 'tag-green';
      case STATUS.ALERT: return 'tag-red';
      case STATUS.READY: return 'tag-blue';
      case STATUS.PENDING:
      case STATUS.HOLD: return 'tag-amber';
      default: return 'badge';
    }
  }

  function renderLimits() {
    const limits = getLimits();
    limitsEl.textContent = '';
    const a = el('span');
    a.appendChild(el('strong', '', 'Grid limit: '));
    a.appendChild(document.createTextNode(limits.maxGridMW + ' MW'));
    const b = el('span');
    b.appendChild(el('strong', '', 'Noise limit: '));
    b.appendChild(document.createTextNode(limits.maxNoiseDb + ' dB'));
    const c = el('span', 'muted', 'Rule: requested MW = grid MW + battery MW');
    limitsEl.appendChild(a);
    limitsEl.appendChild(b);
    limitsEl.appendChild(c);
  }

  function metric(label, value) {
    const box = el('div', 'metric');
    box.appendChild(el('div', 'metric-label', label));
    box.appendChild(el('div', 'metric-value', value));
    return box;
  }

  function buildCard(phase, limits) {
    const result = validatePhase(phase, limits);
    const isApproved = phase.status === STATUS.APPROVED;
    const isHold = phase.status === STATUS.HOLD;

    const card = el('article', 'card request-card');
    card.setAttribute('data-card', phase.id);

    // Status badges
    const head = el('div', 'card-head');
    head.appendChild(el('span', 'tag ' + statusClass(phase.status), phase.status || 'No status'));
    if (phase.loadShifted) head.appendChild(el('span', 'tag tag-green', 'Load shifted'));
    card.appendChild(head);

    const title = el('h3', '', phase.name || phase.id);
    title.tabIndex = -1; // lets us move keyboard focus here after an action
    card.appendChild(title);

    // Power numbers
    const metrics = el('div', 'metrics');
    metrics.appendChild(metric('Requested', show(phase.requestedMW) + ' MW'));
    metrics.appendChild(metric('Grid', show(phase.gridMW) + ' MW'));
    metrics.appendChild(metric('Battery', show(phase.batteryMW) + ' MW'));
    card.appendChild(metrics);

    // Permit, noise, cooling, water
    const meta = el('div', 'meta');
    meta.appendChild(el('p', '', 'Permit: ' + show(phase.permitStatus) + ' · Noise: ' + show(phase.noiseDb) + ' dB'));
    if (phase.coolingMode) meta.appendChild(el('p', '', 'Cooling: ' + phase.coolingMode));
    if (phase.waterUse) meta.appendChild(el('p', '', 'Water use: ' + phase.waterUse));
    card.appendChild(meta);

    // Approval checks
    const checks = el('ul', 'checks');
    checks.setAttribute('aria-label', 'Approval checks');
    result.checks.forEach(function (c) {
      const li = el('li', c.ok ? 'check-pass' : 'check-fail');
      const icon = el('span', 'check-icon', c.ok ? '✓' : '✕');
      icon.setAttribute('aria-hidden', 'true');
      li.appendChild(icon);
      li.appendChild(el('span', 'sr-only', c.ok ? 'Passed: ' : 'Failed: '));
      li.appendChild(el('span', '', c.text));
      checks.appendChild(li);
    });
    card.appendChild(checks);

    // Buttons
    const actions = el('div', 'utility-actions');

    const approveBtn = el('button', 'btn btn-sm', isApproved ? 'Approved' : 'Approve Phase');
    approveBtn.type = 'button';
    approveBtn.setAttribute('data-approve', phase.id);
    if (isApproved) {
      approveBtn.disabled = true;
    } else if (!result.ok) {
      // Stays clickable so the coordinator gets an explanation, but looks and reads as unavailable.
      approveBtn.classList.add('is-blocked');
      approveBtn.setAttribute('aria-disabled', 'true');
    }
    actions.appendChild(approveBtn);

    const holdBtn = el('button', 'btn btn-outline btn-sm', 'Hold / Request Change');
    holdBtn.type = 'button';
    holdBtn.setAttribute('data-hold', phase.id);
    if (isHold) holdBtn.disabled = true;
    actions.appendChild(holdBtn);

    card.appendChild(actions);
    return card;
  }

  function renderList() {
    const limits = getLimits();
    listEl.textContent = '';
    if (!phases().length) {
      listEl.appendChild(el('p', 'muted', 'No phase requests found in the shared data.'));
      return;
    }
    phases().forEach(function (p) { listEl.appendChild(buildCard(p, limits)); });
  }

  function renderLoadPanel() {
    if (!loadSelect) return;
    const all = phases();

    // Default to the phase the Planner selected, otherwise the first phase
    if (!findPhase(loadPhaseId)) {
      loadPhaseId = findPhase(state.selectedPhaseId) ? state.selectedPhaseId : (all[0] && all[0].id);
    }

    loadSelect.textContent = '';
    all.forEach(function (p) {
      const opt = el('option', '', p.name || p.id);
      opt.value = p.id;
      if (p.id === loadPhaseId) opt.selected = true;
      loadSelect.appendChild(opt);
    });

    const phase = findPhase(loadPhaseId);
    const active = !!(phase && phase.loadShifted);

    loadBadge.className = 'tag ' + (active ? 'tag-green' : 'badge');
    loadBadge.textContent = active ? 'Active' : 'Off';
    loadSummary.textContent = !phase ? 'No phase available.' : active
      ? phase.name + ': non-urgent AI workloads are marked as moved to off-peak hours (simulation).'
      : phase.name + ': all AI workloads are running at their normal times.';

    shiftBtn.disabled = !phase || active;
    restoreBtn.disabled = !phase || !active;
  }

  /** Redraw everything. `focus` = { type: 'approve' | 'hold' | 'card', id } keeps keyboard focus in place. */
  function render(focus) {
    renderLimits();
    renderList();
    renderLoadPanel();
    if (!focus) return;

    const card = listEl.querySelector('[data-card="' + focus.id + '"]');
    if (!card) return;
    let target = card.querySelector('[data-' + focus.type + '="' + focus.id + '"]');
    if (!target || target.disabled) target = card.querySelector('h3');
    if (target) target.focus();
  }

  // =====================================================================
  // Actions
  // =====================================================================

  function approvePhase(id) {
    refreshState();
    const phase = findPhase(id);
    if (!phase) {
      render();
      showFeedback('warn', 'Phase not found.', 'The shared data changed. The list has been refreshed.');
      return;
    }

    const result = validatePhase(phase, getLimits());
    if (!result.ok) {
      render({ type: 'approve', id: id });
      const reasons = result.checks.filter(function (c) { return !c.ok; }).map(function (c) { return c.text; });
      showFeedback('danger', 'Approval blocked for ' + phase.name + '.',
        'The request must pass every check first:', reasons);
      return;
    }

    const previous = phase.status;
    phase.status = STATUS.APPROVED;
    if (!save()) {
      phase.status = previous; // nothing was saved, so do not report success
      render({ type: 'approve', id: id });
      showFeedback('danger', 'Could not save.', 'The browser refused to save the data, so ' + phase.name + ' was NOT approved.');
      return;
    }
    render({ type: 'approve', id: id });
    showFeedback('success', phase.name + ' approved.',
      'The new status is saved and will show on the Planner and Overview pages.');
  }

  function holdPhase(id) {
    refreshState();
    const phase = findPhase(id);
    if (!phase) {
      render();
      showFeedback('warn', 'Phase not found.', 'The shared data changed. The list has been refreshed.');
      return;
    }

    const previous = phase.status;
    phase.status = STATUS.HOLD;
    if (!save()) {
      phase.status = previous;
      render({ type: 'hold', id: id });
      showFeedback('danger', 'Could not save.', 'The browser refused to save the data, so the hold was NOT applied.');
      return;
    }
    render({ type: 'hold', id: id });
    showFeedback('warn', phase.name + ' placed on hold.',
      'The planner needs to adjust the request and submit it again. The original phase data is unchanged.');
  }

  function setLoadShift(shifted) {
    refreshState();
    const phase = findPhase(loadSelect ? loadSelect.value : loadPhaseId);
    if (!phase) {
      render();
      showFeedback('warn', 'Phase not found.', 'The shared data changed. The list has been refreshed.');
      return;
    }
    loadPhaseId = phase.id;

    if (!!phase.loadShifted === shifted) {
      render();
      showFeedback('warn', 'No change.', phase.name + (shifted ? ' already has load shifting active.' : ' is already on normal load.'));
      return;
    }

    phase.loadShifted = shifted;
    if (!save()) {
      phase.loadShifted = !shifted;
      render();
      showFeedback('danger', 'Could not save.', 'The browser refused to save the data, so load shifting was NOT changed.');
      return;
    }
    render();
    showFeedback('success',
      shifted ? 'Load shifting active for ' + phase.name + '.' : phase.name + ' returned to normal load.',
      shifted
        ? 'Non-urgent AI workloads are marked as moved to off-peak hours. This is a simulation, so MW values are unchanged.'
        : 'AI workloads are marked as running at their normal times again (simulation).');
  }

  // =====================================================================
  // Events (no inline handlers)
  // =====================================================================

  // One listener for all card buttons, because the cards are redrawn after every action
  listEl.addEventListener('click', function (e) {
    const btn = e.target.closest('button');
    if (!btn || btn.disabled) return;
    if (btn.hasAttribute('data-approve')) approvePhase(btn.getAttribute('data-approve'));
    else if (btn.hasAttribute('data-hold')) holdPhase(btn.getAttribute('data-hold'));
  });

  if (loadSelect) {
    loadSelect.addEventListener('change', function () {
      loadPhaseId = loadSelect.value;
      renderLoadPanel();
    });
  }
  if (shiftBtn) shiftBtn.addEventListener('click', function () { setLoadShift(true); });
  if (restoreBtn) restoreBtn.addEventListener('click', function () { setLoadShift(false); });

  // Another tab (for example Planner) saved new data: reload it and redraw
  window.addEventListener('storage', function (e) {
    const key = (typeof STORAGE_KEY !== 'undefined') ? STORAGE_KEY : 'gridbridge_state_v1';
    if (e.key !== null && e.key !== key) return;
    refreshState();
    render();
    showFeedback('info', 'Data updated.', 'Another page changed the shared data, so the latest values are shown.');
  });

  // Coming back with the browser Back button can show an old copy of the page: reload the data
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) {
      refreshState();
      render();
    }
  });

  // First draw
  clearFeedback();
  render();
})();
