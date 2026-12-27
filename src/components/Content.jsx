import React from 'react';
import { motion } from 'framer-motion';
import { SHOW_EMPTY } from '../content/site';
import Icon from './Icon';
import { asset } from './asset';

export const has = (v) => (Array.isArray(v) ? v.length > 0 : v !== null && v !== undefined && v !== '');
export const link = (v) => (/^(https?:|mailto:|tel:)/.test(v) ? v : asset(v));

export const Empty = ({ what }) =>
  SHOW_EMPTY ? <p className="empty">{what ? `${what} not added yet` : 'Not added yet'}</p> : null;

export function Text({ value, what }) {
  if (!has(value)) return <Empty what={what} />;
  return [].concat(value).map((p, i) => <p key={i}>{p}</p>);
}

/** Link styled as a button. Without a target it is shown as unavailable instead of pointing nowhere. */
export function Action({ to, icon, children, download, primary, what }) {
  const cls = `btn ${primary ? 'primary' : ''}`;
  if (!has(to)) {
    if (!SHOW_EMPTY) return null;
    return (
      <span className={`${cls} off`} title={`${what || children} not added yet`}>
        <Icon name={icon} size={20} />
        {children}
        <span className="sr"> (not added yet)</span>
      </span>
    );
  }
  const href = link(to);
  const external = /^https?:/.test(href) || (/\.pdf$/.test(href) && !download);
  return (
    <a
      className={cls}
      href={href}
      download={download || undefined}
      {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}
    >
      <Icon name={icon} size={20} />
      {children}
    </a>
  );
}

/** Rises into place once, like something drifting up into view. */
export const Reveal = ({ children, delay = 0, className, as = 'div' }) => {
  const M = motion[as];
  return (
    <M
      className={className}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.8, delay, ease: [0.2, 0.7, 0.2, 1] }}
    >
      {children}
    </M>
  );
};

/** Section heading: number, small label, title and a thin line. side decides which edge it sits on. */
export const SideHeading = ({ id, n, label, title, side = 'left' }) => (
  <Reveal className={`side-heading ${side}`}>
    <p className="side-label">
      <b>{n}</b>
      <i />
      <span>{label}</span>
    </p>
    <h2 id={`${id}-title`} tabIndex={-1}>
      {title}
    </h2>
  </Reveal>
);

export const Section = ({ id, from, to, children, className = '', ...heading }) => (
  <section id={id} data-from={from} data-to={to} className={`section ${className}`} aria-labelledby={`${id}-title`}>
    <div className="wrap">
      <SideHeading id={id} {...heading} />
      {children}
    </div>
  </section>
);

/** Open water between sections: nothing but the dive. */
export const Travel = ({ from, to, vh, id }) => (
  <div id={id} className="travel" data-from={from} data-to={to} style={{ height: `${vh}vh` }} />
);
