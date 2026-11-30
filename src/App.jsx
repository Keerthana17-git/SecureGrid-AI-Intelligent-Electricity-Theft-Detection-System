import { useCallback, useEffect, useMemo, useState } from 'react';
import Header from './components/Header.jsx';
import AlertToasts from './components/AlertToasts.jsx';
import TheftOverlay from './components/TheftOverlay.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Reports from './pages/Reports.jsx';
import Settings from './pages/Settings.jsx';
import { CONFIG, clearLocations, DEFAULT_LOCATIONS, loadLocations, saveLocations } from './config.js';
import { useLiveData } from './hooks/useLiveData.js';
import { useAlerts } from './hooks/useAlerts.js';
import { buildRecords } from './services/detection.js';

const PAGES = ['dashboard', 'reports', 'settings'];
const pageFromHash = () => {
  const p = window.location.hash.replace('#/', '').replace('#', '');
  return PAGES.includes(p) ? p : 'dashboard';
};

export default function App() {
  const [page, setPage] = useState(pageFromHash);
  const [locations, setLocations] = useState(loadLocations);
  const [soundOn, setSoundOn] = useState(CONFIG.soundEnabled);

  useEffect(() => {
    const onHash = () => setPage(pageFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = useCallback((p) => {
    window.location.hash = `/${p}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const { rowsByLoc, errors, status, isDemo, scenarios, setScenario } = useLiveData();

  // Records depend only on the readings, so moving a pole on the map
  // does not re-run the analysis.
  const recordsByLoc = useMemo(
    () => rowsByLoc.map((rows) => buildRecords(rows, CONFIG.thresholds)),
    [rowsByLoc],
  );

  const sites = useMemo(
    () =>
      locations.map((loc, index) => {
        const records = recordsByLoc[index] ?? [];
        return {
          index,
          id: loc.id,
          name: loc.name,
          loc,
          records,
          latest: records.length ? records[records.length - 1] : null,
        };
      }),
    [locations, recordsByLoc],
  );

  const { toasts, log, dismiss, clearLog } = useAlerts(sites, soundOn);
  const worst = Math.max(0, ...sites.map((s) => s.latest?.level ?? 0));

  const saveLoc = (loc) => {
    setLocations(loc);
    saveLocations(loc);
  };
  const resetLoc = () => {
    clearLocations();
    setLocations(DEFAULT_LOCATIONS);
  };

  return (
    <div className={`app level-${worst}`}>
      <TheftOverlay
        sites={sites}
        onOpen={() => navigate('dashboard')}
      />
      <Header
        page={page}
        onNavigate={navigate}
        status={status}
        soundOn={soundOn}
        onToggleSound={() => setSoundOn((s) => !s)}
        level={worst}
      />
      <main className="main">
        {page === 'dashboard' && (
          <Dashboard
            sites={sites}
            log={log}
            status={status}
            errors={errors}
            thresholds={CONFIG.thresholds}
            historySize={CONFIG.historySize}
            demo={{ isDemo, scenarios, setScenario }}
          />
        )}
        {page === 'reports' && <Reports sites={sites} log={log} onClearLog={clearLog} />}
        {page === 'settings' && <Settings locations={locations} onSave={saveLoc} onReset={resetLoc} />}
      </main>
      <footer className="footer">
        GridGuard · refresh every {CONFIG.refreshSec}s · thresholds from <code>.env</code>
      </footer>
      <AlertToasts toasts={toasts} onDismiss={dismiss} />
    </div>
  );
}
