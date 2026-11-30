import Gauge from './Gauge.jsx';
import { LEVELS, LEVEL_COLORS } from '../services/detection.js';
import { fmt } from '../utils/format.js';

const WIRE = 'M120 74 Q400 150 680 74';
const TAP = 'M400 112 L400 160 Q400 176 430 182 L470 188';
const STATUS_ICON = ['✓', '!', '⚠', '⛔', '⚡'];

function Pole({ x, label, level }) {
  return (
    <g>
      <rect x={x - 5} y={60} width={10} height={170} rx={3} className="pole-post" />
      <rect x={x - 46} y={60} width={92} height={8} rx={3} className="pole-post" />
      {[-34, 0, 34].map((dx) => (
        <rect key={dx} x={x + dx - 4} y={50} width={8} height={12} rx={2} className="insulator" />
      ))}
      <circle cx={x} cy={74} r={13} className={`pole-glow level-${level}`} />
      <rect x={x - 22} y={232} width={44} height={8} rx={3} className="pole-base" />
      <text x={x} y={262} className="diagram-label">
        {label}
      </text>
    </g>
  );
}

// Line Span Monitor for one location: animated Pole A → Pole B line where the
// particle speed follows the current. On theft an illegal tap appears mid-span.
export default function LineDiagram({ site, thresholds: t }) {
  const { latest } = site;
  const level = latest?.level ?? 0;
  const theft = latest?.cs.level >= 4;
  const suspected = latest?.cs.level === 2;
  const color = LEVEL_COLORS[level];
  const current = latest?.i ?? 0;
  const dur = Math.max(0.6, Math.min(5, 8 / Math.max(current, 0.5)));
  const durKey = dur.toFixed(1);
  const particles = 7;
  const gradId = `glow-${site.id}`;

  return (
    <div className={`card span-card level-${level}`}>
      <div className="span-head">
        <div className="span-icon">
          <span className="loc-ring" />
          {STATUS_ICON[level]}
        </div>
        <div className="span-title">
          <div className="loc-name">{site.name}</div>
          <div className="loc-sub">
            Line Span Monitor · Pole A → Pole B · sheet “{site.loc.sheet}”
          </div>
        </div>
        <div className="span-status">{latest ? LEVELS[level].label : 'No data'}</div>
      </div>

      <svg viewBox="0 0 800 275" className="diagram-svg">
        <defs>
          <filter id={gradId} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="4" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <path d={WIRE} className="wire-shadow" />
        <path d={WIRE} className="wire" style={{ stroke: color }} filter={`url(#${gradId})`} />

        {Array.from({ length: particles }).map((_, k) => (
          <circle key={`${durKey}-${k}`} r="4.5" className="particle" style={{ fill: color }}>
            <animateMotion dur={`${durKey}s`} repeatCount="indefinite" begin={`${(-k * dur) / particles}s`} path={WIRE} />
          </circle>
        ))}

        {(theft || suspected) && (
          <g className={`tap ${theft ? 'tap-theft' : 'tap-suspect'}`}>
            <path d={TAP} className="tap-wire" />
            {theft &&
              [0, 1, 2].map((k) => (
                <circle key={k} r="4" className="tap-particle">
                  <animateMotion dur="1.2s" repeatCount="indefinite" begin={`${-k * 0.4}s`} path={TAP} />
                </circle>
              ))}
            <g transform="translate(470 160)">
              <path d="M0 22 L24 2 L48 22 Z" className="house-roof" />
              <rect x="6" y="22" width="36" height="28" className="house-body" />
              <rect x="19" y="34" width="10" height="16" className="house-door" />
            </g>
            <circle cx="400" cy="112" r="16" className="tap-ring" />
            <text x="400" y="100" className="tap-label">
              {theft ? '⚠ ILLEGAL TAP' : '? EXTRA LOAD'}
            </text>
          </g>
        )}

        <Pole x={120} label="Pole A" level={level} />
        <Pole x={680} label="Pole B" level={level} />

        <g className="diagram-reading">
          <text x={400} y={30}>
            {fmt(latest?.v, 1)} V · {fmt(latest?.i)} A
          </text>
        </g>
      </svg>

      <div className="span-gauges">
        <div className="pole-gauge">
          <div className="metric-label">Voltage</div>
          <Gauge
            value={latest?.v}
            min={0}
            max={300}
            unit="V"
            color={LEVEL_COLORS[latest?.vs.level ?? 0]}
            marks={[
              { value: t.vLow, color: LEVEL_COLORS[1] },
              { value: t.vHigh, color: LEVEL_COLORS[2] },
            ]}
          />
          <span className={`chip level-${latest?.vs.level ?? 0}`}>{latest?.vs.label ?? '—'}</span>
        </div>
        <div className="pole-gauge">
          <div className="metric-label">Current</div>
          <Gauge
            value={latest?.i}
            min={0}
            max={Math.ceil(t.iMax * 1.3)}
            unit="A"
            decimals={2}
            color={latest?.cs.level ? LEVEL_COLORS[latest.cs.level] : '#22d3ee'}
            marks={[
              { value: t.iNormalMax, color: LEVEL_COLORS[2] },
              { value: t.theftCurrent, color: LEVEL_COLORS[4] },
              { value: t.iMax, color: LEVEL_COLORS[3] },
            ]}
          />
          <span className={`chip level-${latest?.cs.level ?? 0}`}>{latest?.cs.label ?? '—'}</span>
        </div>
      </div>

      <div className="span-stats">
        <div>
          <div className="metric-label">Power</div>
          <div className="metric-value">
            {fmt(latest?.power, 0)} <small>W</small>
          </div>
        </div>
        <div>
          <div className="metric-label">Extra current</div>
          <div className="metric-value" style={{ color: latest?.excess ? LEVEL_COLORS[latest.cs.level] : undefined }}>
            {fmt(latest?.excess)} <small>A</small>
          </div>
        </div>
        <div>
          <div className="metric-label">Power stolen (est.)</div>
          <div className="metric-value" style={{ color: latest?.stolenW ? LEVEL_COLORS[4] : undefined }}>
            {fmt(latest?.stolenW, 0)} <small>W</small>
          </div>
        </div>
        <div>
          <div className="metric-label">Last reading</div>
          <div className="metric-ts">{latest?.ts ?? '—'}</div>
        </div>
      </div>

      {latest?.issues.length > 0 && (
        <div className="span-issues">
          {latest.issues.map((i) => (
            <span key={i.key} className={`chip level-${i.level}`}>
              {i.title}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
