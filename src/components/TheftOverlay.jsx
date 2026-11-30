import { fmt } from '../utils/format.js';

// Full-screen red pulse + banner while theft is active at any location.
export default function TheftOverlay({ sites, onOpen }) {
  const thefts = sites.filter((s) => s.latest?.level >= 4);
  if (!thefts.length) return null;
  return (
    <>
      <div className="theft-vignette" />
      <button className="theft-banner" onClick={onOpen}>
        <span className="theft-banner-icon">⚡</span>
        <span>
          ELECTRICITY THEFT DETECTED —{' '}
          {thefts
            .map((s) => `${s.name}: ${fmt(s.latest.i)} A on line (+${fmt(s.latest.excess)} A) ≈ ${fmt(s.latest.stolenW, 0)} W stolen`)
            .join(' · ')}
        </span>
        <span className="theft-banner-icon">⚡</span>
      </button>
    </>
  );
}
