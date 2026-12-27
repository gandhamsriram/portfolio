import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { FaDownload, FaExternalLinkAlt, FaEye, FaFilePdf } from 'react-icons/fa';
import profile from '../content/profile';
import { Reveal, Section, link } from '../components/Content';

export default function Resume(place) {
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    if (!previewOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setPreviewOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewOpen]);

  const pdfUrl = link(profile.resumePdf);

  return (
    <Section id="resume" n="08" label="On one page" title="Resume" side="left" {...place}>
      <div className="resume resume-single">
        <Reveal className="glass resume-side resume-side-ocean" delay={0.05}>
          <span className="cert-award-orb" aria-hidden="true">
            <FaFilePdf />
          </span>
          <h3>{profile.name}</h3>
          <p className="lead">
            {profile.degree}, {profile.university}
          </p>
          <p>
            {profile.specialization}. Graduating in {profile.graduation}.
          </p>

          <div className="cert-actions-row resume-actions-ocean">
            <button
              type="button"
              className="cert-btn primary"
              onClick={() => setPreviewOpen(true)}
            >
              <FaEye aria-hidden="true" /> Preview Resume
            </button>
            <a
              href={pdfUrl}
              target="_blank"
              rel="noreferrer"
              className="cert-btn"
            >
              <FaExternalLinkAlt aria-hidden="true" /> Open Resume
            </a>
            <a
              href={pdfUrl}
              download="Gandham-Sriram-Resume.pdf"
              className="cert-btn"
            >
              <FaDownload aria-hidden="true" /> Download Resume
            </a>
          </div>
        </Reveal>
      </div>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {previewOpen && (
              <motion.div
                className="pdf-modal-overlay"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22 }}
                onClick={() => setPreviewOpen(false)}
              >
                <motion.div
                  className="pdf-modal-card resume-modal-wide"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="resume-pdf-title"
                  initial={{ opacity: 0, scale: 0.92, y: 18 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.94, y: 12 }}
                  transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    className="skill-modal-close"
                    onClick={() => setPreviewOpen(false)}
                    aria-label="Close resume preview"
                  >
                    &times;
                  </button>
                  <span className="skill-modal-category">Resume · PDF Viewer</span>
                  <h3 id="resume-pdf-title" className="pdf-modal-title">
                    {profile.name} — Resume
                  </h3>

                  <div className="pdf-frame-wrap tall">
                    <iframe
                      src={pdfUrl}
                      title="Full resume PDF preview"
                      className="pdf-frame"
                    />
                  </div>

                  <div className="pdf-modal-footer">
                    <p className="pdf-fallback-note">
                      Use the browser controls inside the viewer to zoom, switch pages, or scroll.
                    </p>
                    <div className="cert-actions-row">
                      <a
                        href={pdfUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="cert-btn primary"
                      >
                        <FaExternalLinkAlt aria-hidden="true" /> Open Resume
                      </a>
                      <a
                        href={pdfUrl}
                        download="Gandham-Sriram-Resume.pdf"
                        className="cert-btn"
                      >
                        <FaDownload aria-hidden="true" /> Download Resume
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
