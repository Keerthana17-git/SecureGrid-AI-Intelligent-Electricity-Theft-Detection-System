// Theft & risk detection for one location (one voltage + one current reading
// per row, measured on the Pole A → Pole B line span).
//
// Theft: an illegal hook on the line draws extra load, so the line current
// rises above what the legal consumers normally draw.
//   I ≥ theftCurrent   → THEFT
//   I > iNormalMax     → SUSPECTED (more current than normal)
//   sudden jump of I vs recent average → possible tapping
// Voltage is classified as no supply / critical low / low / high / critical high,
// and current above iMax is an overload.

export const LEVELS = [
  { level: 0, key: 'safe', label: 'Safe' },
  { level: 1, key: 'low', label: 'Low Risk' },
  { level: 2, key: 'medium', label: 'Medium Risk' },
  { level: 3, key: 'high', label: 'High Risk' },
  { level: 4, key: 'theft', label: 'Theft Detected' },
];

export const LEVEL_COLORS = ['#22c55e', '#eab308', '#f97316', '#ef4444', '#ff2d55'];

export function classifyVoltage(v, t) {
  if (v < t.vNoSupply) return { key: 'NO_SUPPLY', label: 'No Supply', level: 3 };
  if (v < t.vCriticalLow) return { key: 'CRITICAL_LOW', label: 'Critical Low', level: 3 };
  if (v < t.vLow) return { key: 'LOW', label: 'Low', level: 1 };
  if (v > t.vCriticalHigh) return { key: 'CRITICAL_HIGH', label: 'Critical High', level: 3 };
  if (v > t.vHigh) return { key: 'HIGH', label: 'High', level: 2 };
  return { key: 'NORMAL', label: 'Normal', level: 0 };
}

export function classifyCurrent(i, t) {
  if (i >= t.theftCurrent) return { key: 'THEFT', label: 'Theft', level: 4 };
  if (i > t.iNormalMax) return { key: 'SUSPECTED', label: 'Above Normal', level: 2 };
  return { key: 'NORMAL', label: 'Normal', level: 0 };
}

const SURGE_WINDOW = 5;

function surgeAt(rows, idx, t) {
  if (idx < 3) return null;
  const prev = rows.slice(Math.max(0, idx - SURGE_WINDOW), idx);
  const avg = prev.reduce((s, r) => s + r.i, 0) / prev.length;
  if (avg < t.iMinActive) return null;
  const pct = ((rows[idx].i - avg) / avg) * 100;
  return pct >= t.surgePercent ? { pct, avg } : null;
}

function analyzeIndex(rows, idx, t) {
  const r = rows[idx];
  const vs = classifyVoltage(r.v, t);
  const cs = classifyCurrent(r.i, t);
  const excess = Math.max(0, r.i - t.iNormalMax);
  const issues = [];

  if (cs.level === 4) {
    issues.push({
      key: 'theft',
      level: 4,
      title: 'Electricity theft detected',
      message: `Line current ${r.i.toFixed(2)} A crossed the theft limit of ${t.theftCurrent} A — ${excess.toFixed(2)} A extra is being drawn between Pole A and Pole B.`,
    });
  } else if (cs.level === 2) {
    issues.push({
      key: 'suspected',
      level: 2,
      title: 'Current above normal',
      message: `Line current ${r.i.toFixed(2)} A is above the normal ${t.iNormalMax} A. Possible unauthorized load.`,
    });
  }

  const surge = surgeAt(rows, idx, t);
  if (surge && cs.level < 4) {
    issues.push({
      key: 'surge',
      level: 3,
      title: 'Sudden current rise',
      message: `Current jumped ${surge.pct.toFixed(0)}% (avg ${surge.avg.toFixed(2)} → ${r.i.toFixed(2)} A). Someone may have hooked onto the line.`,
    });
  }

  if (r.i > t.iMax) {
    issues.push({
      key: 'overload',
      level: 3,
      title: 'Line overload',
      message: `Current ${r.i.toFixed(2)} A exceeds the safe limit of ${t.iMax} A.`,
    });
  }

  if (vs.level > 0) {
    issues.push({
      key: `voltage-${vs.key}`,
      level: vs.level,
      title: `${vs.label} voltage`,
      message: `Voltage is ${r.v.toFixed(1)} V (nominal ${t.vNominal} V).`,
    });
  }

  const level = issues.reduce((m, x) => Math.max(m, x.level), 0);
  return {
    index: idx,
    ts: r.ts,
    row: r.row,
    v: r.v,
    i: r.i,
    power: r.v * r.i,
    vs,
    cs,
    excess,
    stolenW: cs.level >= 2 ? excess * r.v : 0,
    issues: issues.sort((x, y) => y.level - x.level),
    level,
    status: LEVELS[level],
  };
}

// Analyzes every sheet row of one location ({ ts, row, v, i }).
export function buildRecords(rows, t) {
  const records = new Array(rows.length);
  for (let k = 0; k < rows.length; k++) records[k] = analyzeIndex(rows, k, t);
  return records;
}
