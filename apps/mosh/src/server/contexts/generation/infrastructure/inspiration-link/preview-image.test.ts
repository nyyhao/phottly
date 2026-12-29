import { describe, expect, it } from 'vitest';
import { extractPreviewImageUrl, readBodyWithCap } from './preview-image';
const PIN_PAGE = (head: string) =>
  `<!DOCTYPE html><html><head>${head}</head><body><img src="/decoy.jpg"></body></html>`;
describe('extractPreviewImageUrl', () => {
  it('reads og:image with property before content', () => {
    const html = PIN_PAGE('<meta property="og:image" content="https://i.pinimg.com/originals/ab/cd/ef.jpg" />');
    expect(extractPreviewImageUrl(html, 'https://www.pinterest.com/pin/123/')).toBe(
      'https://i.pinimg.com/originals/ab/cd/ef.jpg',
    );
  });
  it('reads og:image with content before property (attribute order varies in the wild)', () => {
    const html = PIN_PAGE('<meta content="https://i.pinimg.com/originals/ab/cd/ef.jpg" property="og:image">');
    expect(extractPreviewImageUrl(html, 'https://www.pinterest.com/pin/123/')).toBe(
      'https://i.pinimg.com/originals/ab/cd/ef.jpg',
    );
  });
  it('prefers og:image:secure_url over og:image', () => {
    const html = PIN_PAGE(
      '<meta property="og:image" content="http://cdn.example.com/plain.jpg">' +
        '<meta property="og:image:secure_url" content="https://cdn.example.com/secure.jpg">',
    );
    expect(extractPreviewImageUrl(html, 'https://example.com/')).toBe('https://cdn.example.com/secure.jpg');
  });
  it('falls back to twitter:image (name= attribute) when og tags are absent', () => {
    const html = PIN_PAGE('<meta name="twitter:image" content="https://cdn.example.com/tw.jpg">');
    expect(extractPreviewImageUrl(html, 'https://example.com/')).toBe('https://cdn.example.com/tw.jpg');
  });
  it('decodes HTML entities in the content attribute', () => {
    const html = PIN_PAGE('<meta property="og:image" content="https://cdn.example.com/img.jpg?a=1&amp;b=2">');
    expect(extractPreviewImageUrl(html, 'https://example.com/')).toBe('https://cdn.example.com/img.jpg?a=1&b=2');
  });
  it('resolves a relative og:image against the page URL', () => {
    const html = PIN_PAGE('<meta property="og:image" content="/media/pin.jpg">');
    expect(extractPreviewImageUrl(html, 'https://www.pinterest.com/pin/123/')).toBe(
      'https://www.pinterest.com/media/pin.jpg',
    );
  });
  it('returns null when no preview meta exists', () => {
    expect(extractPreviewImageUrl(PIN_PAGE(''), 'https://example.com/')).toBeNull();
  });
  it('returns null for non-http(s) schemes', () => {
    const html = PIN_PAGE('<meta property="og:image" content="data:image/png;base64,AAAA">');
    expect(extractPreviewImageUrl(html, 'https://example.com/')).toBeNull();
  });
  it('ignores single-quoted attributes gracefully', () => {
    const html = PIN_PAGE("<meta property='og:image' content='https://cdn.example.com/sq.jpg'>");
    expect(extractPreviewImageUrl(html, 'https://example.com/')).toBe('https://cdn.example.com/sq.jpg');
  });
});
describe('readBodyWithCap', () => {
  const responseOf = (chunks: string[]) => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
        controller.close();
      },
    });
    return new Response(stream);
  };
  it('reads a small body fully', async () => {
    await expect(readBodyWithCap(responseOf(['hello ', 'world']), 1024)).resolves.toBe('hello world');
  });
  it('stops at the cap instead of buffering the whole body', async () => {
    const big = 'x'.repeat(64);
    const text = await readBodyWithCap(responseOf([big, big, big]), 100);
    expect(text.length).toBeLessThanOrEqual(128);
    expect(text.startsWith('xxxx')).toBe(true);
  });
  it('returns empty string for a bodyless response', async () => {
    await expect(readBodyWithCap(new Response(null), 100)).resolves.toBe('');
  });
});
