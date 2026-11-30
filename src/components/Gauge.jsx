const R = 70;
const LEN = Math.PI * R;

// Semicircle gauge with an animated arc and needle.
export default function Gauge({ value, min, max, unit, color, decimals = 1, marks = [] }) {
  const safe = Number.isFinite(value) ? value : min;
  const pct = Math.min(1, Math.max(0, (safe - min) / (max - min)));
  const angle = -90 + 180 * pct;

  const markPos = (m) => {
    const p = Math.min(1, Math.max(0, (m.value - min) / (max - min)));
    const a = Math.PI * (1 - p);
    return { x1: 90 + Math.cos(a) * 60, y1: 90 - Math.sin(a) * 60, x2: 90 + Math.cos(a) * 80, y2: 90 - Math.sin(a) * 80 };
  };

  return (
    <div className="gauge">
      <svg viewBox="0 0 180 104">
        <path d="M20 90 A70 70 0 0 1 160 90" className="gauge-track" />
        <path
          d="M20 90 A70 70 0 0 1 160 90"
          className="gauge-fill"
          style={{ stroke: color, strokeDasharray: LEN, strokeDashoffset: LEN * (1 - pct) }}
        />
        {marks.map((m) => (
          <line key={m.value} {...markPos(m)} className="gauge-mark" style={{ stroke: m.color }} />
        ))}
        <g className="gauge-needle" style={{ transform: `rotate(${angle}deg)` }}>
          <line x1="90" y1="90" x2="90" y2="32" />
        </g>
        <circle cx="90" cy="90" r="6" className="gauge-hub" style={{ fill: color }} />
      </svg>
      <div className="gauge-value" style={{ color }}>
        {Number.isFinite(value) ? value.toFixed(decimals) : '—'}
        <span className="gauge-unit">{unit}</span>
      </div>
    </div>
  );
}
