const paths = {
  flag: 'M5 21V4c5-4 9 4 15 0v10c-6 4-10-4-15 0',
  speed: 'M3 18a10 10 0 1 1 18 0M12 15l5-6M6 11l1 1m5-7v2',
  code: 'm7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  cpu: 'M5 5h14v14H5z M9 9h6v6H9z M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
  memory: 'M3 4h18v6H3zM3 14h18v6H3zM6 7h1m-1 10h1M10 7h1m-1 10h1',
  log: 'm4 5 7 7-7 7m8 0h8',
  play: 'M6 4v16l13-8z',
  step: 'M4 5v14l11-7z M19 5v14',
  pause: 'M8 5v14m8-14v14',
  reset: 'M3 4v6h6 M3.5 10a8.5 8.5 0 1 1 .7 6',
  left: 'm15 6-6 6 6 6',
  right: 'm9 6 6 6-6 6',
  down: 'm6 9 6 6 6-6',
  file: 'M6 3h8l4 4v14H6zM13 3v5h5M9 12h6m-6 4h4',
}

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none"
      stroke="currentColor" strokeWidth={name === 'pause' ? 3 : 1.8}
      strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} fill={name === 'play' ? 'currentColor' : 'none'} />
    </svg>
  )
}
