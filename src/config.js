// All configuration comes from .env (VITE_*). Restart `npm run dev` after
// editing .env. Only the pole map locations can be changed from the
// Settings page – those are saved in the browser (localStorage).
// There are two locations; each is a Pole A → Pole B line span with its own
// sheet tab that sends one voltage + one current reading per row.

const env = import.meta.env;
const LOCATION_KEY = 'gridguard.locations.v2';

const num = (value, fallback) => {
  const n = parseFloat(value);
  return Number.isFinite(n) ? n : fallback;
};

export const CONFIG = {
  sheetUrl: env.VITE_SHEET_URL || '',
  refreshSec: Math.max(2, num(env.VITE_REFRESH_SECONDS, 5)),
  historySize: Math.max(5, num(env.VITE_HISTORY_SIZE, 40)),
  demoMode: env.VITE_DEMO_MODE === 'true',
  soundEnabled: env.VITE_SOUND_ENABLED !== 'false',
  thresholds: {
    vNominal: num(env.VITE_V_NOMINAL, 230),
    vNoSupply: num(env.VITE_V_NO_SUPPLY, 50),
    vCriticalLow: num(env.VITE_V_CRITICAL_LOW, 190),
    vLow: num(env.VITE_V_LOW, 207),
    vHigh: num(env.VITE_V_HIGH, 253),
    vCriticalHigh: num(env.VITE_V_CRITICAL_HIGH, 265),
    iNormalMax: num(env.VITE_I_NORMAL_MAX, 5),
    theftCurrent: num(env.VITE_THEFT_CURRENT, 6),
    iMax: num(env.VITE_I_MAX, 10),
    iMinActive: num(env.VITE_I_MIN_ACTIVE, 0.1),
    surgePercent: num(env.VITE_SURGE_PERCENT, 40),
  },
};

const location = (n, fallback) => ({
  id: `L${n}`,
  name: env[`VITE_LOC${n}_NAME`] || `Location ${n}`,
  sheet: env[`VITE_LOC${n}_SHEET`] || `Sheet${n}`,
  poleA: {
    name: 'Pole A',
    lat: num(env[`VITE_LOC${n}_POLE_A_LAT`], fallback.a[0]),
    lng: num(env[`VITE_LOC${n}_POLE_A_LNG`], fallback.a[1]),
  },
  poleB: {
    name: 'Pole B',
    lat: num(env[`VITE_LOC${n}_POLE_B_LAT`], fallback.b[0]),
    lng: num(env[`VITE_LOC${n}_POLE_B_LNG`], fallback.b[1]),
  },
});

export const DEFAULT_LOCATIONS = [
  location(1, { a: [12.971599, 77.594566], b: [12.97215, 77.59542] }),
  location(2, { a: [12.9352, 77.6245], b: [12.93578, 77.62535] }),
];

// Only name + coordinates are user editable; the sheet tab always comes from .env
export function loadLocations() {
  try {
    const saved = JSON.parse(localStorage.getItem(LOCATION_KEY) || 'null');
    if (!Array.isArray(saved)) return DEFAULT_LOCATIONS;
    return DEFAULT_LOCATIONS.map((def, k) => {
      const s = saved[k] || {};
      return {
        ...def,
        name: s.name || def.name,
        poleA: { ...def.poleA, lat: s.poleA?.lat ?? def.poleA.lat, lng: s.poleA?.lng ?? def.poleA.lng },
        poleB: { ...def.poleB, lat: s.poleB?.lat ?? def.poleB.lat, lng: s.poleB?.lng ?? def.poleB.lng },
      };
    });
  } catch {
    return DEFAULT_LOCATIONS;
  }
}

export function saveLocations(locations) {
  try {
    localStorage.setItem(
      LOCATION_KEY,
      JSON.stringify(locations.map((l) => ({ name: l.name, poleA: l.poleA, poleB: l.poleB }))),
    );
  } catch {
    /* storage unavailable – kept for this session only */
  }
}

export function clearLocations() {
  try {
    localStorage.removeItem(LOCATION_KEY);
  } catch {
    /* ignore */
  }
}
