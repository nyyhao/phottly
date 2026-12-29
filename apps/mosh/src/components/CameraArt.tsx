import { LogoMark } from './mosh/logo';
function Glint({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${size / 100})`}
      fill="#fff5fa"
      d="M0 -50Q6 -4 42 0Q5 5 0 50Q-5 5 -42 0Q-5 -3 0 -50"
    />
  );
}
const ticks = Array.from({ length: 64 }, (_, i) => i);
export function CameraArt() {
  return (
    <svg aria-hidden className="block h-auto w-full" viewBox="0 0 640 556" fill="none">
      <defs>
        <pattern id="dots" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(20)">
          <circle cx="3" cy="3" r="2.1" fill="#ff2d9b" />
        </pattern>
        <pattern id="flash" width="8" height="8" patternUnits="userSpaceOnUse">
          <path fill="#fff5fa" d="M0 0h8v8H0z" />
          <path stroke="#bca3af" d="M8 0H0V8" />
        </pattern>
        <linearGradient id="chrome" x2="0.55" y2="1">
          <stop stopColor="#fff" />
          <stop offset=".36" stopColor="#bcafb6" />
          <stop offset=".48" stopColor="#fff" />
          <stop offset=".65" stopColor="#baadb5" />
          <stop offset="1" stopColor="#efcadc" />
        </linearGradient>
        <radialGradient id="glass" cx="0.55" cy="0.42" r="0.65">
          <stop stopColor="#100e16" />
          <stop offset=".37" stopColor="#240b28" />
          <stop offset=".58" stopColor="#711950" />
          <stop offset=".71" stopColor="#2b192d" />
          <stop offset=".88" stopColor="#0d0a11" />
          <stop offset="1" stopColor="#eb79b5" />
        </radialGradient>
        <linearGradient id="body" x1="0" y1="0" x2="0.2" y2="1">
          <stop stopColor="#ff8bc9" />
          <stop offset=".25" stopColor="#ff2d9b" />
          <stop offset=".83" stopColor="#fc3097" />
          <stop offset="1" stopColor="#bf175f" />
        </linearGradient>
      </defs>
      <circle cx="324" cy="278" r="246" fill="url(#dots)" />
      <path
        d="M35 380q-39-55 163-149T592 139q66 15-12 117"
        stroke="#ff2d9b"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <g transform="rotate(-13 320 278)" stroke="#0a0a0a" strokeWidth="6" strokeLinejoin="round">
        <rect x="83" y="146" width="470" height="291" rx="45" fill="#0a0a0a" stroke="#fff5fa" strokeWidth="19" />
        <rect x="104" y="104" width="95" height="82" rx="18" fill="#0a0a0a" stroke="#fff5fa" strokeWidth="14" />
        <rect x="110" y="106" width="84" height="54" rx="12" fill="url(#chrome)" />
        <rect x="220" y="120" width="39" height="34" rx="8" fill="#ff2d9b" />
        <rect x="82" y="135" width="476" height="284" rx="38" fill="url(#chrome)" />
        <path d="M83 218h473v161q0 38-41 38H125q-42 0-42-38Z" fill="url(#body)" />
        <rect x="108" y="164" width="107" height="38" rx="8" fill="url(#flash)" strokeWidth="5" />
        <circle cx="258" cy="185" r="13" fill="#0a0a0a" />
        <circle cx="255" cy="182" r="4" fill="white" stroke="none" />
        <rect x="438" y="161" width="83" height="43" rx="9" fill="#211622" />
        <rect x="450" y="171" width="58" height="23" rx="5" stroke="#ffd3e8" strokeWidth="2" />
        <g transform="translate(129 246)" strokeWidth="5">
          {Array.from({ length: 8 }, (_, i) => (
            <path key={i} d={`M0 ${i * 11}h42`} strokeLinecap="round" />
          ))}
        </g>
        <text
          x="159"
          y="382"
          fill="#130810"
          stroke="none"
          style={{ fontFamily: 'var(--pk-font-logo)', fontSize: 28 }}
        >
          Phottly
        </text>
        <g transform="translate(357 300)">
          <circle cx="6" cy="11" r="135" fill="#0a0a0a" stroke="#0a0a0a" />
          <circle r="137" fill="url(#chrome)" />
          <circle r="123" fill="#161519" />
          {ticks.map((t) => (
            <path
              key={t}
              d={t % 4 === 0 ? 'M0 -120v14' : 'M0 -120v8'}
              transform={`rotate(${(t * 360) / ticks.length})`}
              strokeWidth={t % 4 === 0 ? 3.5 : 2}
              stroke={t % 4 === 0 ? '#fff5fa' : '#877b81'}
            />
          ))}
          <circle r="97" fill="url(#chrome)" stroke="#111" strokeWidth="3" />
          <circle r="87" fill="url(#glass)" strokeWidth="8" />
          <circle r="51" fill="#100c14" stroke="#ff87ca" strokeWidth="1.6" />
          <circle r="42" stroke="#371029" strokeWidth="2" />
          <path d="M-65 -24Q-43-72 7-68" stroke="#ffa4d6" strokeWidth="7" strokeLinecap="round" />
          <path d="M19 72Q55 62 68 23" stroke="#f64399" strokeWidth="3" strokeLinecap="round" />
          <Glint x={-34} y={-28} size={49} />
          <Glint x={-12} y={-49} size={16} />
        </g>
        <circle cx="515" cy="265" r="17" fill="#fff5fa" strokeWidth="4" />
        <circle cx="515" cy="265" r="8" fill="#0a0a0a" strokeWidth="1" />
      </g>
      <Glint x={107} y={101} size={89} />
      <Glint x={147} y={60} size={38} />
      <Glint x={540} y={410} size={83} />
      <g transform="translate(125 449) rotate(-13)">
        <circle r="58" fill="#fff5fa" stroke="#0a0a0a" strokeWidth="5" />
        <circle r="49" stroke="#0a0a0a" strokeWidth="2" strokeDasharray="2 4" />
        <LogoMark x="-42" y="-39" width="83" height="80" color="#0a0a0a" />
      </g>
    </svg>
  );
}
