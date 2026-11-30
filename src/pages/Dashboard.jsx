import LineDiagram from '../components/LineDiagram.jsx';
import PoleMap from '../components/PoleMap.jsx';
import LiveCharts from '../components/LiveCharts.jsx';
import { DEMO_SCENARIOS } from '../services/demo.js';
import { LEVELS } from '../services/detection.js';
import { fmt, timeOf } from '../utils/format.js';

const HERO_TEXT = [
  'All locations are within limits. Line currents are normal.',
  'Minor deviation detected. Keep monitoring.',
  'Abnormal readings detected. Inspection recommended.',
  'Dangerous condition on a line. Immediate attention required.',
  'Extra current is being drawn — someone is taking power illegally!',
];
const HERO_ICON = ['✓', '!', '⚠', '⛔', '⚡'];

function StatusHero({ sites }) {
  const level = Math.max(0, ...sites.map((s) => s.latest?.level ?? 0));
  const hasData = sites.some((s) => s.latest);
  const worst = sites.filter((s) => (s.latest?.level ?? 0) === level && level > 0).map((s) => s.name);
  const issues = sites.reduce((n, s) => n + (s.latest?.issues.length ?? 0), 0);
  const stolen = sites.reduce((n, s) => n + (s.latest?.stolenW ?? 0), 0);
  const readings = sites.reduce((n, s) => n + s.records.length, 0);

  return (
    <section className={`hero level-${level}`}>
      <div className="hero-icon-wrap">
        <span className="hero-ring" />
        <span className="hero-ring r2" />
        <div className="hero-icon">{HERO_ICON[level]}</div>
      </div>
      <div className="hero-text">
        <div className="hero-kicker">Network status · {sites.length} locations</div>
        <div className="hero-title">
          {hasData ? LEVELS[level].label : 'Waiting for data…'}
          {worst.length > 0 && <span className="hero-where"> — {worst.join(', ')}</span>}
        </div>
        <div className="hero-desc">{hasData ? HERO_TEXT[level] : 'No readings received yet.'}</div>
      </div>
      <div className="hero-stats">
        <div>
          <div className="metric-value">{issues}</div>
          <div className="metric-label">Active issues</div>
        </div>
        <div>
          <div className="metric-value" style={{ color: stolen ? 'var(--l4)' : undefined }}>
            {fmt(stolen, 0)}
            <small> W</small>
          </div>
          <div className="metric-label">Power stolen now</div>
        </div>
        <div>
          <div className="metric-value">{readings}</div>
          <div className="metric-label">Readings</div>
        </div>
      </div>
    </section>
  );
}

function IssuesPanel({ sites, log }) {
  const issues = sites.flatMap((s) => (s.latest?.issues ?? []).map((i) => ({ ...i, location: s.name, id: `${s.id}:${i.key}` })));
  issues.sort((a, b) => b.level - a.level);
  return (
    <div className="card issues-card">
      <div className="card-title">
        <span>Active issues — all locations</span>
        <span className={`chip level-${issues[0]?.level ?? 0}`}>{issues.length}</span>
      </div>
      <div className="issues">
        {!issues.length && <div className="empty">✓ No active issues</div>}
        {issues.map((i) => (
          <div key={i.id} className={`issue level-${i.level}`}>
            <div className="issue-dot" />
            <div>
              <div className="issue-loc">📍 {i.location}</div>
              <div className="issue-title">{i.title}</div>
              <div className="issue-msg">{i.message}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="card-title sub">
        <span>Recent alerts</span>
      </div>
      <div className="feed">
        {!log.length && <div className="empty">No alerts yet</div>}
        {log.slice(0, 10).map((e) => (
          <div key={e.id} className={`feed-item level-${e.level}`}>
            <span className="feed-time">{timeOf(e.time)}</span>
            <span className="feed-loc">{e.location}</span>
            <span className="feed-title">{e.title}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Dashboard({ sites, log, status, errors, demo, thresholds, historySize }) {
  return (
    <div className="page dashboard">
      {status.state === 'error' && (
        <div className="notice error">
          <strong>Data source error:</strong> {status.message}
        </div>
      )}
      {demo.isDemo && (
        <div className="notice demo">
          <span>
            <strong>Demo mode</strong> — simulated readings. Set <code>VITE_SHEET_URL</code> in <code>.env</code> to use
            your Google Sheet.
          </span>
          <span className="demo-rows">
            {sites.map((s) => (
              <span key={s.id} className="demo-btns">
                <strong>{s.name}:</strong>
                {DEMO_SCENARIOS.map((sc) => (
                  <button
                    key={sc.key}
                    className={`pill ${demo.scenarios[s.index] === sc.key ? 'active' : ''}`}
                    onClick={() => demo.setScenario(s.index, sc.key)}
                  >
                    {sc.label}
                  </button>
                ))}
              </span>
            ))}
          </span>
        </div>
      )}

      <StatusHero sites={sites} />

      <section className="span-grid">
        {sites.map((s) => (
          <div key={s.id} className="span-col">
            {errors[s.index] && <div className="notice error small">⚠ {errors[s.index]}</div>}
            <LineDiagram site={s} thresholds={thresholds} />
          </div>
        ))}
      </section>

      <section className="grid-map">
        <PoleMap sites={sites} />
        <IssuesPanel sites={sites} log={log} />
      </section>

      <LiveCharts sites={sites} thresholds={thresholds} historySize={historySize} />
    </div>
  );
}
