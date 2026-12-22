/* Shared mock data + localStorage helper (Ankit)*/

/* Shared mock data + localStorage state manager for GridBridge (Owner: Ankit) */
const STORAGE_KEY = 'gridbridge_state_v1';

const DEFAULT_STATE = {
  selectedPhaseId: 'hall-1',
  limits: {
    maxGridMW: 25,
    maxNoiseDb: 55
  },
  phases: [
    {
      id: 'hall-1',
      name: 'Hall 1 — Early AI Launch',
      requestedMW: 22,
      gridMW: 15,
      batteryMW: 7,
      coolingMode: 'Closed-Loop Liquid (Dry Cooler)',
      waterUse: 'Low (92% recycled)',
      noiseDb: 50,
      status: 'Pending Utility',
      loadShifted: false,
      permitStatus: 'Cleared'
    },
    {
      id: 'hall-2',
      name: 'Hall 2 — Expansion Phase',
      requestedMW: 32,
      gridMW: 25,
      batteryMW: 7,
      coolingMode: 'Closed-Loop Liquid (Dry Cooler)',
      waterUse: 'Low (90% recycled)',
      noiseDb: 59, // Triggers overload/noise alert by default
      status: 'Alert — Needs Adjustment',
      loadShifted: false,
      permitStatus: 'Noise Review'
    }
  ]
};

window.GridBridgeDB = {
  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_STATE);
      return JSON.parse(raw);
    } catch {
      return structuredClone(DEFAULT_STATE);
    }
  },
  save(state) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  },
  reset() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_STATE));
    return structuredClone(DEFAULT_STATE);
  }
};