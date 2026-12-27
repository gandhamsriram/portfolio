import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { asset } from './asset';
import { useOcean } from '../ocean/OceanProvider';

export const SECTIONS = [
  ['home', 'Home'],
  ['about', 'About'],
  ['skills', 'Skills'],
  ['experience', 'Experience'],
  ['projects', 'Projects'],
  ['education', 'Education'],
  ['certifications', 'Certifications'],
  ['resume', 'Resume'],
  ['activities', 'Extra-Curricular Activities'],
  ['contact', 'Contact'],
];

const NavContext = createContext(null);
export const useDiveNav = () => useContext(NavContext);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Jumps between sections and pages behind a wash of water, so the camera never races through the whole dive. */
export function DiveNavProvider({ children }) {
  const [wash, setWash] = useState(null);
  const [active, setActive] = useState('home');
  const busy = useRef(false);
  const navigate = useNavigate();
  const calm = useReducedMotion();
  const { skipIntro } = useOcean();

  const through = useCallback(
    async (event, change) => {
      if (busy.current) return;
      busy.current = true;
      const x = event?.clientX || window.innerWidth / 2;
      const y = event?.clientY || window.innerHeight / 2;
      setWash({ x, y });
      await wait(calm ? 160 : 480);
      skipIntro();
      change();
      await wait(260);
      setWash(null);
      busy.current = false;
    },
    [calm, skipIntro],
  );

  const go = useCallback(
    (section, event) => {
      const el = document.getElementById(section);
      // a neighbour is close enough to swim to; anything further goes behind the wash
      if (el && !calm && Math.abs((section === 'home' ? 0 : el.offsetTop) - window.scrollY) < window.innerHeight * 3.2) {
        skipIntro();
        window.scrollTo({ top: section === 'home' ? 0 : el.offsetTop, behavior: 'smooth' });
        el.querySelector('h2')?.focus({ preventScroll: true });
        return undefined;
      }
      return through(event, () => {
        if (document.getElementById('journey')) landOn(section);
        else navigate('/', { state: { section } });
      });
    },
    [through, navigate, calm, skipIntro],
  );
  const open = useCallback((path, event) => through(event, () => navigate(path)), [through, navigate]);
  const value = useMemo(() => ({ go, open, active, setActive }), [go, open, active]);

  const at = wash && `${wash.x}px ${wash.y}px`;
  return (
    <NavContext.Provider value={value}>
      {children}
      <AnimatePresence>
        {wash && (
          <motion.div
            key="wash"
            className="wash"
            style={{ backgroundImage: `url(${asset('ocean/stills/wash.jpg')})` }}
            initial={calm ? { opacity: 0 } : { clipPath: `circle(0% at ${at})`, opacity: 1 }}
            animate={calm ? { opacity: 1 } : { clipPath: `circle(150% at ${at})`, opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.6 } }}
            transition={{ duration: calm ? 0.15 : 0.5, ease: [0.5, 0, 0.3, 1] }}
          />
        )}
      </AnimatePresence>
    </NavContext.Provider>
  );
}

/** Scroll straight to a section and tell the ocean to be there already. */
export function landOn(section) {
  const el = document.getElementById(section);
  if (!el) return;
  window.scrollTo({ top: section === 'home' ? 0 : el.offsetTop, behavior: 'instant' });
  window.dispatchEvent(new CustomEvent('dive:land'));
  el.querySelector('h2')?.focus({ preventScroll: true });
}
