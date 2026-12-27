import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  SiC,
  SiCplusplus,
  SiJavascript,
  SiBootstrap,
  SiExpress,
  SiMongodb,
  SiAwslambda,
  SiAmazonec2,
  SiAmazons3,
  SiFastapi,
  SiSupabase,
  SiVercel,
  SiSap,
  SiVisualstudiocode,
} from 'react-icons/si';
import {
  FaJava,
  FaReact,
  FaNode,
  FaCss3Alt,
  FaDatabase,
  FaGitAlt,
  FaGithub,
  FaCube,
  FaUserTie,
  FaClipboardList,
  FaIndustry,
} from 'react-icons/fa';
import { FaBoxesPacking, FaCartShopping } from 'react-icons/fa6';
import { TbBrandPython, TbBrandFirebase, TbApi } from 'react-icons/tb';
import { AiFillHtml5 } from 'react-icons/ai';
import { VscJson, VscVm } from 'react-icons/vsc';
import { IoLogoDocker } from 'react-icons/io5';
import skills from '../content/skills';
import { Reveal, Section } from '../components/Content';
import { Orbit } from '../components/Ring';
import Icon from '../components/Icon';

const SKILL_ICONS = {
  c: <SiC />,
  cpp: <SiCplusplus />,
  java: <FaJava />,
  python: <TbBrandPython />,
  javascript: <SiJavascript />,
  sql: <FaDatabase />,
  html: <AiFillHtml5 />,
  css: <FaCss3Alt />,
  bootstrap: <SiBootstrap />,
  react: <FaReact />,
  node: <FaNode />,
  express: <SiExpress />,
  firebase: <TbBrandFirebase />,
  rest_api: <TbApi />,
  json_storage: <VscJson />,
  mongodb: <SiMongodb />,
  aws_lambda: <SiAwslambda />,
  aws_ec2: <SiAmazonec2 />,
  aws_s3: <SiAmazons3 />,
  fastapi: <SiFastapi />,
  supabase: <SiSupabase />,
  docker: <IoLogoDocker />,
  vercel: <SiVercel />,
  sap_s4hana: <SiSap />,
  sap_mm: <FaBoxesPacking />,
  sap_sd: <FaCartShopping />,
  sap_pp: <FaIndustry />,
  material_master: <FaCube />,
  vendor_master: <FaUserTie />,
  inventory_management: <FaClipboardList />,
  git: <FaGitAlt />,
  github: <FaGithub />,
  vscode: <SiVisualstudiocode />,
  virtualization: <VscVm />,
};

/** One glass panel per category, each skill clickable with its official logo and description modal. */
export default function Skills(place) {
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
    <Section id="skills" n="03" label="What I work with" title="Skills" side="right" {...place}>
      <p className="skills-hint">Click any technology to view what it is and how it is used.</p>
      <div className="skill-sets">
        {skills.map((group, i) => (
          <Reveal key={group.id} className="glass skill-set" delay={(i % 3) * 0.08}>
            <header>
              <span className="skill-icon">
                <Orbit slow />
                <Icon name={group.icon} size={30} />
              </span>
              <h3>
                <span className="skill-cat-emoji" aria-hidden="true">
                  {group.emoji}
                </span>{' '}
                {group.name}
              </h3>
            </header>
            <ul className="skill-items">
              {group.items.map((item) => {
                const iconEl = SKILL_ICONS[item.iconKey];
                return (
                  <li key={item.name}>
                    <button
                      type="button"
                      className="skill-trigger"
                      onClick={() => setSelected({ ...item, category: group.name, iconEl })}
                      aria-label={`View details for ${item.name}`}
                    >
                      <span className="skill-dot">{iconEl || item.name.slice(0, 2)}</span>
                      <span className="skill-label">{item.name}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Reveal>
        ))}
      </div>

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
                  aria-labelledby="skill-modal-heading"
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
                    aria-label="Close skill description"
                  >
                    &times;
                  </button>
                  <span className="skill-modal-category">{selected.category}</span>
                  <div className="skill-modal-body">
                    <span className="skill-modal-icon" aria-hidden="true">
                      {selected.iconEl}
                    </span>
                    <div>
                      <h3 id="skill-modal-heading">{selected.name}</h3>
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
