import React, { useEffect } from 'react';
import { FaBriefcase, FaRobot, FaArrowRight } from 'react-icons/fa';
import experience from '../content/experience';
import projects from '../content/projects';
import { Reveal, Section } from '../components/Content';
import { Orbit } from '../components/Ring';

export const EXP_RETURN_KEY = 'gsr-exp-return-y';
export const EXP_ARMED_KEY = 'gsr-exp-return-armed';
export const EXP_EVENT = 'gsr-exp-return-changed';

export function clearExperienceReturn() {
  try {
    window.sessionStorage.removeItem(EXP_RETURN_KEY);
    window.sessionStorage.removeItem(EXP_ARMED_KEY);
  } catch (e) {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(EXP_EVENT));
}

export function returnToExperience() {
  const calm =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const behavior = calm ? 'instant' : 'smooth';

  let savedY = null;
  try {
    const raw = window.sessionStorage.getItem(EXP_RETURN_KEY);
    if (raw !== null) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed >= 0) savedY = parsed;
    }
  } catch (e) {
    // ignore storage errors
  }

  clearExperienceReturn();

  if (window.location.hash.startsWith('#project-')) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  if (savedY !== null) {
    window.scrollTo({ top: savedY, behavior });
    return;
  }
  const el = document.getElementById('experience');
  if (el) el.scrollIntoView({ behavior, block: 'start' });
}

let armTimer = null;

function scrollToProject(slug) {
  const section = document.getElementById('projects');
  if (!section) return;

  const calm =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const behavior = calm ? 'instant' : 'smooth';

  const currentY = window.scrollY;
  try {
    window.sessionStorage.setItem(EXP_RETURN_KEY, String(currentY));
    window.sessionStorage.setItem(EXP_ARMED_KEY, '0');
  } catch (e) {
    // ignore storage errors
  }
  window.history.pushState({ fromExperience: true, expY: currentY }, '', `#project-${slug}`);
  window.dispatchEvent(new CustomEvent(EXP_EVENT));

  if (armTimer) clearTimeout(armTimer);
  armTimer = setTimeout(() => {
    try {
      if (window.sessionStorage.getItem(EXP_RETURN_KEY) !== null) {
        window.sessionStorage.setItem(EXP_ARMED_KEY, '1');
        window.dispatchEvent(new CustomEvent(EXP_EVENT));
      }
    } catch (e) {
      // ignore storage errors
    }
  }, calm ? 150 : 850);

  if (section.classList.contains('is-wide')) {
    const idx = projects.findIndex((p) => p.slug === slug);
    if (idx >= 0) {
      const run = section.offsetHeight - window.innerHeight;
      window.scrollTo({
        top: section.offsetTop + (run * (idx + 0.5)) / projects.length,
        behavior,
      });
      return;
    }
  }

  const card = section.querySelector(`a[href*="projects/${slug}"]`);
  if (card) {
    const container = card.closest('article, li, .card, .proj-item') || card;
    container.scrollIntoView({ behavior, block: 'center' });
    return;
  }

  section.scrollIntoView({ behavior, block: 'start' });
}

export default function Experience(place) {
  useEffect(() => {
    const onPopState = () => {
      if (window.location.hash.startsWith('#project-')) return;
      let raw = null;
      try {
        raw = window.sessionStorage.getItem(EXP_RETURN_KEY);
      } catch (e) {
        raw = null;
      }
      if (raw !== null) {
        returnToExperience();
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  return (
    <Section id="experience" n="04" label="Where I have worked" title="Experience" side="left" {...place}>
      <ol className="line">
        {experience.map((job, i) => (
          <Reveal as="li" key={job.title} delay={i * 0.1}>
            <span className="node">
              <Orbit slow />
            </span>
            <article className="glass exp-card">
              <div className="exp-header">
                <span className="exp-icon" aria-hidden="true">
                  <FaBriefcase />
                </span>
                <div>
                  <h3>{job.title}</h3>
                  <p className="lead">{job.kind}</p>
                </div>
              </div>

              <dl className="facts">
                <div>
                  <dt>Organisation</dt>
                  <dd>{job.organisation}</dd>
                </div>
                <div>
                  <dt>Role</dt>
                  <dd>{job.role}</dd>
                </div>
                <div>
                  <dt>Duration</dt>
                  <dd>{job.duration}</dd>
                </div>
              </dl>

              <ul className="exp-bullets">
                {job.bullets.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>

              {job.linkedProject && (
                <button
                  type="button"
                  className="exp-project-box"
                  onClick={() => scrollToProject(job.linkedProject.slug)}
                >
                  <span className="exp-proj-icon" aria-hidden="true">
                    <FaRobot />
                  </span>
                  <div className="exp-proj-body">
                    <span className="exp-proj-sub">{job.linkedProject.subtitle}</span>
                    <h4>{job.linkedProject.title}</h4>
                    <p>{job.linkedProject.description}</p>
                    <span className="exp-proj-cta">
                      View {job.linkedProject.title} Project <FaArrowRight aria-hidden="true" />
                    </span>
                  </div>
                </button>
              )}
            </article>
          </Reveal>
        ))}
      </ol>
    </Section>
  );
}
