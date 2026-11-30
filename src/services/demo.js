// Simulated pole readings, used when no Google Sheet is configured
// (or VITE_DEMO_MODE=true). Cycles through normal operation and fault
// scenarios so every alert type can be seen.

const CYCLE = [
  ['normal', 10],
  ['theft', 8],
  ['normal', 8],
  ['lowVoltage', 6],
  ['normal', 8],
  ['surge', 5],
  ['normal', 6],
  ['overload', 5],
  ['normal', 8],
  ['highVoltage', 5],
];

export const DEMO_SCENARIOS = [
  { key: 'normal', label: 'Normal' },
  { key: 'theft', label: 'Theft' },
  { key: 'lowVoltage', label: 'Low voltage' },
  { key: 'highVoltage', label: 'High voltage' },
  { key: 'overload', label: 'Overload' },
  { key: 'surge', label: 'Above normal' },
];

const jitter = (n) => (Math.random() - 0.5) * 2 * n;
const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

const formatTs = (date) => {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())} ${p(date.getHours())}:${p(date.getMinutes())}:${p(date.getSeconds())}`;
};

// `offset` shifts the scenario cycle so each location behaves differently.
export function createDemoSource(refreshSec, offset = 0) {
  let tick = offset * 13;
  let cycleIdx = offset % CYCLE.length;
  let scenario = CYCLE[cycleIdx][0];
  let left = CYCLE[cycleIdx][1];

  const reading = (date) => {
    tick++;
    // normal household load on the span: ~3–4.4 A
    let i = 3.7 + Math.sin(tick / 7) * 0.6 + jitter(0.12);
    let v = 231 + jitter(2.5);

    switch (scenario) {
      case 'theft':
        i += 2.8 + Math.random() * 0.8; // illegal hook adds load
        v -= 5;
        break;
      case 'lowVoltage':
        v = 196 + jitter(4);
        break;
      case 'highVoltage':
        v = 258 + jitter(3);
        break;
      case 'overload':
        i = 11.2 + jitter(0.3);
        v -= 8;
        break;
      case 'surge':
        i = 5.4 + jitter(0.2);
        break;
      default:
        break;
    }

    if (--left <= 0) {
      cycleIdx = (cycleIdx + 1) % CYCLE.length;
      [scenario, left] = CYCLE[cycleIdx];
    }

    return { ts: formatTs(date), v: round(v, 1), i: round(Math.max(0, i)) };
  };

  return {
    // Fake past readings so Reports has history on first load
    seed(count) {
      const rows = [];
      const start = Date.now() - count * refreshSec * 1000;
      for (let k = 0; k < count; k++) {
        rows.push({ ...reading(new Date(start + k * refreshSec * 1000)), row: k + 2 });
      }
      return rows;
    },
    next() {
      return reading(new Date());
    },
    setScenario(key) {
      scenario = key;
      left = 10;
    },
    get scenario() {
      return scenario;
    },
  };
}
