export const WAVE_WIDTH = 2880;
export const WAVE_HEIGHT = 160;
const PERIOD = WAVE_WIDTH / 2;
const SAMPLES = 6;
type Harmonic = readonly [number, number, number];
const round = (n: number) => Math.round(n * 10) / 10;
function wave(center: number, harmonics: readonly Harmonic[], floor: number) {
  const k = (cycles: number) => (2 * Math.PI * cycles) / PERIOD;
  const y = (x: number) => harmonics.reduce((sum, [c, a, p]) => sum + a * Math.sin(k(c) * x + p), center);
  const slope = (x: number) => harmonics.reduce((sum, [c, a, p]) => sum + a * k(c) * Math.cos(k(c) * x + p), 0);
  const step = PERIOD / SAMPLES;
  const t = step / 3;
  let d = `M0,${round(y(0))}`;
  for (let x = 0; x < WAVE_WIDTH; x += step) {
    const x2 = x + step;
    d += `C${round(x + t)},${round(y(x) + t * slope(x))} ${round(x2 - t)},${round(y(x2) - t * slope(x2))} ${x2},${round(y(x2))}`;
  }
  return `${d}L${WAVE_WIDTH},${floor}L0,${floor}Z`;
}
export const WAVE_SHAPES = [
  {
    front: wave(
      94,
      [
        [1, 24, 0],
        [2, 9, 1.9],
      ],
      WAVE_HEIGHT,
    ),
    back: wave(
      72,
      [
        [1, 22, 2.4],
        [2, 10, 4.4],
      ],
      146,
    ),
  },
  {
    front: wave(
      92,
      [
        [1, 22, 1.1],
        [2, 11, 0.2],
      ],
      WAVE_HEIGHT,
    ),
    back: wave(
      70,
      [
        [1, 25, 3.9],
        [2, 7, 2.6],
      ],
      146,
    ),
  },
  {
    front: wave(
      96,
      [
        [1, 26, 2.2],
        [2, 7, 5.1],
      ],
      WAVE_HEIGHT,
    ),
    back: wave(
      74,
      [
        [1, 20, 5.3],
        [2, 12, 1.2],
      ],
      146,
    ),
  },
  {
    front: wave(
      98,
      [
        [1, 16, 0.6],
        [3, 8, 2.8],
      ],
      WAVE_HEIGHT,
    ),
    back: wave(
      76,
      [
        [1, 18, 3.1],
        [3, 9, 0.4],
      ],
      146,
    ),
  },
] as const;
export type WaveVariant = 0 | 1 | 2 | 3;
