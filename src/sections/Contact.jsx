import React from 'react';
import { SiLeetcode } from 'react-icons/si';
import { FaHome, FaMapMarkerAlt } from 'react-icons/fa';
import profile from '../content/profile';
import { Reveal, Section, link } from '../components/Content';
import ContactForm from '../components/ContactForm';
import Icon from '../components/Icon';

export default function Contact(place) {
  const ways = [
    {
      key: 'email',
      icon: <Icon name="mail" size={22} />,
      name: 'Email',
      text: profile.email,
      to: `mailto:${profile.email}`,
    },
    {
      key: 'linkedin',
      icon: <Icon name="linkedin" size={22} />,
      name: 'LinkedIn',
      text: 'Open profile',
      to: profile.linkedin,
      external: true,
    },
    {
      key: 'github',
      icon: <Icon name="github" size={22} />,
      name: 'GitHub',
      text: 'Open profile',
      to: profile.github,
      external: true,
    },
    {
      key: 'leetcode',
      icon: <SiLeetcode size={22} aria-hidden="true" />,
      name: 'LeetCode',
      text: 'View Profile',
      to: profile.leetcode,
      external: true,
    },
    {
      key: 'phone',
      icon: <Icon name="phone" size={22} />,
      name: 'Phone',
      text: profile.phone,
      to: `tel:${profile.phone.replace(/\s/g, '')}`,
    },
    {
      key: 'permanent-location',
      icon: <FaHome size={20} aria-hidden="true" />,
      name: 'Permanent Location',
      text: profile.permanentLocation,
      to: null,
    },
    {
      key: 'current-location',
      icon: <FaMapMarkerAlt size={20} aria-hidden="true" />,
      name: 'Currently Located At',
      text: profile.currentLocation,
      to: null,
    },
    {
      key: 'resume',
      icon: <Icon name="down" size={22} />,
      name: 'Resume',
      text: 'Download',
      to: profile.resumePdf,
      download: true,
    },
  ];

  return (
    <Section id="contact" n="10" label="Get in touch" title="Let's Connect!" side="left" className="contact" {...place}>
      <div className="contact-grid">
        <Reveal className="contact-side">
          <p className="big">Have an opportunity or interesting project in mind? I'd love to hear from you.</p>
          <ul className="ways ways-enhanced">
            {ways.map((w) => {
              const inner = (
                <>
                  <span className="way-icon">{w.icon}</span>
                  <span>
                    <b>{w.name}</b>
                    <small>{w.text}</small>
                  </span>
                </>
              );
              return (
                <li key={w.key}>
                  {w.to ? (
                    <a
                      href={link(w.to)}
                      download={w.download || undefined}
                      className="way-link"
                      {...(w.external ? { target: '_blank', rel: 'noreferrer' } : {})}
                    >
                      {inner}
                    </a>
                  ) : (
                    <div className="way-static">{inner}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </Reveal>
        <Reveal delay={0.1}>
          <ContactForm />
        </Reveal>
      </div>
    </Section>
  );
}
