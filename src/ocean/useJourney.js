import { useLayoutEffect, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useOcean } from './OceanProvider';

gsap.registerPlugin(ScrollTrigger);

/**
 * Ties the page to the ocean. Every element with data-from / data-to owns a stretch of the dive,
 * so scrolling through it moves the scene between those two points, in both directions.
 */
export default function useJourney(root) {
  const { setTarget } = useOcean();
  const [active, setActive] = useState('home');

  // layout effect: it has to let go of the scroll before the next page takes over the ocean
  useLayoutEffect(() => {
    const page = root.current;
    let stops = [];
    let line = 0;
    const measure = () => {
      stops = [...page.querySelectorAll('[data-from]')].map((el) => ({
        id: el.id || null,
        top: el.offsetTop,
        height: el.offsetHeight,
        from: +el.dataset.from,
        to: +el.dataset.to,
      }));
    };
    const update = (self) => {
      if (!stops.length || !page.isConnected) return;
      // the reading line slides from the top of the window to the bottom, so both ends are reachable
      line = self.scroll() + window.innerHeight * self.progress;
      const s = stops.find((x) => line < x.top + x.height) || stops[stops.length - 1];
      const k = Math.min(1, Math.max(0, (line - s.top) / s.height));
      setTarget(s.from + (s.to - s.from) * k);
      const mid = self.scroll() + window.innerHeight * 0.5;
      const here = stops.find((x) => mid < x.top + x.height) || stops[stops.length - 1];
      setActive(here.id);
    };
    const trigger = ScrollTrigger.create({
      trigger: page,
      start: 0,
      end: 'max',
      onRefreshInit: measure,
      onRefresh: update,
      onUpdate: update,
    });
    measure();
    update(trigger);
    const ro = new ResizeObserver(() => ScrollTrigger.refresh());
    ro.observe(page);
    return () => {
      ro.disconnect();
      trigger.kill();
    };
  }, [root, setTarget]);

  return active;
}
