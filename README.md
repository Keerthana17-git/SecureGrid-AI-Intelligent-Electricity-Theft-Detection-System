# GridGuard: Electricity Theft Detection

React (JavaScript, no TypeScript, no Tailwind) dashboard that watches power lines at
**two locations**. Each location is a line span from **Pole A to Pole B** and sends
**one voltage and one current reading** to a Google Sheet. The app detects electricity theft
(more current than normal on the line) and voltage risks.

Pages:
- **Dashboard** (full width): overall status, an animated **Line Span Monitor** for both locations
  side by side, a map of both spans, active alerts, and live charts comparing the two locations
- **Reports**: full data history of both locations with theft and risk analysis, filters,
  and CSV/PDF download
- **Settings**: map location of Pole A and Pole B at each location

## Run

```bash
npm install
npm run dev
```

Open http://localhost:5173. With no sheet configured it runs in **demo mode** with
simulated data. Use the *Simulate* buttons for each location to trigger theft, low voltage and other alerts.

## Connect your Google Sheet

1. Make one spreadsheet with **two tabs**: `Sheet1` = Location 1, `Sheet2` = Location 2.
2. Each tab has these columns (keep the header row):

   | Timestamp           | Voltage | Current |
   |---------------------|---------|---------|
   | 2026-10-07 10:00:00 | 231.2   | 4.21    |

3. **Share → General access → Anyone with the link** (Viewer or Editor).
4. Paste the link in `.env`:

   ```
   VITE_SHEET_URL=https://docs.google.com/spreadsheets/d/XXXXXXXX/edit
   VITE_LOC1_SHEET=Sheet1
   VITE_LOC2_SHEET=Sheet2
   ```

5. Restart `npm run dev`.

> The tab names must match exactly. If a name is wrong, Google silently returns the first tab.

### Sending data from ESP32 / NodeMCU (optional)

In the sheet, open **Extensions → Apps Script**, paste the script below, then
**Deploy → New deployment → Web app** (Execute as: *Me*, Access: *Anyone*).

```js
function doGet(e) {
  var p = e.parameter;
  var tab = p.loc === '2' ? 'Sheet2' : 'Sheet1';
  SpreadsheetApp.getActive().getSheetByName(tab)
    .appendRow([new Date(), Number(p.v), Number(p.i)]);
  return ContentService.createTextOutput('OK');
}
```

Each location's device then calls:
`https://script.google.com/macros/s/<DEPLOYMENT_ID>/exec?loc=1&v=231.4&i=4.25`

## How detection works

An illegal hook on the line between Pole A and Pole B adds extra load, so the line draws
**more current than normal**. Each reading is checked against limits set in `.env`:

| Check | Rule | Result |
|---|---|---|
| **Theft** | current ≥ `VITE_THEFT_CURRENT` | Theft Detected |
| Above normal | current > `VITE_I_NORMAL_MAX` | Medium risk |
| Sudden rise | current jumps ≥ `VITE_SURGE_PERCENT` % over the average of the last 5 readings | High risk |
| Overload | current > `VITE_I_MAX` | High risk |
| Voltage | < `VITE_V_NO_SUPPLY` no supply · < `VITE_V_CRITICAL_LOW` critical · < `VITE_V_LOW` low · > `VITE_V_HIGH` high · > `VITE_V_CRITICAL_HIGH` critical | Low to high risk |

Estimated stolen power = (current − `VITE_I_NORMAL_MAX`) × voltage.

Alerts appear as animated toasts with a siren sound (mute it with the bell icon).
During theft there is also a pulsing red screen edge, a banner naming the location, an
"ILLEGAL TAP" animation on that location's line span and a flashing marker on the map.

## Configuration

- **`.env`**: sheet link, tab names, refresh rate, location names, default pole positions and
  **all thresholds**. Restart the dev server after editing it.
- **Settings page**: location names and the map position of Pole A and Pole B at each location.
  You can type coordinates, click the map, drag a pole, or use your current location.
  These are saved in the browser. **Reset to .env** brings back the `.env` defaults.
