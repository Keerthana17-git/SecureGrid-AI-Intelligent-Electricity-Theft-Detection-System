// Reads pole readings from a Google Spreadsheet using the public
// "gviz" CSV export. The sheet must be shared as "Anyone with the link".
//
// One tab per location, one reading per row:
//   Timestamp | Voltage | Current
// Header names are matched loosely ("volt", "curr"/"amp", "time"/"date").
// Without a header, columns are read as [Timestamp, Voltage, Current]
// (or [Voltage, Current] when there are only two columns).

export function extractSheetId(input) {
  if (!input) return null;
  const text = input.trim();
  const match = text.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match) return match[1];
  return /^[a-zA-Z0-9-_]{25,}$/.test(text) ? text : null;
}

function parseCSV(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

// Reads a plain number cell, allowing a unit after it ("230.5", "4.2 A").
// Anything else (dates, text) is rejected instead of being half-parsed.
const toNumber = (value) => {
  if (value == null) return NaN;
  const m = String(value).trim().match(/^(-?\d+(?:\.\d+)?)\s*[a-zA-Z]*$/);
  return m ? parseFloat(m[1]) : NaN;
};

function detectColumns(firstRow) {
  const lower = firstRow.map((c) => c.trim().toLowerCase());
  const isTime = (c) => /time|date/.test(c);
  // Time columns are skipped so "Timestamp" (contains "amp") is never taken as current
  const find = (re) => lower.findIndex((c) => !isTime(c) && re.test(c));
  const v = find(/volt|^v$|vrms/);
  const i = find(/curr|amp|^i$|irms/);
  if (v !== -1 && i !== -1) return { hasHeader: true, v, i, t: lower.findIndex(isTime) };
  if (firstRow.length >= 3) return { hasHeader: false, t: 0, v: 1, i: 2 };
  return { hasHeader: false, t: -1, v: 0, i: 1 };
}

// Returns every valid row of the tab: [{ ts, row, v, i }]
export async function fetchSheet(sheetId, sheetName) {
  const url =
    `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv` +
    `&sheet=${encodeURIComponent(sheetName)}`;

  let res;
  try {
    res = await fetch(url, { cache: 'no-store' });
  } catch {
    throw new Error('Network error – cannot reach Google Sheets');
  }
  if (!res.ok) {
    throw new Error(
      [401, 403, 404].includes(res.status)
        ? `Sheet not accessible (HTTP ${res.status}). Share it as "Anyone with the link".`
        : `Google Sheets error (HTTP ${res.status})`,
    );
  }
  const text = await res.text();
  if (/^\s*</.test(text)) {
    throw new Error('Sheet is private. Share it as "Anyone with the link".');
  }

  const rows = parseCSV(text).filter((r) => r.some((c) => c.trim() !== ''));
  if (!rows.length) return [];

  const cols = detectColumns(rows[0]);
  const body = cols.hasHeader ? rows.slice(1) : rows;

  const readings = [];
  body.forEach((r, idx) => {
    const v = toNumber(r[cols.v]);
    const i = toNumber(r[cols.i]);
    if (!Number.isFinite(v) || !Number.isFinite(i)) return;
    const ts = cols.t >= 0 && r[cols.t] ? r[cols.t].trim() : `Row ${idx + 1}`;
    readings.push({ ts, row: idx + (cols.hasHeader ? 2 : 1), v, i });
  });
  return readings;
}
