import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import { LEVELS } from '../services/detection.js';
import { summarize } from './reportSummary.js';

// Builds a printable A4 (landscape) PDF of the Reports view:
// header, summary, per-location summary, readings table, alert log and
// the thresholds that were used.

const LEVEL_RGB = [
  [34, 197, 94],
  [234, 179, 8],
  [249, 115, 22],
  [239, 68, 68],
  [255, 45, 85],
];
const LEVEL_TINT = [
  [255, 255, 255],
  [254, 249, 225],
  [255, 239, 225],
  [254, 228, 228],
  [255, 222, 228],
];
const NAVY = [11, 18, 34];
const CYAN = [8, 145, 178];
const TEXT = [30, 41, 59];
const MUTED = [100, 116, 139];
const LINE = [226, 232, 240];

// Built-in PDF fonts only cover basic Latin, so replace typographic symbols.
const clean = (value) =>
  String(value ?? '')
    .replace(/[—–]/g, '-')
    .replace(/→/g, '->')
    .replace(/≈/g, '~')
    .replace(/·/g, '|')
    .replace(/…/g, '...')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7E]/g, '');

const f = (n, d = 2) => (Number.isFinite(n) ? n.toFixed(d) : '-');

export function downloadPdfReport({ fileName, scopeLabel, filterLabel, sites, rows, log, thresholds: t }) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 12;
  const generated = new Date().toLocaleString();
  const groups = sites.map((s) => s.records);
  const s = summarize(groups);

  // ---------- header ----------
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, W, 26, 'F');
  doc.setFillColor(...CYAN);
  doc.rect(0, 26, W, 1.2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('GridGuard', M, 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text('Electricity Theft Detection Report', M, 19);
  doc.setFontSize(9);
  doc.text(clean(`Generated: ${generated}`), W - M, 12, { align: 'right' });
  doc.text(clean(`Scope: ${scopeLabel}   |   Filter: ${filterLabel}`), W - M, 19, { align: 'right' });

  let y = 36;
  doc.setTextColor(...MUTED);
  doc.setFontSize(9);
  doc.text(clean(`Period: ${s.first ?? '-'}  to  ${s.last ?? '-'}`), M, y);
  y += 6;

  // ---------- summary boxes ----------
  const boxes = [
    ['Total readings', String(s.total), `${sites.length} location${sites.length === 1 ? '' : 's'}`],
    ['Theft events', String(s.events), `${s.counts[4]} readings flagged`],
    ['Risk readings', String(s.counts[1] + s.counts[2] + s.counts[3]), `Low ${s.counts[1]} | Med ${s.counts[2]} | High ${s.counts[3]}`],
    ['Max current', `${f(s.maxI)} A`, `Peak stolen ~ ${f(s.peakStolen, 0)} W`],
    ['Average', `${f(s.avgV, 1)} V | ${f(s.avgI)} A`, 'Across all readings'],
  ];
  const gap = 4;
  const bw = (W - 2 * M - gap * (boxes.length - 1)) / boxes.length;
  boxes.forEach(([label, value, sub], k) => {
    const x = M + k * (bw + gap);
    doc.setDrawColor(...LINE);
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(x, y, bw, 22, 2, 2, 'FD');
    doc.setFillColor(...(k === 1 ? LEVEL_RGB[4] : CYAN));
    doc.rect(x, y, bw, 1.2, 'F');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(label.toUpperCase(), x + 4, y + 6.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(...(k === 1 && s.events ? LEVEL_RGB[4] : TEXT));
    doc.text(clean(value), x + 4, y + 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(clean(sub), x + 4, y + 19);
  });
  y += 32;

  const tableDefaults = {
    theme: 'grid',
    margin: { left: M, right: M, top: 16, bottom: 14 },
    styles: { fontSize: 8, cellPadding: 1.8, textColor: TEXT, lineColor: LINE, lineWidth: 0.2 },
    headStyles: { fillColor: NAVY, textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  };

  // Starts a new page when the section (heading + first rows) would not fit
  const sectionTitle = (title, need = 30) => {
    if (y > H - need) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...TEXT);
    doc.text(title, M, y);
    y += 2.5;
  };

  // ---------- per-location summary ----------
  sectionTitle('Location summary', 45);
  autoTable(doc, {
    ...tableDefaults,
    startY: y,
    pageBreak: 'avoid',
    head: [['Location', 'Sheet', 'Readings', 'Theft events', 'Theft readings', 'Risk readings', 'Max current (A)', 'Avg voltage (V)', 'Latest status']],
    body: sites.map((site) => {
      const ls = summarize([site.records]);
      return [
        clean(site.name),
        clean(site.loc.sheet),
        ls.total,
        ls.events,
        ls.counts[4],
        ls.counts[1] + ls.counts[2] + ls.counts[3],
        f(ls.maxI),
        f(ls.avgV, 1),
        site.latest ? site.latest.status.label : 'No data',
      ];
    }),
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 8) {
        const site = sites[data.row.index];
        const lvl = site.latest?.level ?? 0;
        data.cell.styles.textColor = LEVEL_RGB[lvl];
        data.cell.styles.fontStyle = 'bold';
      }
    },
  });
  y = doc.lastAutoTable.finalY + 9;

  // ---------- readings ----------
  sectionTitle(`Readings (${rows.length})`);
  autoTable(doc, {
    ...tableDefaults,
    startY: y,
    head: [['#', 'Location', 'Timestamp', 'Voltage (V)', 'Current (A)', 'Power (W)', 'Extra (A)', 'Voltage status', 'Current status', 'Status', 'Issues']],
    body: rows.length
      ? rows.map(({ r, n, site }) => [
          n,
          clean(site.name),
          clean(r.ts),
          f(r.v, 1),
          f(r.i),
          f(r.power, 0),
          f(r.excess),
          r.vs.label,
          r.cs.label,
          r.status.label,
          clean(r.issues.map((i) => i.title).join(', ') || '-'),
        ])
      : [[{ content: 'No readings in this view.', colSpan: 11, styles: { halign: 'center', textColor: MUTED } }]],
    columnStyles: {
      0: { cellWidth: 10, halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right', fontStyle: 'bold' },
      5: { halign: 'right' },
      6: { halign: 'right' },
      10: { cellWidth: 58 },
    },
    didParseCell: (data) => {
      if (data.section !== 'body' || !rows.length) return;
      const { r } = rows[data.row.index];
      if (r.level > 0) data.cell.styles.fillColor = LEVEL_TINT[r.level];
      const col = data.column.index;
      const lvl = col === 7 ? r.vs.level : col === 8 ? r.cs.level : col === 9 ? r.level : null;
      if (lvl != null && lvl > 0) {
        data.cell.styles.textColor = LEVEL_RGB[lvl];
        data.cell.styles.fontStyle = 'bold';
      }
      if (col === 9 && r.level === 0) data.cell.styles.textColor = LEVEL_RGB[0];
    },
  });
  y = doc.lastAutoTable.finalY + 9;

  // ---------- alert log ----------
  sectionTitle(`Alert log (${log.length})`);
  autoTable(doc, {
    ...tableDefaults,
    startY: y,
    head: [['Detected at', 'Location', 'Reading time', 'Severity', 'Alert', 'Details']],
    body: log.length
      ? log.map((e) => [
          clean(e.time.toLocaleString()),
          clean(e.location),
          clean(e.ts),
          e.level ? LEVELS[e.level].label : 'Resolved',
          clean(e.title),
          clean(e.message),
        ])
      : [[{ content: 'No alerts were recorded while the dashboard was open.', colSpan: 6, styles: { halign: 'center', textColor: MUTED } }]],
    columnStyles: { 5: { cellWidth: 100 } },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 3 && log.length) {
        data.cell.styles.textColor = LEVEL_RGB[log[data.row.index].level];
        data.cell.styles.fontStyle = 'bold';
      }
    },
  });
  y = doc.lastAutoTable.finalY + 9;

  // ---------- thresholds ----------
  sectionTitle('Detection limits used (.env)', 80);
  autoTable(doc, {
    ...tableDefaults,
    startY: y,
    tableWidth: 150,
    pageBreak: 'avoid',
    head: [['Check', 'Limit']],
    body: [
      ['Theft detected when current is at or above', `${t.theftCurrent} A`],
      ['Above normal when current is over', `${t.iNormalMax} A`],
      ['Overload when current is over', `${t.iMax} A`],
      ['Sudden rise vs average of last 5 readings', `${t.surgePercent} %`],
      ['Voltage normal range', `${t.vLow} - ${t.vHigh} V (nominal ${t.vNominal} V)`],
      ['Critical low / critical high voltage', `< ${t.vCriticalLow} V / > ${t.vCriticalHigh} V`],
      ['No supply below', `${t.vNoSupply} V`],
    ],
  });

  // ---------- footer on every page ----------
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...LINE);
    doc.line(M, H - 9, W - M, H - 9);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(clean(`GridGuard - Electricity Theft Detection | ${scopeLabel} | generated ${generated}`), M, H - 5);
    doc.text(`Page ${p} of ${pages}`, W - M, H - 5, { align: 'right' });
  }

  doc.save(fileName);
}
