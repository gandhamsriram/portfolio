import React from 'react';
import { useParams } from 'react-router-dom';
import { activityList } from '../sections/Activities';
import Detail, { Block, Photos } from './Detail';
import NotFound from './NotFound';
import { Text } from '../components/Content';

export default function ActivityPage() {
  const { slug } = useParams();
  const a = activityList.find((x) => x.slug === slug);
  if (!a) return <NotFound />;
  return (
    <Detail
      key={slug}
      title={a.title || 'Activity not added yet'}
      depth={0.955}
      backTo="activities"
      backLabel="Back to Activities"
    >
      <Block title="Description" value={a.description} wide>
        <Text value={a.description} />
      </Block>
      <Block title="Organisation or event" value={a.organisation}>
        <Text value={a.organisation} />
      </Block>
      <Block title="Date or duration" value={a.date}>
        <Text value={a.date} />
      </Block>
      <Block title="Photographs" value={a.photos} wide>
        {a.photos && <Photos list={a.photos} />}
      </Block>
      <Block title="Achievements and participation" value={a.achievements} wide>
        <Text value={a.achievements} />
      </Block>
    </Detail>
  );
}
