import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useOcean } from '../ocean/OceanProvider';
import { SECTIONS, useDiveNav } from './DiveNav';
import Ring from './Ring';

const two = (n) => String(n).padStart(2, '0');

/**
 * Top bar (logo, current section, menu) and the numbered rail on the left.
 * Both stay out of the way until the GSR opening has finished.
 */
export default function NavBar() {
  const { go, active } = useDiveNav();
  const { subscribe, state } = useOcean();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(pathname !== '/');
  const bar = useRef(null);
  const button = useRef(null);
  const here = pathname.startsWith('/projects') ? 'projects' : pathname.startsWith('/activities') ? 'activities' : active;
  const last = useRef('home');
  if (here) last.current = here;
  const current = last.current;
  const label = SECTIONS.find((s) => s[0] === current)?.[1];

  useEffect(
    () =>
      subscribe((f) => {
        if (bar.current) bar.current.style.strokeDashoffset = String(1 - Math.min(1, f.S / 2));
        if (f.v > 0.55) setShown(true);
      }),
    [subscribe],
  );
  useEffect(() => {
    if (!open) return undefined;
    const esc = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open]);

  const jump = (id) => (e) => {
    setOpen(false);
    go(id, e);
  };
  const cls = shown || state === 'failed' ? '' : 'is-waiting';
  return (
    <>
      <header className={`nav ${cls}`}>
        <button type="button" className="nav-mark" onClick={jump('home')} aria-label="GSR, back to the start">
          <Ring size={46} stroke={2.5} barRef={bar}>
            GSR
          </Ring>
        </button>
        <span className="nav-now" aria-live="polite">
          {label}
        </span>
        <button
          ref={button}
          type="button"
          className="nav-menu"
          aria-expanded={open}
          aria-controls="menu"
          onClick={() => setOpen(!open)}
        >
          <i className={open ? 'x' : ''} />
          <span className="sr">Menu</span>
        </button>
      </header>

      <nav className={`rail ${cls}`} aria-label="Sections">
        {SECTIONS.map(([id, name], i) => (
          <button type="button" key={id} onClick={jump(id)} aria-current={current === id ? 'true' : undefined}>
            {current === id && (
              <motion.span layoutId="here" className="rail-here" transition={{ type: 'spring', stiffness: 260, damping: 30 }} />
            )}
            <b>{two(i + 1)}</b>
            <span className="rail-name">{name}</span>
          </button>
        ))}
      </nav>

      <AnimatePresence>
        {open && (
          <motion.nav
            id="menu"
            className="menu"
            aria-label="Main"
            initial={{ clipPath: 'circle(0% at 50% 44px)' }}
            animate={{ clipPath: 'circle(150% at 50% 44px)' }}
            exit={{ clipPath: 'circle(0% at 50% 44px)' }}
            transition={{ duration: 0.45, ease: [0.5, 0, 0.2, 1] }}
          >
            {SECTIONS.map(([id, name], i) => (
              <button type="button" key={id} onClick={jump(id)} aria-current={current === id ? 'true' : undefined}>
                <b>{two(i + 1)}</b>
                {name}
              </button>
            ))}
          </motion.nav>
        )}
      </AnimatePresence>
    </>
  );
}
