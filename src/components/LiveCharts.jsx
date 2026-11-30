import { useMemo } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const SERIES_COLORS = ['#22d3ee', '#a78bfa'];

const shortTs = (ts) => {
  const m = String(ts).match(/(\d{1,2}:\d{2}(:\d{2})?)/);
  return m ? m[1] : ts;
};

const tooltipStyle = {
  contentStyle: {
    background: 'rgba(10,16,30,.95)',
    border: '1px solid rgba(148,163,184,.25)',
    borderRadius: 10,
    fontSize: 12,
  },
  labelStyle: { color: '#94a3b8' },
};

// Current and voltage of both locations, aligned on their latest readings.
export default function LiveCharts({ sites, thresholds: t, historySize }) {
  const data = useMemo(() => {
    const recent = sites.map((s) => s.records.slice(-historySize));
    const n = Math.max(0, ...recent.map((r) => r.length));
    return Array.from({ length: n }, (_, k) => {
      const point = {};
      recent.forEach((r, s) => {
        const rec = r[r.length - n + k];
        if (!rec) return;
        point.t = point.t ?? shortTs(rec.ts);
        point[`i${s}`] = rec.i;
        point[`v${s}`] = rec.v;
      });
      return point;
    });
  }, [sites, historySize]);

  const lines = (prefix) =>
    sites.map((s, k) => (
      <Line
        key={s.id}
        type="monotone"
        dataKey={`${prefix}${k}`}
        name={s.name}
        stroke={SERIES_COLORS[k % SERIES_COLORS.length]}
        strokeWidth={2}
        dot={false}
        isAnimationActive={false}
      />
    ));

  return (
    <div className="charts">
      <div className="card chart-card">
        <div className="card-title">
          <span>Current (A) — both locations</span>
        </div>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
            <CartesianGrid stroke="rgba(148,163,184,.1)" vertical={false} />
            <XAxis dataKey="t" tick={{ fill: '#64748b', fontSize: 11 }} minTickGap={30} />
            <YAxis tick={{ fill: '#64748b', fontSize: 11 }} domain={[0, 'auto']} />
            <Tooltip {...tooltipStyle} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <ReferenceLine y={t.iNormalMax} stroke="#f97316" strokeDasharray="4 4" label={{ value: 'Normal max', fill: '#f97316', fontSize: 10, position: 'insideBottomRight' }} />
            <ReferenceLine y={t.theftCurrent} stroke="#ff2d55" strokeDasharray="4 4" label={{ value: 'Theft', fill: '#ff2d55', fontSize: 10, position: 'insideTopRight' }} />
            <ReferenceLine y={t.iMax} stroke="#ef4444" strokeDasharray="2 6" label={{ value: 'Overload', fill: '#ef4444', fontSize: 10, position: 'insideTopRight' }} />
            {lines('i')}
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="card chart-card">
        <div className="card-title">
          <span>Voltage (V) — both locations</span>
        </div>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
            <CartesianGrid stroke="rgba(148,163,184,.1)" vertical={false} />
            <XAxis dataKey="t" tick={{ fill: '#64748b', fontSize: 11 }} minTickGap={30} />
            <YAxis tick={{ fill: '#64748b', fontSize: 11 }} domain={['auto', 'auto']} />
            <Tooltip {...tooltipStyle} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <ReferenceLine y={t.vLow} stroke="#eab308" strokeDasharray="4 4" label={{ value: 'Low', fill: '#eab308', fontSize: 10, position: 'insideBottomRight' }} />
            <ReferenceLine y={t.vHigh} stroke="#f97316" strokeDasharray="4 4" label={{ value: 'High', fill: '#f97316', fontSize: 10, position: 'insideTopRight' }} />
            {lines('v')}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
