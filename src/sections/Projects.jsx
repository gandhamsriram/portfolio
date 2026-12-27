import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import projects from '../content/projects';
import { EXP_ARMED_KEY, EXP_EVENT, EXP_RETURN_KEY, clearExperienceReturn, returnToExperience } from './Experience';
import { Action, Empty, SideHeading, Text, has, link } from '../components/Content';
import { SHOW_EMPTY } from '../content/site';
import { asset } from '../components/asset';
import { useDiveNav } from '../components/DiveNav';
import Icon from '../components/Icon';

const two = (n) => String(n).padStart(2, '0');
const WIDE = '(min-width: 1000px) and (min-height: 540px)';

/** Left: the project's main screenshot. Until there is one, a view of the ocean with a clear note. */
const Shot = ({ project, lazy }) => (
  <figure className="shot" style={project.paper ? { background: project.paper } : undefined}>
    {has(project.screenshot) ? (
      <img src={link(project.screenshot)} alt={`${project.title} screenshot`} loading={lazy ? 'lazy' : undefined} />
    ) : (
      <>
        <img className="shot-wait" src={asset(`ocean/stills/reef.jpg`)} alt="" />
        <figcaption>
          <Empty what="Screenshot" />
        </figcaption>
      </>
    )}
  </figure>
);

/** Right: what the project is. */
const Info = ({ project, n, onOpen }) => (
  <div className="show-info">
    <div>
      <p className="show-n">{two(n)}</p>
      <h3>
        <a href={asset(`projects/${project.slug}`)} onClick={onOpen}>
          {project.title}
          <Icon name="next" size={26} />
        </a>
      </h3>
      {has(project.tagline) && <p className="lead">{project.tagline}</p>}
    </div>
    <div>
      <h4>About the Project</h4>
      <Text value={project.about} what="About the project" />
    </div>
    {(has(project.highlights) || SHOW_EMPTY) && (
      <div>
        <h4>Engineering Highlights</h4>
        {has(project.highlights) ? (
          <ul className="list">
            {project.highlights.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        ) : (
          <Empty />
        )}
      </div>
    )}
  </div>
);

/** Under the screenshot: what it is built with, and where to see it. */
const Foot = ({ project }) => (
  <div className="show-foot">
    {(has(project.stack) || SHOW_EMPTY) && (
      <div>
        <h4>Tech Stack</h4>
        {has(project.stack) ? (
          <ul className="tags">
            {project.stack.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        ) : (
          <Empty />
        )}
      </div>
    )}
    <div className="row">
      {has(project.demo) && (
        <Action primary to={project.demo} icon="open">
          Live Demo
        </Action>
      )}
      <Action primary={!has(project.demo)} to={project.github} icon="github">
        GitHub
      </Action>
    </div>
  </div>
);

/**
 * Wide screens: the showcase stays put while scrolling steps through the projects, one screen each.
 * Phones and small windows: the same projects follow each other in normal flow, so nothing is cut off.
 */
export default function Projects({ from, to }) {
  const section = useRef(null);
  const [wide, setWide] = useState(() => window.matchMedia(WIDE).matches);
  const [at, setAt] = useState(0);
  const [showBackToExp, setShowBackToExp] = useState(() => {
    try {
      return window.sessionStorage.getItem(EXP_RETURN_KEY) !== null;
    } catch (e) {
      return false;
    }
  });
  const { open } = useDiveNav();
  const calm = useReducedMotion();

  useEffect(() => {
    const sync = () => {
      try {
        setShowBackToExp(window.sessionStorage.getItem(EXP_RETURN_KEY) !== null);
      } catch (e) {
        setShowBackToExp(false);
      }
    };
    window.addEventListener(EXP_EVENT, sync);
    return () => window.removeEventListener(EXP_EVENT, sync);
  }, []);

  // Flow A only: when KnowledgeGPT was opened from Experience, scrolling DOWN returns to Experience
  useEffect(() => {
    if (!showBackToExp) return undefined;

    let touchStartY = null;

    const isArmed = () => {
      try {
        return (
          window.sessionStorage.getItem(EXP_RETURN_KEY) !== null &&
          window.sessionStorage.getItem(EXP_ARMED_KEY) === '1'
        );
      } catch (e) {
        return false;
      }
    };

    const isOnKnowledgeGpt = () => {
      if (wide) return projects[at]?.slug === 'knowledgegpt';
      return window.location.hash === '#project-knowledgegpt';
    };

    const onWheel = (e) => {
      if (!isArmed() || !isOnKnowledgeGpt()) return;
      if (e.deltaY > 18) {
        e.preventDefault();
        returnToExperience();
      } else if (e.deltaY < -18) {
        // Scrolling UP resumes normal showcase browsing; clear temporary Experience return state
        clearExperienceReturn();
      }
    };

    const onTouchStart = (e) => {
      touchStartY = e.touches && e.touches[0] ? e.touches[0].clientY : null;
    };

    const onTouchMove = (e) => {
      if (touchStartY === null || !isArmed() || !isOnKnowledgeGpt()) return;
      const y = e.touches && e.touches[0] ? e.touches[0].clientY : touchStartY;
      const dy = touchStartY - y;
      if (dy > 36) {
        e.preventDefault();
        touchStartY = null;
        returnToExperience();
      } else if (dy < -36) {
        touchStartY = null;
        clearExperienceReturn();
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
    };
  }, [showBackToExp, wide, at]);

  const handleBackToExperience = () => {
    if (window.history.state && window.history.state.fromExperience) {
      window.history.back();
    } else {
      returnToExperience();
    }
  };

  useEffect(() => {
    const mq = window.matchMedia(WIDE);
    const change = () => setWide(mq.matches);
    mq.addEventListener('change', change);
    return () => mq.removeEventListener('change', change);
  }, []);

  useEffect(() => {
    if (!wide) return undefined;
    const step = () => {
      const box = section.current.getBoundingClientRect();
      const run = box.height - window.innerHeight;
      const k = Math.min(0.999, Math.max(0, -box.top / run));
      setAt(Math.floor(k * projects.length));
    };
    step();
    window.addEventListener('scroll', step, { passive: true });
    window.addEventListener('resize', step);
    return () => {
      window.removeEventListener('scroll', step);
      window.removeEventListener('resize', step);
    };
  }, [wide]);

  // keep the neighbouring screenshots ready, so a step never shows an empty frame
  const near = useRef(false);
  useEffect(() => {
    if (!wide) return undefined;
    const load = () =>
      [at, at + 1, at - 1].forEach((i) => {
        if (projects[i]?.screenshot) new Image().src = link(projects[i].screenshot);
      });
    if (near.current) {
      load();
      return undefined;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        near.current = true;
        load();
        io.disconnect();
      },
      { rootMargin: '150% 0px' },
    );
    io.observe(section.current);
    return () => io.disconnect();
  }, [at, wide]);

  const show = (i) => {
    // Stepping via numbered pills exits Flow A so normal project navigation takes over
    if (projects[i]?.slug !== 'knowledgegpt') {
      clearExperienceReturn();
    }
    const el = section.current;
    const run = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: el.offsetTop + (run * (i + 0.5)) / projects.length, behavior: calm ? 'instant' : 'smooth' });
  };
  const visit = (slug) => (e) => {
    if (e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    open(`/projects/${slug}`, e);
  };
  const heading = <SideHeading id="projects" n="05" label="What I have built" title="Projects" side="left" />;
  const p = projects[at];
  // keyed by project and with no exit phase: number, picture and text always change in the same frame
  const fade = calm ? {} : { initial: { opacity: 0.15, y: 26 }, animate: { opacity: 1, y: 0 } };

  return (
    <section
      ref={section}
      id="projects"
      data-from={from}
      data-to={to}
      className={`projects ${wide ? 'is-wide' : 'section'}`}
      style={wide ? { height: `${projects.length * 85 + 100}vh` } : undefined}
      aria-labelledby="projects-title"
    >
      {wide ? (
        <div className="stage">
          <div className="wrap">
            {heading}
            <div className="show glass">
              {showBackToExp && p.slug === 'knowledgegpt' && (
                <button type="button" className="back-to-exp-btn" onClick={handleBackToExperience}>
                  Back to Experience ↑
                </button>
              )}
              <motion.div key={p.slug} className="show-body" {...fade} transition={{ duration: 0.45, ease: 'easeOut' }}>
                <Shot project={p} />
                <Info project={p} n={at + 1} onOpen={visit(p.slug)} />
                <Foot project={p} />
              </motion.div>
              <ol className="show-steps" aria-label="Choose a project">
                {projects.map((x, i) => (
                  <li key={x.slug}>
                    <button
                      type="button"
                      aria-current={i === at ? 'true' : undefined}
                      aria-label={x.title}
                      onClick={() => show(i)}
                    >
                      {two(i + 1)}
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      ) : (
        <div className="wrap">
          {heading}
          {projects.map((x, i) => (
            <article key={x.slug} className="show glass show-body">
              {showBackToExp && x.slug === 'knowledgegpt' && (
                <button type="button" className="back-to-exp-btn" onClick={handleBackToExperience}>
                  Back to Experience ↑
                </button>
              )}
              <Shot project={x} lazy />
              <Info project={x} n={i + 1} onOpen={visit(x.slug)} />
              <Foot project={x} />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
