import React from 'react';
import { useParams } from 'react-router-dom';
import projects from '../content/projects';
import Detail, { Block, Photos } from './Detail';
import NotFound from './NotFound';
import { Action, Text, link } from '../components/Content';
import { useDiveNav } from '../components/DiveNav';
import Icon from '../components/Icon';

const List = ({ items }) => (
  <ul className="list">
    {items.map((x) => (
      <li key={x}>{x}</li>
    ))}
  </ul>
);

export default function ProjectPage() {
  const { slug } = useParams();
  const { open } = useDiveNav();
  const i = projects.findIndex((p) => p.slug === slug);
  if (i < 0) return <NotFound />;
  const p = projects[i];
  const prev = projects[(i + projects.length - 1) % projects.length];
  const next = projects[(i + 1) % projects.length];
  return (
    <Detail
      key={slug}
      title={p.title}
      lead={p.tagline}
      depth={p.depth}
      backTo="projects"
      backLabel="Back to Projects"
      actions={
        <>
          {p.demo && (
            <Action primary to={p.demo} icon="open">
              Live Demo
            </Action>
          )}
          <Action primary={!p.demo} to={p.github} icon="github">
            GitHub
          </Action>
        </>
      }
    >
      {p.screenshot && (
        <figure className="shot detail-shot">
          <img src={link(p.screenshot)} alt={`${p.title} screenshot`} />
        </figure>
      )}
      <Block title="About the Project" value={p.overview || p.about} wide>
        <Text value={p.overview || p.about} />
      </Block>
      <Block title="Engineering Highlights" value={p.highlights} wide>
        <List items={p.highlights} />
      </Block>
      <Block title="Problem statement" value={p.problem}>
        <Text value={p.problem} />
      </Block>
      <Block title="Objectives" value={p.objectives}>
        <List items={p.objectives} />
      </Block>
      <Block title="Features" value={p.features} wide>
        <List items={p.features} />
      </Block>
      <Block title="Technology stack" value={p.stack}>
        <ul className="tags">
          {p.stack.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </Block>
      <Block title="Architecture" value={p.architecture}>
        {p.architecture?.image ? <Photos list={[p.architecture]} /> : <Text value={p.architecture} />}
      </Block>
      <Block title="Screenshots" value={p.screenshots} wide>
        <Photos list={p.screenshots} />
      </Block>
      <Block title="Implementation" value={p.implementation}>
        <Text value={p.implementation} />
      </Block>
      <Block title="Challenges" value={p.challenges}>
        <Text value={p.challenges} />
      </Block>
      <nav className="pager" aria-label="Other projects">
        <button type="button" onClick={(e) => open(`/projects/${prev.slug}`, e)}>
          <Icon name="back" />
          <span>
            <small>Previous</small>
            {prev.title}
          </span>
        </button>
        <button type="button" onClick={(e) => open(`/projects/${next.slug}`, e)}>
          <span>
            <small>Next</small>
            {next.title}
          </span>
          <Icon name="next" />
        </button>
      </nav>
    </Detail>
  );
}
