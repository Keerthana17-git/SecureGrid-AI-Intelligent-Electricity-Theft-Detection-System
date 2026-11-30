import { Fragment, useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, Marker, Polyline, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { DEFAULT_LOCATIONS } from '../config.js';
import { FitBounds, formatDist, poleIcon, TILE_LAYERS } from '../components/PoleMap.jsx';

const POLES = ['poleA', 'poleB'];
const POLE_ID = { poleA: 'A', poleB: 'B' };

const toForm = (locations) =>
  locations.map((l) => ({
    name: l.name,
    poleA: { lat: String(l.poleA.lat), lng: String(l.poleA.lng) },
    poleB: { lat: String(l.poleB.lat), lng: String(l.poleB.lng) },
  }));

const validCoord = (lat, lng) =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

function ClickToPlace({ onPick }) {
  useMapEvents({ click: (e) => onPick(e.latlng) });
  return null;
}

export default function Settings({ locations, onSave, onReset }) {
  const [form, setForm] = useState(() => toForm(locations));
  const [active, setActive] = useState({ loc: 0, pole: 'poleA' });
  const [layer, setLayer] = useState('street');
  const [saved, setSaved] = useState(false);
  const [geoMsg, setGeoMsg] = useState('');
  const [fitKey, setFitKey] = useState(0);

  useEffect(() => setForm(toForm(locations)), [locations]);

  // parsed[k] = { name, poleA:{lat,lng,ok}, poleB:{lat,lng,ok} }
  const parsed = useMemo(
    () =>
      form.map((f) => {
        const p = (pole) => {
          const lat = parseFloat(f[pole].lat);
          const lng = parseFloat(f[pole].lng);
          return { lat, lng, ok: validCoord(lat, lng) };
        };
        return { name: f.name.trim(), poleA: p('poleA'), poleB: p('poleB') };
      }),
    [form],
  );

  const valid = parsed.every((l) => l.name && l.poleA.ok && l.poleB.ok);
  const activeLabel = `${parsed[active.loc]?.name || `Location ${active.loc + 1}`} · Pole ${POLE_ID[active.pole]}`;

  const update = (loc, field, value, pole) => {
    setSaved(false);
    setForm((f) =>
      f.map((l, k) => {
        if (k !== loc) return l;
        return pole ? { ...l, [pole]: { ...l[pole], [field]: value } } : { ...l, [field]: value };
      }),
    );
  };

  const place = (loc, pole, lat, lng) => {
    setSaved(false);
    setForm((f) =>
      f.map((l, k) => (k === loc ? { ...l, [pole]: { lat: lat.toFixed(6), lng: lng.toFixed(6) } } : l)),
    );
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoMsg('Location is not available in this browser.');
      return;
    }
    setGeoMsg('Getting your location…');
    const target = active;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        place(target.loc, target.pole, pos.coords.latitude, pos.coords.longitude);
        setGeoMsg('Set to your current location.');
      },
      () => setGeoMsg('Could not get your location (permission denied?).'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const save = () => {
    if (!valid) return;
    onSave(
      locations.map((loc, k) => ({
        ...loc,
        name: parsed[k].name,
        poleA: { ...loc.poleA, lat: parsed[k].poleA.lat, lng: parsed[k].poleA.lng },
        poleB: { ...loc.poleB, lat: parsed[k].poleB.lat, lng: parsed[k].poleB.lng },
      })),
    );
    setSaved(true);
  };

  const reset = () => {
    onReset();
    setForm(toForm(DEFAULT_LOCATIONS));
    setSaved(false);
    setFitKey((k) => k + 1);
  };

  const points = parsed.flatMap((l) => POLES.filter((p) => l[p].ok).map((p) => [l[p].lat, l[p].lng]));
  const focusPoints = (() => {
    const l = parsed[active.loc];
    const pts = POLES.filter((p) => l[p].ok).map((p) => [l[p].lat, l[p].lng]);
    return pts.length ? pts : points;
  })();
  const center = points[0] ?? [DEFAULT_LOCATIONS[0].poleA.lat, DEFAULT_LOCATIONS[0].poleA.lng];

  return (
    <div className="page settings">
      <div className="page-head">
        <div>
          <h1>Settings</h1>
          <p>
            Map location of the two poles at each location. Select a pole, then click the map, drag its marker or
            type the coordinates.
          </p>
        </div>
      </div>

      <div className="settings-grid">
        <div className="card settings-form">
          {parsed.map((l, k) => {
            const dist =
              l.poleA.ok && l.poleB.ok ? L.latLng(l.poleA.lat, l.poleA.lng).distanceTo(L.latLng(l.poleB.lat, l.poleB.lng)) : null;
            return (
              <div key={k} className={`loc-form ${active.loc === k ? 'active' : ''}`}>
                <div className="loc-form-head">
                  <div className="pole-badge level-0">{k + 1}</div>
                  <label className="grow">
                    Location name
                    <input value={form[k].name} onChange={(e) => update(k, 'name', e.target.value)} />
                  </label>
                </div>
                <div className="muted small">
                  Data from sheet tab “{locations[k].sheet}”{dist != null && <> · span {formatDist(dist)}</>}
                </div>

                {POLES.map((pole) => {
                  const isActive = active.loc === k && active.pole === pole;
                  return (
                    <div
                      key={pole}
                      className={`pole-form ${isActive ? 'active' : ''}`}
                      onClick={() => setActive({ loc: k, pole })}
                    >
                      <div className="pole-form-head">
                        <div className="pole-mini">{POLE_ID[pole]}</div>
                        <div className="strong">
                          Pole {POLE_ID[pole]} {pole === 'poleA' ? '— sending end' : '— receiving end'}
                        </div>
                        <div className="muted small push">{isActive ? '● click map to place' : 'select'}</div>
                      </div>
                      <div className="two">
                        <label>
                          Latitude
                          <input
                            className={l[pole].ok ? '' : 'invalid'}
                            value={form[k][pole].lat}
                            inputMode="decimal"
                            onChange={(e) => update(k, 'lat', e.target.value, pole)}
                          />
                        </label>
                        <label>
                          Longitude
                          <input
                            className={l[pole].ok ? '' : 'invalid'}
                            value={form[k][pole].lng}
                            inputMode="decimal"
                            onChange={(e) => update(k, 'lng', e.target.value, pole)}
                          />
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}

          <button className="btn ghost full" onClick={useMyLocation}>
            📍 Use my current location for {activeLabel}
          </button>
          {geoMsg && <div className="muted small">{geoMsg}</div>}

          <div className="settings-actions">
            <button className="btn primary" onClick={save} disabled={!valid}>
              {saved ? '✓ Saved' : 'Save locations'}
            </button>
            <button className="btn ghost" onClick={reset}>
              Reset to .env
            </button>
          </div>
        </div>

        <div className="card settings-map">
          <div className="card-title">
            <span>
              Placing: <span className="accent">{activeLabel}</span>
            </span>
            <div className="seg">
              <button onClick={() => setFitKey((k) => k + 1)} title="Zoom to selected location">
                ⌖ Zoom to location
              </button>
              {Object.entries(TILE_LAYERS).map(([k, v]) => (
                <button key={k} className={layer === k ? 'active' : ''} onClick={() => setLayer(k)}>
                  {v.label}
                </button>
              ))}
            </div>
          </div>
          <div className="map-wrap">
            <MapContainer center={center} zoom={14} className="map tall">
              <TileLayer key={layer} {...TILE_LAYERS[layer]} />
              <FitBounds key={fitKey} points={fitKey ? focusPoints : points} />
              <ClickToPlace onPick={(ll) => place(active.loc, active.pole, ll.lat, ll.lng)} />
              {parsed.map((l, k) => (
                <Fragment key={k}>
                  {l.poleA.ok && l.poleB.ok && (
                    <Polyline
                      positions={[
                        [l.poleA.lat, l.poleA.lng],
                        [l.poleB.lat, l.poleB.lng],
                      ]}
                      pathOptions={{ color: active.loc === k ? '#22d3ee' : '#a78bfa', weight: 4, dashArray: '8 8' }}
                    />
                  )}
                  {POLES.filter((p) => l[p].ok).map((pole) => {
                    const isActive = active.loc === k && active.pole === pole;
                    return (
                      <Marker
                        key={pole}
                        position={[l[pole].lat, l[pole].lng]}
                        icon={poleIcon(POLE_ID[pole], isActive ? 1 : 0, l.name || `Location ${k + 1}`)}
                        draggable
                        eventHandlers={{
                          click: () => setActive({ loc: k, pole }),
                          dragend: (e) => {
                            const ll = e.target.getLatLng();
                            setActive({ loc: k, pole });
                            place(k, pole, ll.lat, ll.lng);
                          },
                        }}
                      />
                    );
                  })}
                </Fragment>
              ))}
            </MapContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
