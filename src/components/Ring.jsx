import React from 'react';

/** Circular progress. value runs 0..1; barRef lets the ocean drive it without re-rendering. */
export default function Ring({ value = 0, size = 96, stroke = 3, barRef, children, className = '' }) {
  return (
    <span className={`ring ${className}`} style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="46" className="ring-track" strokeWidth={(stroke * 100) / size} />
        <circle
          ref={barRef}
          cx="50"
          cy="50"
          r="46"
          pathLength="1"
          className="ring-bar"
          strokeWidth={(stroke * 100) / size}
          strokeDasharray="1"
          strokeDashoffset={1 - value}
        />
      </svg>
      <span className="ring-in">{children}</span>
    </span>
  );
}

/** Slowly turning broken ring, the one repeated ornament of the site. */
export const Orbit = ({ slow }) => (
  <svg className={`orbit ${slow ? 'slow' : ''}`} viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="49" strokeDasharray="74 12 40 9 60 13" />
    <circle cx="50" cy="1" r="1.6" className="orbit-dot" />
  </svg>
);
