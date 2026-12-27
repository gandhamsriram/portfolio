import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { FaAward, FaDownload, FaExternalLinkAlt, FaEye } from 'react-icons/fa';
import certifications from '../content/certifications';
import { Reveal, Section, link } from '../components/Content';

export default function Certifications(place) {
  const [active, setActive] = useState(null);

  useEffect(() => {
    if (!active) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setActive(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active]);

  return (
    <Section id="certifications" n="07" label="What I have earned" title="Certifications" side="right" {...place}>
      <ul className="certs certs-ocean">
        {certifications.map((c, i) => (
          <Reveal as="li" key={c.title} delay={i * 0.08} className="glass cert cert-ocean-card">
            <div className="cert-card-top">
              <span className="cert-award-orb" aria-hidden="true">
                <FaAward />
              </span>
              {c.date && <span className="cert-date-pill">{c.date}</span>}
            </div>

            <h3>{c.title}</h3>
            <p className="lead cert-issuer">{c.issuer}</p>
            {c.description && <p className="cert-desc">{c.description}</p>}

            <div className="cert-actions-row">
              <button
                type="button"
                className="cert-btn primary"
                onClick={() => setActive(c)}
              >
                <FaEye aria-hidden="true" /> Preview
              </button>
              <a
                href={link(c.pdf)}
                target="_blank"
                rel="noreferrer"
                className="cert-btn"
              >
                <FaExternalLinkAlt aria-hidden="true" /> Open
              </a>
              <a
                href={link(c.pdf)}
                download
                className="cert-btn"
              >
                <FaDownload aria-hidden="true" /> Download
              </a>
            </div>
          </Reveal>
        ))}
      </ul>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {active && (
              <motion.div
                className="pdf-modal-overlay"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22 }}
                onClick={() => setActive(null)}
              >
                <motion.div
                  className="pdf-modal-card"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="cert-pdf-title"
                  initial={{ opacity: 0, scale: 0.92, y: 18 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.94, y: 12 }}
                  transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    className="skill-modal-close"
                    onClick={() => setActive(null)}
                    aria-label="Close certificate preview"
                  >
                    &times;
                  </button>
                  <span className="skill-modal-category">
                    {active.issuer}
                    {active.date ? ` · ${active.date}` : ''}
                  </span>
                  <h3 id="cert-pdf-title" className="pdf-modal-title">
                    {active.title}
                  </h3>

                  <div className="pdf-frame-wrap">
                    <iframe
                      src={link(active.pdf)}
                      title={`${active.title} PDF preview`}
                      className="pdf-frame"
                    />
                  </div>

                  <div className="pdf-modal-footer">
                    <p className="pdf-fallback-note">
                      Having trouble viewing inline on mobile? Open or download the original PDF below.
                    </p>
                    <div className="cert-actions-row">
                      <a
                        href={link(active.pdf)}
                        target="_blank"
                        rel="noreferrer"
                        className="cert-btn primary"
                      >
                        <FaExternalLinkAlt aria-hidden="true" /> Open
                      </a>
                      <a
                        href={link(active.pdf)}
                        download
                        className="cert-btn"
                      >
                        <FaDownload aria-hidden="true" /> Download
                      </a>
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
