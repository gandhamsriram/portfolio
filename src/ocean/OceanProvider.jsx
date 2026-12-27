import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createOcean } from './engine';
import { asset } from '../components/asset';
import Opening from '../components/Opening';

const OceanContext = createContext(null);
export const useOcean = () => useContext(OceanContext);

const STILLS = [
  [0.27, 'beach'],
  [0.62, 'lagoon'],
  [0.74, 'reef'],
  [0.84, 'wall'],
  [0.93, 'deep'],
  [1.5, 'twilight'],
  [2.1, 'sunset'],
];

/** Owns the single WebGL canvas behind every page, so moving between pages never reloads the ocean. */
export default function OceanProvider({ playIntro, children }) {
  const canvas = useRef(null);
  const engine = useRef(null);
  const wanted = useRef(null);
  const listeners = useRef(new Set());
  const [progress, setProgress] = useState(0);
  const [state, setState] = useState('loading');
  const [fallback, setFallback] = useState('beach');
  const failed = useRef(false);

  useEffect(() => {
    let off = false;
    const manual = /[?&]still/.test(window.location.search);
    createOcean({
      canvas: canvas.current,
      base: asset(''),
      playIntro,
      manual,
      cancelled: () => off,
      onProgress: (p) => !off && setProgress(p),
      onFrame: (f) => listeners.current.forEach((fn) => fn(f)),
    })
      .then((api) => {
        if (!api) return;
        if (off) {
          api.dispose();
          return;
        }
        engine.current = api;
        if (manual) window.__ocean = api;
        if (wanted.current) {
          if (playIntro && !wanted.current.jump) api.setTarget(wanted.current.at);
          else api.snap(wanted.current.at);
        }
        setState('ready');
      })
      .catch((error) => {
        console.error('The 3D ocean could not start, showing still images instead.', error);
        if (off) return;
        failed.current = true;
        setState('failed');
      });
    return () => {
      off = true;
      engine.current?.dispose();
      engine.current = null;
    };
    // the ocean starts once, for the whole visit
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const move = useCallback((at, jump) => {
    wanted.current = { at, jump };
    if (engine.current) engine.current[jump ? 'snap' : 'setTarget'](at);
    setFallback(STILLS.find((s) => at < s[0])?.[1] || 'sunset');
  }, []);
  const subscribe = useCallback((fn) => {
    listeners.current.add(fn);
    return () => listeners.current.delete(fn);
  }, []);
  const value = useMemo(
    () => ({
      setTarget: (at) => move(at, false),
      snap: (at) => move(at, true),
      skipIntro: () => engine.current?.skipIntro(),
      subscribe,
      state,
    }),
    [move, subscribe, state],
  );

  return (
    <OceanContext.Provider value={value}>
      <canvas ref={canvas} className="ocean" aria-hidden="true" />
      {state === 'failed' && <img className="ocean ocean-still" src={asset(`ocean/stills/${fallback}.jpg`)} alt="" />}
      {children}
      <Opening progress={progress} done={state !== 'loading'} />
    </OceanContext.Provider>
  );
}
