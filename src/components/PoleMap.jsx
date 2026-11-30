import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Polyline, Popup, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import { LEVEL_COLORS } from '../services/detection.js';
import { fmt } from '../utils/format.js';

export const TILE_LAYERS = {
  dark: {
    label: 'Dark',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    className: 'tiles-dark',
  },
  street: {
    label: 'Street',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
  },
  satellite: {
    label: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
  },
};

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Icons are cached so markers keep their running animations between refreshes
const iconCache = new Map();
const cached = (key, make) => {
  if (!iconCache.has(key)) iconCache.set(key, make());
  return iconCache.get(key);
};

export function poleIcon(id, level, caption = '') {
  return cached(`pole|${id}|${level}|${caption}`, () => L.divIcon({
    className: '',
    iconSize: [44, 64],
    iconAnchor: [22, 58],
    popupAnchor: [0, -54],
    html: `
      <div class="map-pole level-${level}">
        <span class="map-pulse"></span>
        <span class="map-pulse delay"></span>
        <div class="map-pin"><span>${id}</span></div>
        <div class="map-stem"></div>
        ${caption ? `<div class="map-caption">${escapeHtml(caption)}</div>` : ''}
      </div>`,
  }));
}

const siteLabelIcon = (name, level) =>
  cached(`site|${name}|${level}`, () => L.divIcon({
    className: '',
    iconSize: [0, 0],
    html: `<div class="map-site level-${level}">${
      level >= 4 ? '<span class="map-theft-ring"></span>⚡ THEFT · ' : ''
    }${escapeHtml(name)}</div>`,
  }));

export function FitBounds({ points }) {
  const map = useMap();
  const key = points.map((p) => p.join(',')).join('|');
  useEffect(() => {
    if (points.length) map.fitBounds(points, { padding: [70, 70], maxZoom: 18 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map]);
  return null;
}

const distanceM = (a, b) => L.latLng(a.lat, a.lng).distanceTo(L.latLng(b.lat, b.lng));
export const formatDist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${m.toFixed(0)} m`);

function Site({ site }) {
  const { loc, latest } = site;
  const level = latest?.level ?? 0;
  const color = LEVEL_COLORS[level];
  const theft = level >= 4;
  const line = [
    [loc.poleA.lat, loc.poleA.lng],
    [loc.poleB.lat, loc.poleB.lng],
  ];
  const mid = [(loc.poleA.lat + loc.poleB.lat) / 2, (loc.poleA.lng + loc.poleB.lng) / 2];

  return (
    <>
      <Polyline positions={line} pathOptions={{ color, weight: 14, opacity: 0.2 }} />
      <Polyline
        key={`wire-${level}`}
        positions={line}
        pathOptions={{ color, weight: 4, className: `map-wire ${theft ? 'fast' : ''}` }}
      >
        <Tooltip sticky>
          {loc.name} · span {formatDist(distanceM(loc.poleA, loc.poleB))} · {fmt(latest?.v, 1)} V ·{' '}
          {fmt(latest?.i)} A · {latest?.status.label ?? '—'}
        </Tooltip>
      </Polyline>
      {[
        ['A', loc.poleA],
        ['B', loc.poleB],
      ].map(([id, pole]) => (
        <Marker key={id} position={[pole.lat, pole.lng]} icon={poleIcon(id, level)}>
          <Popup>
            <strong>
              {loc.name} · Pole {id}
            </strong>
            <br />
            Line: {fmt(latest?.v, 1)} V · {fmt(latest?.i)} A
            <br />
            Status: {latest?.status.label ?? '—'}
          </Popup>
        </Marker>
      ))}
      <Marker position={mid} icon={siteLabelIcon(loc.name, level)} />
    </>
  );
}

export default function PoleMap({ sites }) {
  const [layer, setLayer] = useState('dark');
  const points = sites.flatMap((s) => [
    [s.loc.poleA.lat, s.loc.poleA.lng],
    [s.loc.poleB.lat, s.loc.poleB.lng],
  ]);
  const worst = Math.max(0, ...sites.map((s) => s.latest?.level ?? 0));

  return (
    <div className={`card map-card level-${worst}`}>
      <div className="card-title">
        <span>Locations Map</span>
        <div className="seg">
          {Object.entries(TILE_LAYERS).map(([k, v]) => (
            <button key={k} className={layer === k ? 'active' : ''} onClick={() => setLayer(k)}>
              {v.label}
            </button>
          ))}
        </div>
      </div>
      <div className="map-wrap">
        <MapContainer center={points[0]} zoom={13} scrollWheelZoom className="map">
          <TileLayer key={layer} {...TILE_LAYERS[layer]} />
          <FitBounds points={points} />
          {sites.map((s) => (
            <Site key={s.id} site={s} />
          ))}
        </MapContainer>
        <div className="map-legend">
          <span>
            <i style={{ background: LEVEL_COLORS[0] }} /> Safe
          </span>
          <span>
            <i style={{ background: LEVEL_COLORS[2] }} /> Risk
          </span>
          <span>
            <i style={{ background: LEVEL_COLORS[4] }} /> Theft
          </span>
          {sites.map((s) => (
            <span key={s.id} className="map-dist">
              {s.loc.name}: {formatDist(distanceM(s.loc.poleA, s.loc.poleB))}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
