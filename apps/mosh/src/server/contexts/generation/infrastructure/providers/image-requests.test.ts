import { describe, expect, it } from 'vitest';
import type { ImageModelKey } from '../../domain/models/model-keys';
import type { ImageRenderRequest } from './contracts';
import { KIE_IMAGE_REQUESTS } from './kie/image-requests';
import type { ProviderRequest } from './kit/provider-module';
import { POYO_IMAGE_REQUESTS } from './poyo/image-requests';
function buildImageProviderRequest(
  key: ImageModelKey,
  request: ImageRenderRequest,
): {
  poyo: ProviderRequest;
  kie: ProviderRequest;
} {
  return { poyo: POYO_IMAGE_REQUESTS[key]!(request)!, kie: KIE_IMAGE_REQUESTS[key]!(request)! };
}
function request(overrides: Partial<ImageRenderRequest> = {}): ImageRenderRequest {
  return { prompt: 'a photo of a fox', referenceUrls: [], aspectRatio: '1:1', resolution: '1K', ...overrides };
}
describe('nano-banana-2', () => {
  it('builds a text-to-image request on both legs when there are no references', () => {
    const { poyo, kie } = buildImageProviderRequest('nano-banana-2', request());
    expect(poyo).toEqual({
      model: 'nano-banana-2-new',
      input: { prompt: 'a photo of a fox', size: '1:1', google_search: false, resolution: '1K' },
    });
    expect(kie).toEqual({
      model: 'nano-banana-2',
      input: {
        prompt: 'a photo of a fox',
        image_input: [],
        aspect_ratio: '1:1',
        google_search: false,
        resolution: '1K',
        output_format: 'jpg',
      },
    });
  });
  it('switches to the edit model and carries references on both legs', () => {
    const { poyo, kie } = buildImageProviderRequest(
      'nano-banana-2',
      request({ referenceUrls: ['https://ref/1.png'] }),
    );
    expect(poyo.model).toBe('nano-banana-2-new-edit');
    expect(poyo.input).toMatchObject({ image_urls: ['https://ref/1.png'] });
    expect(kie.model).toBe('nano-banana-2');
    expect(kie.input).toMatchObject({ image_input: ['https://ref/1.png'] });
  });
  it('caps references at 14 and falls back an unrecognized PoYo size to 1:1', () => {
    const references = Array.from({ length: 20 }, (_, i) => `https://ref/${i}.png`);
    const { poyo, kie } = buildImageProviderRequest(
      'nano-banana-2',
      request({ referenceUrls: references, aspectRatio: '2.5:1' }),
    );
    expect((poyo.input.image_urls as string[]).length).toBe(14);
    expect((kie.input.image_input as string[]).length).toBe(14);
    expect(poyo.input.size).toBe('1:1');
    expect(kie.input.aspect_ratio).toBe('2.5:1');
  });
});
describe('nano-banana-2-lite', () => {
  it('never sends a resolution field on either leg', () => {
    const { poyo, kie } = buildImageProviderRequest('nano-banana-2-lite', request({ resolution: '4K' }));
    expect(poyo.input).not.toHaveProperty('resolution');
    expect(kie.input).not.toHaveProperty('resolution');
  });
  it('truncates the Kie prompt to 20000 chars and caps Kie references at 10 even with 14 resolved', () => {
    const longPrompt = 'x'.repeat(25000);
    const references = Array.from({ length: 14 }, (_, i) => `https://ref/${i}.png`);
    const { poyo, kie } = buildImageProviderRequest(
      'nano-banana-2-lite',
      request({ prompt: longPrompt, referenceUrls: references }),
    );
    expect(poyo.model).toBe('nano-banana-2-lite-edit');
    expect((poyo.input.image_urls as string[]).length).toBe(14);
    expect(kie.model).toBe('nano-banana-2-lite');
    expect((kie.input.prompt as string).length).toBe(20000);
    expect((kie.input.image_urls as string[]).length).toBe(10);
  });
});
describe('nano-banana-pro', () => {
  it('falls back an unrecognized size to auto (not 1:1) and pins output_format to jpg', () => {
    const { poyo, kie } = buildImageProviderRequest('nano-banana-pro', request({ aspectRatio: 'weird' }));
    expect(poyo.model).toBe('nano-banana-pro');
    expect(poyo.input).toMatchObject({ size: 'auto', output_format: 'jpg', enable_web_search: false });
    expect(kie.input).toMatchObject({ aspect_ratio: 'weird', output_format: 'jpg' });
    expect(kie.input).not.toHaveProperty('google_search');
  });
  it('caps references at 8', () => {
    const references = Array.from({ length: 10 }, (_, i) => `https://ref/${i}.png`);
    const { poyo, kie } = buildImageProviderRequest('nano-banana-pro', request({ referenceUrls: references }));
    expect((poyo.input.image_urls as string[]).length).toBe(8);
    expect((kie.input.image_input as string[]).length).toBe(8);
  });
});
describe('gpt-image-2', () => {
  it('pins PoYo quality to low and truncates the shared prompt to 20000 chars', () => {
    const { poyo, kie } = buildImageProviderRequest('gpt-image-2', request({ prompt: 'y'.repeat(25000) }));
    expect(poyo.input.quality).toBe('low');
    expect((poyo.input.prompt as string).length).toBe(20000);
    expect((kie.input.prompt as string).length).toBe(20000);
  });
  it('forces a 4K request at auto or 1:1 down to 1K, but not at another ratio', () => {
    const square = buildImageProviderRequest('gpt-image-2', request({ aspectRatio: '1:1', resolution: '4K' }));
    expect(square.poyo.input.resolution).toBe('1K');
    expect(square.kie.input.resolution).toBe('1K');
    const wide = buildImageProviderRequest('gpt-image-2', request({ aspectRatio: '16:9', resolution: '4K' }));
    expect(wide.poyo.input.resolution).toBe('4K');
    expect(wide.kie.input.resolution).toBe('4K');
  });
  it('uses input_urls (not image_input) as the Kie edit reference field', () => {
    const { kie, poyo } = buildImageProviderRequest(
      'gpt-image-2',
      request({ referenceUrls: ['https://ref/1.png'] }),
    );
    expect(poyo.model).toBe('gpt-image-2-edit');
    expect(poyo.input).toMatchObject({ image_urls: ['https://ref/1.png'] });
    expect(kie.model).toBe('gpt-image-2-image-to-image');
    expect(kie.input).toMatchObject({ input_urls: ['https://ref/1.png'] });
  });
  it('falls back an unrecognized aspect ratio to auto', () => {
    const { poyo } = buildImageProviderRequest('gpt-image-2', request({ aspectRatio: 'nope' }));
    expect(poyo.input.size).toBe('auto');
  });
});
describe('gpt-image-2-5 flare/sunburst', () => {
  it('uses the right provider model ids per variant and per edit/text-to-image', () => {
    const flareT2i = buildImageProviderRequest('gpt-image-2-5-flare', request());
    expect(flareT2i.poyo.model).toBe('gpt-image-2.5-flare');
    expect(flareT2i.kie.model).toBe('gpt-image-2-5-flare-text-to-image');
    const sunburstEdit = buildImageProviderRequest(
      'gpt-image-2-5-sunburst',
      request({ referenceUrls: ['https://ref/1.png'] }),
    );
    expect(sunburstEdit.poyo.model).toBe('gpt-image-2.5-sunburst');
    expect(sunburstEdit.kie.model).toBe('gpt-image-2-5-sunburst-image-to-image');
  });
  it('maps 4:5 and 5:4 to their nearest Kie text-to-image neighbor, but keeps them for image-to-image', () => {
    const t2i = buildImageProviderRequest('gpt-image-2-5-flare', request({ aspectRatio: '4:5' }));
    expect(t2i.kie.input.aspect_ratio).toBe('3:4');
    const i2i = buildImageProviderRequest(
      'gpt-image-2-5-flare',
      request({ aspectRatio: '4:5', referenceUrls: ['https://ref/1.png'] }),
    );
    expect(i2i.kie.input.aspect_ratio).toBe('4:5');
  });
  it('forces 1K at size=auto and truncates prompts per provider (32000 PoYo, 20000 Kie)', () => {
    const { poyo, kie } = buildImageProviderRequest(
      'gpt-image-2-5-flare',
      request({ aspectRatio: 'auto', resolution: '4K', prompt: 'z'.repeat(40000) }),
    );
    expect(poyo.input.resolution).toBe('1K');
    expect(kie.input.resolution).toBe('1K');
    expect((poyo.input.prompt as string).length).toBe(32000);
    expect((kie.input.prompt as string).length).toBe(20000);
  });
  it('caps references at 16', () => {
    const references = Array.from({ length: 20 }, (_, i) => `https://ref/${i}.png`);
    const { poyo } = buildImageProviderRequest('gpt-image-2-5-flare', request({ referenceUrls: references }));
    expect((poyo.input.image_urls as string[]).length).toBe(16);
  });
});
describe('seedream-5-pro', () => {
  it('always renders 9:16 at 2K regardless of the requested aspect ratio and resolution', () => {
    const { poyo, kie } = buildImageProviderRequest(
      'seedream-5-pro',
      request({ aspectRatio: '16:9', resolution: '1K' }),
    );
    expect(poyo.input).toMatchObject({ size: '9:16', resolution: '2K' });
    expect(kie.input).toMatchObject({ aspect_ratio: '9:16', quality: 'high' });
  });
  it('turns the safety checker on for both providers whenever references are present', () => {
    const { poyo, kie } = buildImageProviderRequest(
      'seedream-5-pro',
      request({ referenceUrls: ['https://ref/1.png'] }),
    );
    expect(poyo.model).toBe('seedream-5.0-pro-edit');
    expect(poyo.input).toMatchObject({ enable_safety_checker: true });
    expect(kie.model).toBe('seedream/5-pro-image-to-image');
    expect(kie.input).toMatchObject({ nsfw_checker: true });
  });
  it('omits the safety checker fields entirely with no references', () => {
    const { poyo, kie } = buildImageProviderRequest('seedream-5-pro', request());
    expect(poyo.input).not.toHaveProperty('enable_safety_checker');
    expect(kie.input).not.toHaveProperty('nsfw_checker');
  });
  it('truncates the Kie prompt to 5000 chars and caps references at 10', () => {
    const references = Array.from({ length: 14 }, (_, i) => `https://ref/${i}.png`);
    const { kie } = buildImageProviderRequest(
      'seedream-5-pro',
      request({ prompt: 'w'.repeat(6000), referenceUrls: references }),
    );
    expect((kie.input.prompt as string).length).toBe(5000);
    expect((kie.input.image_urls as string[]).length).toBe(10);
  });
});
