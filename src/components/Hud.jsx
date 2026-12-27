import React, { useEffect, useRef } from 'react';
import { useOcean } from '../ocean/OceanProvider';
import profile from '../content/profile';

/** Opening title, scene captions and the depth reading. Written straight to the DOM, once per frame. */
export default function Hud({ quiet }) {
  const { subscribe, state } = useOcean();
  const title = useRef(null);
  const hint = useRef(null);
  const cap = useRef(null);
  const depth = useRef(null);
  const splitLeft = useRef(null);
  const splitRight = useRef(null);
  const knowMe = useRef(null);
  const shown = useRef('');
  const calm = useRef(quiet);
  calm.current = quiet;

  useEffect(
    () =>
      subscribe((f) => {
        // the ocean can report one last frame while this page is being replaced
        if (!title.current) return;
        title.current.style.opacity = f.g > 0.12 ? 0 : f.title;
        // Smooth bidirectional opacity driven by BOTH real 3D diver proximity AND Home->About scroll progress
        let splitOpacity = 0;
        if (!calm.current && f.v > 0.88 && f.u <= 0.02 && f.t < 0.21) {
          // Entry fade as GSR opening settles onto the beach
          const entry = Math.max(0, Math.min(1, (f.v - 0.88) / 0.08));
          // Symmetric Home -> About exit/re-entry fade (about starts at S = 0.335)
          const aboutFade = 1 - Math.max(0, Math.min(1, (f.S - 0.26) / 0.065));
          // Real 3D screen-space proximity fade so names never overlap the diver
          let prox = 1;
          if (f.diverScreen && f.diverScreen.inFront && splitLeft.current && splitRight.current) {
            const leftRect = splitLeft.current.getBoundingClientRect();
            const rightRect = splitRight.current.getBoundingClientRect();
            const dx = f.diverScreen.x;
            const diverHalfW = Math.min(72, Math.max(42, window.innerWidth * 0.045));
            const minGap = Math.min(dx - diverHalfW - leftRect.right, rightRect.left - (dx + diverHalfW));
            prox = Math.max(0, Math.min(1, (minGap - 12) / 98));
          }
          splitOpacity = entry * aboutFade * prox;
        }
        if (splitLeft.current) splitLeft.current.style.opacity = splitOpacity.toFixed(3);
        if (splitRight.current) splitRight.current.style.opacity = splitOpacity.toFixed(3);
        // "↓ Scroll Down to Know Me" caption: appears on Home after initial hint clears, fades out symmetrically before About
        let knowOpacity = 0;
        if (!calm.current && f.v > 0.9 && f.u <= 0.02 && f.t < 0.21) {
          const afterHint = Math.max(0, Math.min(1, (f.g - 0.08) / 0.06));
          const beforeAbout = 1 - Math.max(0, Math.min(1, (f.S - 0.25) / 0.06));
          knowOpacity = afterHint * beforeAbout;
        }
        if (knowMe.current) knowMe.current.style.opacity = knowOpacity.toFixed(3);
        hint.current.style.opacity = f.hint;
        depth.current.style.opacity = f.depth > 0 && !calm.current ? 1 : 0;
        depth.current.textContent = `${f.depth} m`;
        const c = calm.current ? null : f.caption;
        cap.current.style.opacity = c ? 1 : 0;
        if (c && c.title !== shown.current) {
          shown.current = c.title;
          cap.current.children[0].textContent = c.title;
          cap.current.children[1].textContent = c.text;
        }
      }),
    [subscribe],
  );

  return (
    <>
      <h1 ref={title} className="hud-title">
        {profile.name}
      </h1>
      <span ref={splitLeft} className="hud-split hud-split-left" style={{ opacity: 0 }} aria-hidden="true">
        SriRam
      </span>
      <span ref={splitRight} className="hud-split hud-split-right" style={{ opacity: 0 }} aria-hidden="true">
        Gandham
      </span>
      <p ref={hint} className="hud-hint" style={{ opacity: state === 'failed' ? 1 : 0 }}>
        Scroll to gear up and dive
      </p>
      <p ref={knowMe} className="hud-scroll-know" style={{ opacity: 0 }}>
        <span className="hud-scroll-arrow" aria-hidden="true">↓</span> Scroll Down to Know Me
      </p>
      <div ref={cap} className="hud-cap" style={{ opacity: 0 }}>
        <strong />
        <span />
      </div>
      <div ref={depth} className="hud-depth" style={{ opacity: 0 }} aria-hidden="true">
        0 m
      </div>
    </>
  );
}
