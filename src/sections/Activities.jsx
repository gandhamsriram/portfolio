import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { FaBriefcase, FaChalkboardTeacher, FaUserTie, FaUtensils } from 'react-icons/fa';
import activities from '../content/activities';
import { Reveal, Section } from '../components/Content';
import { Orbit } from '../components/Ring';

export const activityList = activities;

const ACTIVITY_ICONS = {
  cr: <FaChalkboardTeacher />,
  mess_cohead: <FaUtensils />,
  placement: <FaBriefcase />,
  mess_advisor: <FaUserTie />,
};

export default function Activities(place) {
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    if (!selected) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selected]);

  return (
    <Section id="activities" n="09" label="Beyond the classroom" title="Extra-Curricular Activities" side="right" {...place}>
      <ul className="activities-orbit-grid">
        {activities.map((a, i) => {
          const iconEl = ACTIVITY_ICONS[a.iconKey];
          return (
            <Reveal as="li" key={a.id} delay={i * 0.08}>
              <button
                type="button"
                className="activity-disc"
                onClick={() => setSelected({ ...a, iconEl })}
                aria-label={`View details for ${a.position}`}
              >
                <Orbit slow />
                <span className="activity-disc-icon" aria-hidden="true">
                  {iconEl}
                </span>
                <h3>{a.position}</h3>
                <span className="activity-disc-duration">{a.duration}</span>
              </button>
            </Reveal>
          );
        })}
      </ul>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {selected && (
              <motion.div
                className="skill-modal-overlay"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22 }}
                onClick={() => setSelected(null)}
              >
                <motion.div
                  className="skill-modal-card"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="activity-modal-heading"
                  initial={{ opacity: 0, scale: 0.9, y: 18 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.92, y: 12 }}
                  transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    className="skill-modal-close"
                    onClick={() => setSelected(null)}
                    aria-label="Close activity details"
                  >
                    &times;
                  </button>
                  <span className="skill-modal-category">{selected.title}</span>
                  <div className="skill-modal-body">
                    <span className="skill-modal-icon" aria-hidden="true">
                      {selected.iconEl}
                    </span>
                    <div>
                      <h3 id="activity-modal-heading">{selected.position}</h3>
                      <p className="activity-modal-duration">{selected.duration}</p>
                      <p>{selected.description}</p>
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </Section>
  );
}
