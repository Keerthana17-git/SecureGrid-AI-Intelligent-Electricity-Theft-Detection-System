import { useMemo, useState } from 'react';
import { LEVELS, LEVEL_COLORS } from '../services/detection.js';
import { downloadFile, fileStamp, fmt, toCSV } from '../utils/format.js';
import { summarize } from '../utils/reportSummary.js';
import { downloadPdfReport } from '../utils/pdfReport.js';
import { CONFIG } from '../config.js';

const PAGE_SIZES = [25, 50, 100];

const FILTER_LABELS = {
  all: 'All statuses',
  theft: 'Theft only',
  risk: 'Any risk',
  high: 'High risk',
  medium: 'Medium risk',
  low: 'Low risk',
  safe: 'Safe',
};

const REPORT_HEADERS = [
  'S.No',
  'Location',
  'Sheet Row',
  'Timestamp',
  'Voltage (V)',
  'Current (A)',
  'Power (W)',
  'Voltage Status',
  'Current Status',
  'Extra Current (A)',
  'Est. Power Stolen (W)',
  'Overall Status',
  'Issues',
];

const recordRow = ({ r, n, site }) => [
  n,
  site.name,
  r.row,
  r.ts,
  r.v,
  r.i,
  r.power.toFixed(0),
  r.vs.label,
  r.cs.label,
  r.excess.toFixed(2),
  r.stolenW.toFixed(0),
  r.status.label,
  r.issues.map((i) => i.title).join('; '),
];

const slug = (s) => s.replace(/\s+/g, '-').toLowerCase();

function Summary({ groups }) {
  const s = useMemo(() => summarize(groups), [groups]);

  return (
    <>
      <section className="report-stats">
        <div className="card stat">
          <div className="metric-label">Total readings</div>
          <div className="metric-value">{s.total}</div>
          <div className="stat-sub">
            {s.first ?? '—'} → {s.last ?? '—'}
          </div>
        </div>
        <div className="card stat stat-theft">
          <div className="metric-label">Theft events</div>
          <div className="metric-value">{s.events}</div>
          <div className="stat-sub">{s.counts[4]} readings flagged</div>
        </div>
        <div className="card stat">
          <div className="metric-label">Risk readings</div>
          <div className="metric-value">{s.counts[1] + s.counts[2] + s.counts[3]}</div>
          <div className="stat-sub">
            Low {s.counts[1]} · Med {s.counts[2]} · High {s.counts[3]}
          </div>
        </div>
        <div className="card stat">
          <div className="metric-label">Max current</div>
          <div className="metric-value">
            {fmt(s.maxI)} <small>A</small>
          </div>
          <div className="stat-sub">Peak stolen ≈ {fmt(s.peakStolen, 0)} W</div>
        </div>
        <div className="card stat">
          <div className="metric-label">Average voltage / current</div>
          <div className="metric-value">
            {fmt(s.avgV, 1)} <small>V</small> · {fmt(s.avgI)} <small>A</small>
          </div>
          <div className="stat-sub">Across all readings in view</div>
        </div>
      </section>

      {/* <div className="card distribution">
        <div className="card-title">
          <span>Status distribution</span>
        </div>
        <div className="dist-bar">
          {s.counts.map((c, lvl) =>
            c ? (
              <div
                key={lvl}
                className="dist-seg"
                style={{ flexGrow: c, background: LEVEL_COLORS[lvl] }}
                title={`${LEVELS[lvl].label}: ${c}`}
              />
            ) : null,
          )}
        </div>
        <div className="dist-legend">
          {LEVELS.map((l) => (
            <span key={l.level}>
              <i style={{ background: LEVEL_COLORS[l.level] }} /> {l.label}{' '}
              {s.total ? ((s.counts[l.level] / s.total) * 100).toFixed(1) : 0}%
            </span>
          ))}
        </div>
      </div> */}
    </>
  );
}

export default function Reports({ sites, log, onClearLog }) {
  const [scope, setScope] = useState('all');
  const [tab, setTab] = useState('history');
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [newestFirst, setNewestFirst] = useState(true);
  const [pageSize, setPageSize] = useState(25);
  const [page, setPage] = useState(0);

  const scoped = useMemo(() => (scope === 'all' ? sites : sites.filter((s) => s.id === scope)), [sites, scope]);
  const groups = useMemo(() => scoped.map((s) => s.records), [scoped]);
  const scopedLog = useMemo(() => (scope === 'all' ? log : log.filter((e) => e.locId === scope)), [log, scope]);
  const scopeLabel = scope === 'all' ? 'all-locations' : slug(scoped[0]?.name ?? scope);

  // Every reading of every location in scope, numbered per location
  const numbered = useMemo(
    () => scoped.flatMap((site) => site.records.map((r, k) => ({ r, n: k + 1, site, key: `${site.id}-${k}` }))),
    [scoped],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = numbered.filter(({ r }) => {
      if (filter === 'risk' && !(r.level >= 1 && r.level <= 3)) return false;
      if (filter !== 'all' && filter !== 'risk' && r.status.key !== filter) return false;
      if (q && !String(r.ts).toLowerCase().includes(q) && !r.issues.some((i) => i.title.toLowerCase().includes(q))) return false;
      return true;
    });
    // Chronological across locations (sheet timestamps like "yyyy-mm-dd hh:mm:ss" sort as text)
    rows.sort((x, y) => (x.r.ts < y.r.ts ? -1 : x.r.ts > y.r.ts ? 1 : x.n - y.n));
    if (newestFirst) rows.reverse();
    return rows;
  }, [numbered, filter, query, newestFirst]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pages - 1);
  const visible = filtered.slice(current * pageSize, current * pageSize + pageSize);

  const exportReport = (rows, suffix) =>
    downloadFile(`theft-report-${scopeLabel}-${suffix}-${fileStamp()}.csv`, toCSV(REPORT_HEADERS, rows.map(recordRow)));

  const exportRaw = (site) =>
    downloadFile(
      `${slug(site.name)}-raw-${fileStamp()}.csv`,
      toCSV(
        ['Sheet Row', 'Timestamp', 'Voltage (V)', 'Current (A)'],
        site.records.map((r) => [r.row, r.ts, r.v, r.i]),
      ),
    );

  const exportLog = () =>
    downloadFile(
      `alert-log-${scopeLabel}-${fileStamp()}.csv`,
      toCSV(
        ['Detected At', 'Location', 'Reading Timestamp', 'Severity', 'Alert', 'Details'],
        scopedLog.map((e) => [
          e.time.toLocaleString(),
          e.location,
          e.ts,
          e.level ? LEVELS[e.level].label : 'Resolved',
          e.title,
          e.message,
        ]),
      ),
    );

  const exportPdf = () => {
    const parts = [FILTER_LABELS[filter]];
    if (query.trim()) parts.push(`search "${query.trim()}"`);
    downloadPdfReport({
      fileName: `theft-report-${scopeLabel}-${fileStamp()}.pdf`,
      scopeLabel: scope === 'all' ? 'All locations' : (scoped[0]?.name ?? scope),
      filterLabel: parts.join(', '),
      sites: scoped,
      rows: filtered,
      log: scopedLog,
      thresholds: CONFIG.thresholds,
    });
  };

  const switchScope = (v) => {
    setScope(v);
    setPage(0);
  };

  return (
    <div className="page reports">
      <div className="page-head">
        <div>
          <h1>Reports</h1>
          <p>Complete history of every location with theft and risk analysis for each reading.</p>
        </div>
        <div className="seg big">
          <button className={scope === 'all' ? 'active' : ''} onClick={() => switchScope('all')}>
            All locations
          </button>
          {sites.map((s) => (
            <button key={s.id} className={scope === s.id ? 'active' : ''} onClick={() => switchScope(s.id)}>
              <span className={`seg-dot level-${s.latest?.level ?? 0}`} />
              {s.name}
            </button>
          ))}
        </div>
      </div>

      <div className="downloads">
        <button className="btn primary" onClick={() => exportReport(numbered, 'full')} disabled={!numbered.length}>
          ⬇ Full report (CSV)
        </button>
        <button className="btn" onClick={() => exportReport(filtered, 'filtered')} disabled={!filtered.length}>
          ⬇ Filtered view
        </button>
        {scoped.map((s) => (
          <button key={s.id} className="btn" onClick={() => exportRaw(s)} disabled={!s.records.length}>
            ⬇ {s.name} raw data
          </button>
        ))}
        <button className="btn" onClick={exportLog} disabled={!scopedLog.length}>
          ⬇ Alert log
        </button>
        <button
          className="btn pdf"
          onClick={exportPdf}
          disabled={!numbered.length}
          title="PDF of the current view (location, filter and search)"
        >
          ⬇ PDF report
        </button>
      </div>

      <Summary groups={groups} />

      <div className="card table-card">
        <div className="table-toolbar">
          <div className="seg">
            <button className={tab === 'history' ? 'active' : ''} onClick={() => setTab('history')}>
              Data history ({numbered.length})
            </button>
            <button className={tab === 'alerts' ? 'active' : ''} onClick={() => setTab('alerts')}>
              Alert log ({scopedLog.length})
            </button>
          </div>

          {tab === 'history' ? (
            <div className="filters">
              <select
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value);
                  setPage(0);
                }}
              >
                <option value="all">All statuses</option>
                <option value="theft">Theft only</option>
                <option value="risk">Any risk</option>
                <option value="high">High risk</option>
                <option value="medium">Medium risk</option>
                <option value="low">Low risk</option>
                <option value="safe">Safe</option>
              </select>
              <input
                type="search"
                placeholder="Search time or issue…"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
              />
              <button className="btn ghost small" onClick={() => setNewestFirst((v) => !v)}>
                {newestFirst ? '↓ Newest first' : '↑ Oldest first'}
              </button>
            </div>
          ) : (
            <button className="btn ghost small" onClick={onClearLog} disabled={!log.length}>
              Clear log
            </button>
          )}
        </div>

        {tab === 'history' ? (
          <>
            <div className="table-scroll">
              <table className="table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Location</th>
                    <th>Timestamp</th>
                    <th>Voltage (V)</th>
                    <th>Current (A)</th>
                    <th>Power (W)</th>
                    <th>Extra (A)</th>
                    <th>Voltage status</th>
                    <th>Current status</th>
                    <th>Status</th>
                    <th>Issues</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map(({ r, n, site, key }) => (
                    <tr key={key} className={`row-level-${r.level}`} title={r.issues.map((i) => i.title).join('\n')}>
                      <td className="muted">{n}</td>
                      <td className="strong">{site.name}</td>
                      <td className="mono">{r.ts}</td>
                      <td className="mono">{fmt(r.v, 1)}</td>
                      <td className="mono strong">{fmt(r.i)}</td>
                      <td className="mono">{fmt(r.power, 0)}</td>
                      <td className="mono">{fmt(r.excess)}</td>
                      <td>
                        <span className={`chip level-${r.vs.level}`}>{r.vs.label}</span>
                      </td>
                      <td>
                        <span className={`chip level-${r.cs.level}`}>{r.cs.label}</span>
                      </td>
                      <td>
                        <span className={`chip solid level-${r.level}`}>{r.status.label}</span>
                      </td>
                      <td className="muted small">{r.issues.map((i) => i.title).join(', ') || '—'}</td>
                    </tr>
                  ))}
                  {!visible.length && (
                    <tr>
                      <td colSpan={12} className="empty">
                        No readings match.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="pager">
              <span>
                {filtered.length ? current * pageSize + 1 : 0}–{Math.min(filtered.length, (current + 1) * pageSize)} of{' '}
                {filtered.length}
              </span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(+e.target.value);
                  setPage(0);
                }}
              >
                {PAGE_SIZES.map((s) => (
                  <option key={s} value={s}>
                    {s} / page
                  </option>
                ))}
              </select>
              <button className="btn ghost small" disabled={current === 0} onClick={() => setPage(0)}>
                «
              </button>
              <button className="btn ghost small" disabled={current === 0} onClick={() => setPage(current - 1)}>
                ‹
              </button>
              <span className="pager-num">
                {current + 1} / {pages}
              </span>
              <button className="btn ghost small" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
                ›
              </button>
              <button className="btn ghost small" disabled={current >= pages - 1} onClick={() => setPage(pages - 1)}>
                »
              </button>
            </div>
          </>
        ) : (
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Detected at</th>
                  <th>Location</th>
                  <th>Reading time</th>
                  <th>Severity</th>
                  <th>Alert</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {scopedLog.map((e) => (
                  <tr key={e.id} className={`row-level-${e.level}`}>
                    <td className="mono">{e.time.toLocaleString()}</td>
                    <td className="strong">{e.location}</td>
                    <td className="mono">{e.ts}</td>
                    <td>
                      <span className={`chip solid level-${e.level}`}>{e.level ? LEVELS[e.level].label : 'Resolved'}</span>
                    </td>
                    <td className="strong">{e.title}</td>
                    <td className="muted">{e.message}</td>
                  </tr>
                ))}
                {!scopedLog.length && (
                  <tr>
                    <td colSpan={6} className="empty">
                      No alerts recorded in this session yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
