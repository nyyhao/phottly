const heart = 'M50 96 L10 50 C-1 37 3 13 24 8.5 C37 6 46 13 50 22 C54 13 63 6 76 8.5 C97 13 101 37 90 50 Z';
const knots = [
  [14, 44],
  [27, 11],
  [73, 11],
  [86, 44],
  [33, 72],
  [67, 72],
] as const;
const barbs = knots
  .map(([x, y]) => `M${x - 7} ${y - 7} L${x + 7} ${y + 7} M${x + 7} ${y - 7} L${x - 7} ${y + 7}`)
  .join(' ');

export function BarbedHeart({ knockout = false }: { knockout?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      className="barbed-heart"
      viewBox="-15 -15 130 126"
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {knockout && (
        <g stroke="var(--logo-cut)">
          <path d={heart} fill="var(--logo-cut)" strokeWidth="25" />
          <path d={barbs} strokeWidth="15" />
        </g>
      )}
      <path d={heart} strokeWidth="11" />
      <path d={barbs} strokeWidth="6" />
    </svg>
  );
}

export function MoshLogo() {
  return (
    <span className="mosh-logo">
      <span className="visually-hidden">Phottly</span>
      <span aria-hidden="true">
        <span>Ph</span>
        <BarbedHeart knockout />
        <span>t</span>
        <span>t</span>
        <span>l</span>
        <span>y</span>
      </span>
    </span>
  );
}

export function HeartSpinner() {
  return (
    <svg
      aria-hidden="true"
      className="heart-spinner"
      viewBox="-10 -2 120 104"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="11"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={heart} strokeOpacity=".22" />
      <path d={heart} pathLength="1" />
    </svg>
  );
}

export function MoshCanvasHeading() {
  return (
    <>
      <BarbedHeart />
      <h2>
        Your canvas <br />
        is{' '}
        <span className="mosh-circled">
          ready
          <svg
            aria-hidden="true"
            viewBox="0 0 200 100"
            preserveAspectRatio="none"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
          >
            <path
              d="M104 8 C160 6 196 26 194 52 C192 80 150 95 98 94 C44 93 6 78 7 50 C8 22 52 7 118 12"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </span>
      </h2>
    </>
  );
}
