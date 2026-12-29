import { describe, expect, it } from 'vitest';
import type { RunId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeCheckImages, type CheckImagesDeps } from './check-images';
import { fakeImageClassifier, fakeOpsNotifier, inMemoryEvents, unavailableImageClassifier } from './testing/fakes';
const userId = 'user-1' as UserId;
const runId = 'run-1' as RunId;
function build(overrides: Partial<Omit<CheckImagesDeps, 'events' | 'notifier'>> = {}) {
  const events = inMemoryEvents();
  const notifier = fakeOpsNotifier();
  const deps: CheckImagesDeps = {
    uow: immediateUnitOfWork(),
    events,
    imageClassifier: fakeImageClassifier(),
    notifier,
    clock: fixedClock('2026-01-01T00:00:00Z'),
    ids: sequentialIds(),
    ...overrides,
  };
  return { checkImages: makeCheckImages(deps), events, notifier };
}
describe('checkImages', () => {
  it('allows when there are no images', async () => {
    const { checkImages } = build({ imageClassifier: unavailableImageClassifier() });
    await expect(checkImages({ userId, runId, imageUrls: [] })).resolves.toBeUndefined();
  });
  it('checks every image in mode input', async () => {
    const classifier = fakeImageClassifier();
    const { checkImages } = build({ imageClassifier: classifier });
    await checkImages({ userId, runId, imageUrls: ['https://a', 'https://b'] });
    expect(classifier.calls).toHaveLength(2);
    expect(classifier.calls.every((call) => call.mode === 'input')).toBe(true);
  });
  it('blocks when any one image is flagged, and records the event', async () => {
    let call = 0;
    const classifier = {
      classifyImage: async () => {
        call += 1;
        return call === 2
          ? {
              flagged: true,
              violation: {
                category: 'host-policy' as const,
                severity: 'medium' as const,
                reason: 'x',
                matchedTerms: [],
              },
            }
          : { flagged: false, violation: null };
      },
    };
    const { checkImages, events } = build({ imageClassifier: classifier });
    await expect(checkImages({ userId, runId, imageUrls: ['https://a', 'https://b'] })).rejects.toMatchObject({
      code: 'moderation.blocked',
    });
    expect(events.all()).toHaveLength(1);
  });
  it('fails closed when the classifier is unavailable', async () => {
    const { checkImages } = build({ imageClassifier: unavailableImageClassifier() });
    await expect(checkImages({ userId, runId, imageUrls: ['https://a'] })).rejects.toThrow(
      'classifier unreachable',
    );
  });
});
