import React from 'react';
import profile from '../content/profile';
import { Reveal, Section } from '../components/Content';
import Ring, { Orbit } from '../components/Ring';

export default function Education(place) {
  const degreeSteps = [
    ['University', profile.university],
    ['Degree', 'B.Tech Computer Science and Engineering'],
    ['Specialization', profile.specialization],
  ];

  const schools = [
    {
      label: 'Intermediate (MPC)',
      institution: 'Sri Chaitanya Junior College, Hyderabad',
      scoreLabel: 'Percentage',
      score: '97%',
    },
    {
      label: '10th / SSC',
      institution: 'Sri Chaitanya E-Techno School',
      scoreLabel: 'CGPA',
      score: '10/10',
    },
  ];

  return (
    <Section id="education" n="06" label="Where I study" title="Education" side="left" {...place}>
      <div className="edu-rows">
        {/* First Row: 5 equal circles */}
        <ol className="chain edu-row edu-row-top">
          {degreeSteps.map(([k, v], i) => (
            <Reveal as="li" key={k} delay={i * 0.07}>
              <div className="disc edu-disc">
                <Orbit slow />
                <small>{k}</small>
                <b>{v}</b>
              </div>
            </Reveal>
          ))}
          <Reveal as="li" delay={0.21}>
            <div className="disc edu-disc">
              <Ring value={profile.cgpa / 10} size={172} stroke={4}>
                <small>CGPA</small>
                <strong className="edu-cgpa">
                  {profile.cgpa}
                  <span className="edu-cgpa-outof"> / 10</span>
                </strong>
              </Ring>
            </div>
          </Reveal>
          <Reveal as="li" delay={0.28}>
            <div className="disc edu-disc">
              <Orbit slow />
              <small>Graduation</small>
              <strong>{profile.graduation}</strong>
            </div>
          </Reveal>
        </ol>

        {/* Second Row: 2 centered circles */}
        <ol className="chain edu-row edu-row-bottom">
          {schools.map((item, i) => (
            <Reveal as="li" key={item.label} delay={0.35 + i * 0.08}>
              <div className="disc edu-disc edu-school">
                <Orbit slow />
                <small>{item.label}</small>
                <b>{item.institution}</b>
                <span className="edu-score">
                  {item.scoreLabel}: {item.score}
                </span>
              </div>
            </Reveal>
          ))}
        </ol>
      </div>
    </Section>
  );
}
