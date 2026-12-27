import React from 'react';
import Detail from './Detail';

export default function NotFound() {
  return (
    <Detail title="Nothing down here" depth={0.97} backTo="home" backLabel="Back to the beach">
      <p className="glass block wide">This page does not exist.</p>
    </Detail>
  );
}
