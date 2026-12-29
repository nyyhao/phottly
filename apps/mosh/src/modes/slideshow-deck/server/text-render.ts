import sharp from 'sharp';
import type { SlideshowTextPosition, SlideshowTextStyle } from '../definition';
const FONT_FAMILY = `'DejaVu Sans', 'Helvetica Neue', 'Arial', sans-serif`;
function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
export function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if ((current + ' ' + word).length <= maxChars) {
      current += ' ' + word;
    } else {
      lines.push(current);
      current = word;
    }
    while (current.length > maxChars) {
      lines.push(current.slice(0, maxChars));
      current = current.slice(maxChars);
    }
  }
  if (current) lines.push(current);
  return lines;
}
interface StyleSpec {
  readonly maxChars: number;
  readonly fontScale: number;
  readonly weight: number;
  readonly lineHeightFactor: number;
}
const STYLE_SPECS: Readonly<Record<SlideshowTextStyle, StyleSpec>> = {
  classic_white: { maxChars: 24, fontScale: 0.046, weight: 600, lineHeightFactor: 1.32 },
  pill: { maxChars: 22, fontScale: 0.044, weight: 600, lineHeightFactor: 1.42 },
  small_lower: { maxChars: 30, fontScale: 0.034, weight: 500, lineHeightFactor: 1.38 },
};
function anchorY(position: SlideshowTextPosition, height: number, blockHeight: number): number {
  const centerAt =
    position === 'upper_third' ? height * 0.3 : position === 'lower_third' ? height * 0.72 : height * 0.5;
  return Math.max(height * 0.06, centerAt - blockHeight / 2);
}
const CHAR_WIDTH_FACTOR = 0.52;
export type BurnTextOptions = {
  readonly text: string;
  readonly subText?: string | null;
  readonly style: SlideshowTextStyle;
  readonly position: SlideshowTextPosition;
};
function buildOverlaySvg(width: number, height: number, opts: BurnTextOptions): string {
  const spec = STYLE_SPECS[opts.style];
  const fontSize = Math.round(width * spec.fontScale);
  const lineHeight = Math.round(fontSize * spec.lineHeightFactor);
  const lines = wrapText(opts.text, spec.maxChars);
  const subLines = opts.subText ? wrapText(opts.subText, spec.maxChars + 8) : [];
  const subFontSize = Math.round(fontSize * 0.62);
  const subLineHeight = Math.round(subFontSize * 1.4);
  const blockHeight =
    lines.length * lineHeight + (subLines.length ? subLines.length * subLineHeight + lineHeight * 0.35 : 0);
  const top = anchorY(opts.position, height, blockHeight);
  const cx = width / 2;
  const parts: string[] = [];
  if (opts.style === 'pill') {
    lines.forEach((line, i) => {
      const textWidth = Math.min(width * 0.9, line.length * fontSize * CHAR_WIDTH_FACTOR);
      const padX = fontSize * 0.55;
      const pillW = textWidth + padX * 2;
      const pillH = lineHeight * 1.02;
      const y = top + i * lineHeight;
      parts.push(
        `<rect x="${(cx - pillW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${pillW.toFixed(1)}" height="${pillH.toFixed(1)}" rx="${(fontSize * 0.42).toFixed(1)}" fill="#ffffff"/>`,
      );
    });
    lines.forEach((line, i) => {
      const y = top + i * lineHeight + lineHeight * 0.5;
      parts.push(
        `<text x="${cx}" y="${y.toFixed(1)}" font-family="${FONT_FAMILY}" font-size="${fontSize}" font-weight="${spec.weight}" fill="#000000" text-anchor="middle" dominant-baseline="central">${escapeXml(line)}</text>`,
      );
    });
  } else {
    lines.forEach((line, i) => {
      const y = top + i * lineHeight + lineHeight * 0.5;
      const common = `x="${cx}" y="${y.toFixed(1)}" font-family="${FONT_FAMILY}" font-size="${fontSize}" font-weight="${spec.weight}" text-anchor="middle" dominant-baseline="central"`;
      parts.push(
        `<text ${common} fill="#000000" fill-opacity="0.5" transform="translate(2,2)">${escapeXml(line)}</text>`,
      );
      parts.push(`<text ${common} fill="#ffffff">${escapeXml(line)}</text>`);
    });
  }
  if (subLines.length) {
    const subTop = top + lines.length * lineHeight + lineHeight * 0.35;
    subLines.forEach((line, i) => {
      const y = subTop + i * subLineHeight + subLineHeight * 0.5;
      const common = `x="${cx}" y="${y.toFixed(1)}" font-family="${FONT_FAMILY}" font-size="${subFontSize}" font-weight="400" text-anchor="middle" dominant-baseline="central"`;
      if (opts.style === 'pill') {
        const textWidth = Math.min(width * 0.86, line.length * subFontSize * CHAR_WIDTH_FACTOR);
        const padX = subFontSize * 0.5;
        parts.push(
          `<rect x="${(cx - textWidth / 2 - padX).toFixed(1)}" y="${(y - subLineHeight * 0.5).toFixed(1)}" width="${(textWidth + padX * 2).toFixed(1)}" height="${(subLineHeight * 1.0).toFixed(1)}" rx="${(subFontSize * 0.4).toFixed(1)}" fill="#ffffff"/>`,
        );
        parts.push(`<text ${common} fill="#000000">${escapeXml(line)}</text>`);
      } else {
        parts.push(
          `<text ${common} fill="#000000" fill-opacity="0.5" transform="translate(1.5,1.5)">${escapeXml(line)}</text>`,
        );
        parts.push(`<text ${common} fill="#ffffff">${escapeXml(line)}</text>`);
      }
    });
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${parts.join('')}</svg>`;
}
export async function burnSlideText(imageBuffer: Uint8Array, opts: BurnTextOptions): Promise<Buffer> {
  const base = sharp(imageBuffer, { failOn: 'none' }).rotate();
  const meta = await base.metadata();
  const width = meta.width ?? 1080;
  const height = meta.height ?? 1920;
  const svg = buildOverlaySvg(width, height, opts);
  return base
    .composite([{ input: Buffer.from(svg), top: 0, left: 0 }])
    .jpeg({ quality: 92 })
    .toBuffer();
}
