import React from 'react';

const PATHS = {
  code: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16',
  window: 'M3 5h18v14H3zM3 9h18M6 7h.01M9 7h.01',
  server: 'M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01M12 7h5M12 17h5',
  database: 'M4 6c0-4 16-4 16 0s-16 4-16 0zM4 6v12c0 4 16 4 16 0V6M4 12c0 4 16 4 16 0',
  cloud: 'M7 18a4 4 0 01-.6-8A6 6 0 0118 9.5 4.3 4.3 0 0117.500 18z',
  mail: 'M3 6h18v12H3zM3 7l9 7 9-7',
  phone: 'M6 3h3l2 5-2.500 1.500a12 12 0 006 6L16 13l5 2v3a3 3 0 01-3 3A15 15 0 013 6a3 3 0 013-3z',
  linkedin: 'M4 9h3v11H4zM5.500 4v.01M10 20V9h3v2c1-3 7-3 7 2v7M13 20v-6',
  github:
    'M9 20c-5 1.500-5-2.500-7-3m14 6v-4c0-1 .1-1.500-.5-2 3-.4 6-1.500 6-6.500a5 5 0 00-1.400-3.500 4.700 4.700 0 00-.1-3.500s-1.100-.4-3.700 1.400a12.700 12.700 0 00-6.600 0C7.100 3.100 6 3.500 6 3.500A4.700 4.700 0 005.900 7a5 5 0 00-1.400 3.500c0 5 3 6.100 6 6.500-.6.6-.6 1.200-.5 2v4',
  file: 'M6 3h8l5 5v13H6zM14 3v5h5M9 13h7M9 17h7',
  send: 'M21 3L10 14M21 3l-7 18-4-7-7-4z',
  open: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  down: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  back: 'M20 12H5M11 5l-7 7 7 7',
  next: 'M4 12h15M13 5l7 7-7 7',
  star: 'M12 3l2.700 5.800 6.300.8-4.600 4.400 1.200 6.300L12 17.200 6.400 20.300l1.200-6.300L3 9.600l6.300-.8z',
  people:
    'M8.500 11a3.500 3.500 0 100-7 3.500 3.500 0 000 7zM2 20c0-8 13-8 13 0M16 4.500a3.500 3.500 0 010 6.500M18 14c3 .8 4 3 4 6',
  trophy: 'M7 4h10v6a5 5 0 01-10 0zM7 6H3c0 4 2 5 4 5M17 6h4c0 4-2 5-4 5M12 15v5M8 20h8',
  music: 'M9 18V5l11-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zM20 16a3 3 0 11-6 0 3 3 0 016 0z',
  ball: 'M12 21a9 9 0 100-18 9 9 0 000 18zM3.500 9.500C9 11 15 11 20.500 9.500M3.500 14.500c5.500-1.500 11.500-1.500 17 0M12 3v18',
  heart: 'M12 20S3 14.500 3 8.500A4.700 4.700 0 0112 6.500a4.700 4.700 0 019 2C21 14.500 12 20 12 20z',
};

export default function Icon({ name, size = 24 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name] || PATHS.star} />
    </svg>
  );
}
