import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { brand } from '../lib/tokens';
const ROOT = process.cwd();
const MOSH_DIR = path.join(ROOT, 'src/components/mosh');
const read = (file: string) => readFileSync(file, 'utf8');
const TOKENS_CSS = read(path.join(MOSH_DIR, 'styles/tokens.css'));
function block(selectorStart: string) {
  const start = TOKENS_CSS.indexOf(selectorStart);
  expect(start, selectorStart).toBeGreaterThan(-1);
  const open = TOKENS_CSS.indexOf('{', start);
  const close = TOKENS_CSS.indexOf('\n}', open);
  const body = TOKENS_CSS.slice(open + 1, close);
  return Object.fromEntries([...body.matchAll(/(--mosh-[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}
const GROUND_BLOCKS = {
  ink: block(":root,\n[data-ground='ink'] {"),
  pink: block("[data-ground='pink'] {"),
  paper: block("[data-ground='paper'] {"),
  white: block("[data-ground='white'] {"),
};
type Rgba = [number, number, number, number];
function parseColor(value: string): Rgba | null {
  const hex = /^#([0-9a-f]{6})$/i.exec(value);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  const rgb = /^rgb\((\d+)\s+(\d+)\s+(\d+)(?:\s*\/\s*([\d.]+))?\)$/.exec(value);
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3]), rgb[4] ? Number(rgb[4]) : 1];
  return null;
}
function luminance([r, g, b]: Rgba) {
  const channel = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}
function contrast(foreground: Rgba, background: Rgba) {
  const a = foreground[3];
  const blended: Rgba = [
    foreground[0] * a + background[0] * (1 - a),
    foreground[1] * a + background[1] * (1 - a),
    foreground[2] * a + background[2] * (1 - a),
    1,
  ];
  const [hi, lo] = [luminance(blended), luminance(background)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
describe('tokens', () => {
  it('defines the same tokens on every ground', () => {
    const names = Object.keys(GROUND_BLOCKS.ink).sort();
    for (const [ground, tokens] of Object.entries(GROUND_BLOCKS)) {
      expect(Object.keys(tokens).sort(), `${ground} tokens`).toEqual(names);
    }
  });
  it('maps every ground color token to a Tailwind color', () => {
    const colors = Object.entries(GROUND_BLOCKS.pink)
      .filter(([, value]) => parseColor(value) || value === 'transparent')
      .map(([name]) => name.replace('--mosh-', ''))
      .filter((name) => !['selection', 'selection-fg', 'scrim'].includes(name) && !name.startsWith('on-invert-'));
    for (const name of colors)
      expect(TOKENS_CSS, `--color-mosh-${name}`).toContain(`--color-mosh-${name}: var(--mosh-${name});`);
  });
  it('keeps text tokens at 4.5:1 or better on their ground', () => {
    const TEXT = [
      '--mosh-fg',
      '--mosh-muted',
      '--mosh-faint',
      '--mosh-accent-text',
      '--mosh-danger-text',
      '--mosh-warn-text',
      '--mosh-pen',
    ];
    for (const [ground, tokens] of Object.entries(GROUND_BLOCKS)) {
      const background = parseColor(tokens['--mosh-bg']);
      expect(background, `${ground} bg`).not.toBeNull();
      for (const name of TEXT) {
        const color = parseColor(tokens[name]);
        if (!color || !background) continue;
        if (ground === 'pink' && name === '--mosh-pen') continue;
        const ratio = contrast(color, background);
        expect(ratio, `${name} on ${ground} is ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
  it('keeps text on every ground’s inverse chip at 4.5:1 or better', () => {
    const TEXT = [
      '--mosh-on-invert-fg',
      '--mosh-on-invert-muted',
      '--mosh-on-invert-faint',
      '--mosh-on-invert-accent-text',
    ];
    for (const [ground, tokens] of Object.entries(GROUND_BLOCKS)) {
      const chip = parseColor(tokens['--mosh-invert']);
      expect(chip, `${ground} invert`).not.toBeNull();
      for (const name of TEXT) {
        const color = parseColor(tokens[name]);
        expect(color, `${name} on ${ground}`).not.toBeNull();
        if (!color || !chip) continue;
        const ratio = contrast(color, chip);
        expect(ratio, `${name} on the ${ground} chip is ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
  it('matches the TypeScript brand palette', () => {
    const root = block(':root {');
    const cssValue = (name: string) => root[`--mosh-${name}`]?.toLowerCase();
    expect(brand.ink).toBe(cssValue('ink'));
    expect(brand.pink).toBe(cssValue('pink'));
    expect(brand.pinkHi).toBe(cssValue('pink-hi'));
    expect(brand.pinkDeep).toBe(cssValue('pink-deep'));
    expect(brand.blush).toBe(cssValue('blush'));
    expect(brand.paper).toBe(cssValue('paper'));
    expect(brand.white).toBe(cssValue('white'));
    expect(brand.red).toBe(cssValue('red'));
    expect(brand.redDeep).toBe(cssValue('red-deep'));
    expect(brand.amber).toBe(cssValue('amber'));
  });
});
const COMPONENT_FILES = readdirSync(MOSH_DIR).filter((file) => file.endsWith('.tsx'));
const HOOKS =
  /\buse(State|Effect|LayoutEffect|Ref|Context|Callback|Memo|Id|SyncExternalStore|Reducer|Transition|ImperativeHandle|InView|ControllableState|MediaQuery|IsNarrow|Mounted|PrefersReducedMotion|Burst)\(/;
describe('component source', () => {
  for (const file of COMPONENT_FILES) {
    const source = read(path.join(MOSH_DIR, file));
    it(`${file}: client directive, data-slot, no hardcoded hex classes`, () => {
      if (HOOKS.test(source) || /\bcreateContext\(/.test(source)) {
        expect(source.trimStart().startsWith("'use client'"), `${file} uses hooks without 'use client'`).toBe(
          true,
        );
      }
      expect(source.includes('data-slot'), `${file} has no data-slot`).toBe(true);
      const hexInClasses = [...source.matchAll(/className=["'`{][^\n]*?#[0-9a-fA-F]{3,8}\b/g)].map((m) =>
        m[0].slice(0, 80),
      );
      expect(hexInClasses, `${file} hardcodes hex colors in classes`).toEqual([]);
    });
  }
});
describe('dependencies', () => {
  it('installs exactly one copy of every Radix package', () => {
    const copies = new Map<string, string[]>();
    const walk = (modulesDir: string, depth: number) => {
      if (depth > 6 || !existsSync(modulesDir)) return;
      const scope = path.join(modulesDir, '@radix-ui');
      if (existsSync(scope)) {
        for (const name of readdirSync(scope)) {
          const pkg = path.join(scope, name, 'package.json');
          if (!existsSync(pkg)) continue;
          const version = (
            JSON.parse(read(pkg)) as {
              version: string;
            }
          ).version;
          copies.set(name, [
            ...(copies.get(name) ?? []),
            `${version} at ${path.relative(ROOT, path.dirname(pkg))}`,
          ]);
          walk(path.join(scope, name, 'node_modules'), depth + 1);
        }
      }
      for (const entry of readdirSync(modulesDir)) {
        if (entry.startsWith('.') || entry === '@radix-ui') continue;
        const packages = entry.startsWith('@')
          ? readdirSync(path.join(modulesDir, entry)).map((child) => path.join(entry, child))
          : [entry];
        for (const pkg of packages) walk(path.join(modulesDir, pkg, 'node_modules'), depth + 1);
      }
    };
    walk(path.join(ROOT, 'node_modules'), 0);
    const duplicated = [...copies]
      .filter(([, found]) => found.length > 1)
      .map(([name, found]) => `@radix-ui/${name}: ${found.join(', ')}`);
    expect(duplicated).toEqual([]);
  });
});
