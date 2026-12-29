import { describe, expect, it } from 'vitest';
import { AppError } from '@/server/kernel/domain/errors';
import type { TextGenerationRequest, TextModel } from '../contracts';
import { createFallbackTextModel } from './fallback-text-model';
function fakeModel(name: string, run: (request: TextGenerationRequest) => Promise<string>): TextModel {
  return { name, generate: run };
}
function request(): TextGenerationRequest {
  return { prompt: 'plan a scene', format: 'text' };
}
describe('createFallbackTextModel', () => {
  it("returns the first model's result when it succeeds", async () => {
    const a = fakeModel('a', async () => 'from a');
    const b = fakeModel('b', async () => {
      throw new Error('should not be called');
    });
    const model = createFallbackTextModel([a, b]);
    await expect(model.generate(request())).resolves.toBe('from a');
  });
  it('names itself after the chain', () => {
    const a = fakeModel('a', async () => 'x');
    const b = fakeModel('b', async () => 'y');
    expect(createFallbackTextModel([a, b]).name).toBe('a -> b');
  });
  it('moves to the next model on an unavailable error', async () => {
    const a = fakeModel('a', async () => {
      throw new AppError('unavailable', 'provider.a_unavailable', 'down');
    });
    const b = fakeModel('b', async () => 'from b');
    await expect(createFallbackTextModel([a, b]).generate(request())).resolves.toBe('from b');
  });
  it('moves to the next model on a rate_limited error', async () => {
    const a = fakeModel('a', async () => {
      throw new AppError('rate_limited', 'provider.a_rate_limited', 'slow down');
    });
    const b = fakeModel('b', async () => 'from b');
    await expect(createFallbackTextModel([a, b]).generate(request())).resolves.toBe('from b');
  });
  it('moves to the next model on provider.text_failed', async () => {
    const a = fakeModel('a', async () => {
      throw new AppError('internal', 'provider.text_failed', 'nothing usable');
    });
    const b = fakeModel('b', async () => 'from b');
    await expect(createFallbackTextModel([a, b]).generate(request())).resolves.toBe('from b');
  });
  it('never tries another model after a content refusal', async () => {
    let bCalled = false;
    const a = fakeModel('a', async () => {
      throw new AppError('invalid', 'provider.content_refused', 'refused');
    });
    const b = fakeModel('b', async () => {
      bCalled = true;
      return 'from b';
    });
    const error = await createFallbackTextModel([a, b])
      .generate(request())
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).code).toBe('provider.content_refused');
    expect(bCalled).toBe(false);
  });
  it('stops immediately on an error it does not recognize as fallback-worthy', async () => {
    let bCalled = false;
    const a = fakeModel('a', async () => {
      throw new AppError('forbidden', 'provider.a_forbidden', 'nope');
    });
    const b = fakeModel('b', async () => {
      bCalled = true;
      return 'from b';
    });
    await expect(createFallbackTextModel([a, b]).generate(request())).rejects.toThrow('nope');
    expect(bCalled).toBe(false);
  });
  it('stops on a plain (non-AppError) error rather than masking it behind another model', async () => {
    let bCalled = false;
    const a = fakeModel('a', async () => {
      throw new Error('unexpected bug');
    });
    const b = fakeModel('b', async () => {
      bCalled = true;
      return 'from b';
    });
    await expect(createFallbackTextModel([a, b]).generate(request())).rejects.toThrow('unexpected bug');
    expect(bCalled).toBe(false);
  });
  it('throws the last error when every model fails', async () => {
    const a = fakeModel('a', async () => {
      throw new AppError('unavailable', 'provider.a_unavailable', 'a down');
    });
    const b = fakeModel('b', async () => {
      throw new AppError('unavailable', 'provider.b_unavailable', 'b down');
    });
    const error = await createFallbackTextModel([a, b])
      .generate(request())
      .catch((e: unknown) => e);
    expect((error as AppError).message).toBe('b down');
  });
  it('refuses to be built with no models', () => {
    expect(() => createFallbackTextModel([])).toThrow();
  });
});
