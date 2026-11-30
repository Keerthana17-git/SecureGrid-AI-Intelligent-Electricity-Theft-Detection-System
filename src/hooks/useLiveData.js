import { useCallback, useEffect, useRef, useState } from 'react';
import { CONFIG, DEFAULT_LOCATIONS } from '../config.js';
import { extractSheetId, fetchSheet } from '../services/sheets.js';
import { createDemoSource } from '../services/demo.js';

const DEMO_MAX_ROWS = 2000;
const SHEETS = DEFAULT_LOCATIONS.map((l) => l.sheet);
const empty = () => SHEETS.map(() => []);

// Polls Google Sheets (or the demo generator) and returns the full row
// history of every location: rowsByLoc[k] = [{ ts, row, v, i }]
export function useLiveData() {
  const sheetId = extractSheetId(CONFIG.sheetUrl);
  const isDemo = CONFIG.demoMode || !sheetId;

  const [rowsByLoc, setRowsByLoc] = useState(empty);
  const [errors, setErrors] = useState(() => SHEETS.map(() => null));
  const [status, setStatus] = useState({
    state: 'connecting',
    message: isDemo ? 'Starting demo data…' : 'Connecting to Google Sheets…',
    lastUpdated: null,
  });
  const [scenarios, setScenarios] = useState(() => SHEETS.map(() => 'normal'));
  const demoRef = useRef([]);

  useEffect(() => {
    let cancelled = false;
    let timer;

    if (isDemo) {
      demoRef.current = SHEETS.map((_, k) => createDemoSource(CONFIG.refreshSec, k * 3));
      setRowsByLoc(demoRef.current.map((src) => src.seed(120)));
    }

    const tick = async () => {
      if (isDemo) {
        setRowsByLoc((prev) =>
          prev.map((rows, k) =>
            [...rows, { ...demoRef.current[k].next(), row: rows.length + 2 }].slice(-DEMO_MAX_ROWS),
          ),
        );
        setScenarios(demoRef.current.map((s) => s.scenario));
        setStatus({ state: 'demo', message: 'Demo data (no sheet configured)', lastUpdated: new Date() });
      } else {
        const results = await Promise.allSettled(SHEETS.map((name) => fetchSheet(sheetId, name)));
        if (cancelled) return;
        setRowsByLoc((prev) => results.map((r, k) => (r.status === 'fulfilled' ? r.value : prev[k])));
        const errs = results.map((r, k) => (r.status === 'rejected' ? `${SHEETS[k]}: ${r.reason.message}` : null));
        setErrors(errs);
        const failed = errs.filter(Boolean);
        const noData = results.every((r) => r.status === 'fulfilled' && !r.value.length);
        setStatus({
          state: failed.length ? 'error' : noData ? 'empty' : 'live',
          message: failed.length ? failed.join(' · ') : noData ? 'Sheet has no readings yet' : 'Live from Google Sheets',
          lastUpdated: new Date(),
        });
      }
      if (!cancelled) timer = setTimeout(tick, CONFIG.refreshSec * 1000);
    };

    tick();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isDemo, sheetId]);

  const setScenario = useCallback((locIndex, key) => {
    demoRef.current[locIndex]?.setScenario(key);
    setScenarios((s) => s.map((v, k) => (k === locIndex ? key : v)));
  }, []);

  return { rowsByLoc, errors, status, isDemo, scenarios, setScenario };
}
