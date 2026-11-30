import { useEffect } from 'react';
import { LEVELS } from '../services/detection.js';

const ICONS = ['✓', 'ℹ', '⚠', '⛔', '⚡'];
const DURATION = [5000, 6000, 8000, 10000, 14000];

function Toast({ toast, onDismiss }) {
  const duration = DURATION[toast.level];
  useEffect(() => {
    const id = setTimeout(() => onDismiss(toast.id), duration);
    return () => clearTimeout(id);
  }, [toast.id, duration, onDismiss]);

  return (
    <div className={`toast level-${toast.level}`} role="alert">
      <div className="toast-icon">{ICONS[toast.level]}</div>
      <div className="toast-body">
        <div className="toast-tag">
          {LEVELS[toast.level].label}
          {toast.location && <span className="toast-loc">📍 {toast.location}</span>}
        </div>
        <div className="toast-title">{toast.title}</div>
        <div className="toast-msg">{toast.message}</div>
      </div>
      <button className="toast-close" onClick={() => onDismiss(toast.id)} aria-label="Dismiss">
        ×
      </button>
      <div className="toast-progress" style={{ animationDuration: `${duration}ms` }} />
    </div>
  );
}

export default function AlertToasts({ toasts, onDismiss }) {
  return (
    <div className="toasts">
      {toasts.map((t) => (
        <Toast key={t.id} toast={t} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
