import { timeOf } from '../utils/format.js';

const PAGES = [
  { key: 'dashboard', label: 'Dashboard', icon: '▦' },
  { key: 'reports', label: 'Reports', icon: '☰' },
  { key: 'settings', label: 'Settings', icon: '⚙' },
];

const STATE_LABEL = {
  live: 'Live',
  demo: 'Demo',
  error: 'Error',
  empty: 'No data',
  connecting: 'Connecting',
};

export default function Header({ page, onNavigate, status, soundOn, onToggleSound, level }) {
  return (
    <header className="header">
      <div className="brand">
        <div className={`brand-logo level-${level}`}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M13 2 4 14h7l-1 8 9-12h-7z" />
          </svg>
        </div>
        <div>
          <div className="brand-name">GridGuard</div>
          <div className="brand-sub">Electricity Theft Detection</div>
        </div>
      </div>

      <nav className="nav">
        {PAGES.map((p) => (
          <button
            key={p.key}
            className={`nav-btn ${page === p.key ? 'active' : ''}`}
            onClick={() => onNavigate(p.key)}
          >
            <span className="nav-icon">{p.icon}</span>
            {p.label}
          </button>
        ))}
      </nav>

      <div className="header-right">
        <div className={`conn conn-${status.state}`} title={status.message}>
          <span className="conn-dot" />
          <span className="conn-label">{STATE_LABEL[status.state] || status.state}</span>
          <span className="conn-time">{timeOf(status.lastUpdated)}</span>
        </div>
        <button
          className={`icon-btn ${soundOn ? '' : 'muted'}`}
          onClick={onToggleSound}
          title={soundOn ? 'Mute alarm' : 'Unmute alarm'}
        >
          {soundOn ? '🔔' : '🔕'}
        </button>
      </div>
    </header>
  );
}
