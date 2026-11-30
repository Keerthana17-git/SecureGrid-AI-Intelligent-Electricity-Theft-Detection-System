import { useCallback, useEffect, useRef, useState } from 'react';
import { playAlarm } from '../utils/sound.js';

const MAX_TOASTS = 4;
const MAX_LOG = 300;

// Turns the latest analysis of every location into alert events: a toast +
// log entry whenever a new issue appears, and a "resolved" entry when it clears.
// `sites` = [{ id, name, latest }]
export function useAlerts(sites, soundOn) {
  const [toasts, setToasts] = useState([]);
  const [log, setLog] = useState([]);
  const active = useRef(new Map());
  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;

  useEffect(() => {
    const current = sites.flatMap((s) =>
      (s.latest?.issues ?? []).map((i) => ({
        ...i,
        key: `${s.id}:${i.key}`,
        locId: s.id,
        location: s.name,
        ts: s.latest.ts,
      })),
    );
    if (!sites.some((s) => s.latest)) return;

    const now = new Map(current.map((i) => [i.key, i]));
    const stamp = Date.now();

    const fresh = current
      .filter((i) => !active.current.has(i.key))
      .map((i, n) => ({ ...i, id: `${i.key}-${stamp}-${n}`, time: new Date() }));

    const resolved = [...active.current.values()]
      .filter((i) => !now.has(i.key))
      .map((i, n) => ({
        ...i,
        key: `resolved-${i.key}`,
        id: `resolved-${i.key}-${stamp}-${n}`,
        level: 0,
        title: `Resolved: ${i.title}`,
        message: 'Readings are back within limits.',
        time: new Date(),
      }));

    active.current = now;

    if (fresh.length) {
      setToasts((t) => [...fresh, ...t].slice(0, MAX_TOASTS));
      if (soundRef.current) playAlarm(Math.max(...fresh.map((f) => f.level)));
    }
    if (fresh.length || resolved.length) {
      setLog((l) => [...fresh, ...resolved, ...l].slice(0, MAX_LOG));
    }
  }, [sites]);

  // Keep the siren going while theft is active anywhere
  const theftActive = sites.some((s) => s.latest?.level >= 4);
  useEffect(() => {
    if (!theftActive || !soundOn) return undefined;
    const id = setInterval(() => playAlarm(4), 6000);
    return () => clearInterval(id);
  }, [theftActive, soundOn]);

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const clearLog = useCallback(() => setLog([]), []);

  return { toasts, log, dismiss, clearLog };
}
