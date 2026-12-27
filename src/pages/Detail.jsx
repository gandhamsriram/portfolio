import React, { useLayoutEffect } from 'react';
import { useOcean } from '../ocean/OceanProvider';
import { dive } from '../ocean/journey';
import { useDiveNav } from '../components/DiveNav';
import { Empty, Reveal, has, link } from '../components/Content';
import { SHOW_EMPTY } from '../content/site';
import Icon from '../components/Icon';

/** Shared frame of the project and activity pages: a still place in the ocean, a title and a way back. */
export default function Detail({ title, lead, depth, backTo, backLabel, actions, children }) {
  const { snap } = useOcean();
  const { go } = useDiveNav();
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    snap(dive(depth));
    document.title = `${title} | Gandham Sriram`;
    return () => {
      document.title = 'Gandham Sriram';
    };
  }, [title, depth, snap]);
  return (
    <main className="detail">
      <div className="wrap">
        <div className="detail-top">
          <button type="button" className="btn" onClick={(e) => go(backTo, e)}>
            <Icon name="back" size={20} />
            {backLabel}
          </button>
          <h1>{title}</h1>
          {lead && <p className="detail-lead">{lead}</p>}
          {actions && <div className="row">{actions}</div>}
        </div>
        <div className="detail-body">{children}</div>
      </div>
    </main>
  );
}

/** One block of a detail page. Hidden when empty, unless SHOW_EMPTY is on. */
export function Block({ title, value, wide, children }) {
  if (!has(value) && !SHOW_EMPTY) return null;
  return (
    <Reveal as="section" className={`glass block ${wide ? 'wide' : ''}`}>
      <h2>{title}</h2>
      {has(value) ? children : <Empty />}
    </Reveal>
  );
}

export const Photos = ({ list }) => (
  <div className="photos">
    {list.map((s) => (
      <figure key={s.image}>
        <a href={link(s.image)} target="_blank" rel="noreferrer">
          <img src={link(s.image)} alt={s.caption || ''} loading="lazy" />
        </a>
        {s.caption && <figcaption>{s.caption}</figcaption>}
      </figure>
    ))}
  </div>
);
