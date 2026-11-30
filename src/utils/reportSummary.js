// Totals shown on the Reports page and in the PDF.
// `groups` = one array of analyzed records per location.
export function summarize(groups) {
  const counts = [0, 0, 0, 0, 0];
  let maxI = 0;
  let peakStolen = 0;
  let sumV = 0;
  let sumI = 0;
  let n = 0;
  let events = 0;
  groups.forEach((g) =>
    g.forEach((r, k) => {
      counts[r.level]++;
      maxI = Math.max(maxI, r.i);
      peakStolen = Math.max(peakStolen, r.stolenW);
      sumV += r.v;
      sumI += r.i;
      n++;
      // consecutive theft readings of one location = one event
      if (r.level === 4 && (k === 0 || g[k - 1].level !== 4)) events++;
    }),
  );
  const d = n || 1;
  const firsts = groups.map((g) => g[0]?.ts).filter(Boolean).sort();
  const lasts = groups.map((g) => g[g.length - 1]?.ts).filter(Boolean).sort();
  return {
    total: n,
    counts,
    maxI,
    peakStolen,
    avgV: sumV / d,
    avgI: sumI / d,
    events,
    first: firsts[0],
    last: lasts[lasts.length - 1],
  };
}
