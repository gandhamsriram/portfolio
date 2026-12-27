import React, { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import useJourney from '../ocean/useJourney';
import { dive, rise } from '../ocean/journey';
import { useOcean } from '../ocean/OceanProvider';
import { landOn, useDiveNav } from '../components/DiveNav';
import { Travel } from '../components/Content';
import Hud from '../components/Hud';
import About from '../sections/About';
import Skills from '../sections/Skills';
import Experience from '../sections/Experience';
import Projects from '../sections/Projects';
import Education from '../sections/Education';
import Certifications from '../sections/Certifications';
import Resume from '../sections/Resume';
import Activities from '../sections/Activities';
import Contact from '../sections/Contact';

/** The dive, top to bottom. Each piece says which stretch of the scene it scrolls through. */
export default function Home() {
  const root = useRef(null);
  const active = useJourney(root);
  const { setActive } = useDiveNav();
  const { state } = useLocation();
  const { setTarget, snap } = useOcean();

  useEffect(() => setActive(active), [active, setActive]);
  useEffect(() => {
    // after a jump, put the camera there at once instead of letting it swim the distance
    const land = () => {
      ScrollTrigger.update();
      const line =
        window.scrollY +
        (window.innerHeight * window.scrollY) / Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const el =
        [...root.current.querySelectorAll('[data-from]')].find((x) => line < x.offsetTop + x.offsetHeight) ||
        root.current.lastElementChild;
      const k = Math.min(1, Math.max(0, (line - el.offsetTop) / el.offsetHeight));
      snap(+el.dataset.from + (el.dataset.to - el.dataset.from) * k);
    };
    window.addEventListener('dive:land', land);
    const section = state?.section || window.location.hash.slice(1);
    if (section) {
      ScrollTrigger.refresh();
      landOn(section);
    }
    return () => window.removeEventListener('dive:land', land);
  }, [state, snap, setTarget]);

  return (
    <>
      <Hud quiet={active !== null && active !== 'home'} />
      <main ref={root} id="journey">
        <Travel id="home" from={0} to={dive(0.335)} vh={1500} />
        <About from={dive(0.335)} to={dive(0.405)} />
        <Travel from={dive(0.405)} to={dive(0.46)} vh={110} />
        <Skills from={dive(0.46)} to={dive(0.505)} />
        <Travel from={dive(0.505)} to={dive(0.555)} vh={110} />
        <Experience from={dive(0.555)} to={dive(0.6)} />
        <Travel from={dive(0.6)} to={dive(0.64)} vh={100} />
        <Projects from={dive(0.64)} to={dive(0.735)} />
        <Travel from={dive(0.735)} to={dive(0.765)} vh={100} />
        <Education from={dive(0.765)} to={dive(0.785)} />
        <Travel from={dive(0.785)} to={dive(0.835)} vh={130} />
        <Certifications from={dive(0.835)} to={dive(0.86)} />
        <Travel from={dive(0.86)} to={dive(0.89)} vh={110} />
        <Resume from={dive(0.89)} to={dive(0.91)} />
        <Travel from={dive(0.91)} to={dive(0.94)} vh={110} />
        <Activities from={dive(0.94)} to={dive(0.965)} />
        <Travel from={dive(0.965)} to={dive(1)} vh={120} />
        <Travel from={rise(0)} to={rise(0.9)} vh={330} />
        <Contact from={rise(0.9)} to={rise(1)} />
      </main>
    </>
  );
}
