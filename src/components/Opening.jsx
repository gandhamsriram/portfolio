import React from 'react';
import { asset } from './asset';
import Ring from './Ring';

/** Shown while the ocean loads. The picture is a frame of the scene itself, so the hand-over is seamless. */
export default function Opening({ progress, done }) {
  const pct = Math.round(progress * 100);
  return (
    <div
      className={`opening ${done ? 'is-done' : ''}`}
      role="status"
      aria-label={done ? undefined : `Loading ${pct}%`}
      aria-hidden={done}
    >
      <picture>
        <source media="(max-aspect-ratio: 1/1)" srcSet={asset('ocean/stills/opening-tall.jpg')} />
        <img src={asset('ocean/stills/opening.jpg')} alt="GSR" />
      </picture>
      <div className="opening-load">
        <Ring value={progress} size={64}>
          <span>{pct}</span>
        </Ring>
      </div>
    </div>
  );
}
