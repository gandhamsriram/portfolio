import React from 'react';
import profile from '../content/profile';
import { Empty, Reveal, Section, Text, has, link } from '../components/Content';
import Ring, { Orbit } from '../components/Ring';

export default function About(place) {
  return (
    <Section id="about" n="02" label="Who I am" title="About me" side="left" {...place}>
      <div className="about">
        <Reveal className="porthole">
          <Orbit />
          <div className="porthole-in">
            {has(profile.photo) ? <img src={link(profile.photo)} alt={profile.name} /> : <Empty what="Photo" />}
          </div>
        </Reveal>
        <Reveal className="glass about-text" delay={0.1}>
          <h3>{profile.name}</h3>
          <p className="lead">
            {profile.degree}, {profile.university}
          </p>
          <div className="intro">
            <Text value={profile.intro} what="Introduction" />
          </div>
          <div className="about-facts">
            <Ring value={profile.cgpa / 10} size={112}>
              <b>{profile.cgpa}</b>
              <small>CGPA</small>
            </Ring>
            <dl>
              <div>
                <dt>Specialization</dt>
                <dd>{profile.specialization}</dd>
              </div>
              <div>
                <dt>Graduating</dt>
                <dd>{profile.graduation}</dd>
              </div>
            </dl>
          </div>
        </Reveal>
      </div>
    </Section>
  );
}
