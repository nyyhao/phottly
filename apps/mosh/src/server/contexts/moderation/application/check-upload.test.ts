import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeCheckUpload, type CheckUploadDeps } from './check-upload';
import {
  fakeFaceAgeClassifier,
  fakeImageClassifier,
  fakeOpsNotifier,
  inMemoryEvents,
  unavailableFaceAgeClassifier,
  unavailableImageClassifier,
} from './testing/fakes';
const userId = 'user-1' as UserId;
const content = { bytes: new Uint8Array([1, 2, 3]), contentType: 'image/png' };
function build(overrides: Partial<Omit<CheckUploadDeps, 'events' | 'notifier'>> = {}) {
  const events = inMemoryEvents();
  const notifier = fakeOpsNotifier();
  const deps: CheckUploadDeps = {
    uow: immediateUnitOfWork(),
    events,
    faceAgeClassifier: fakeFaceAgeClassifier(),
    imageClassifier: fakeImageClassifier(),
    notifier,
    clock: fixedClock('2026-01-01T00:00:00Z'),
    ids: sequentialIds(),
    ...overrides,
  };
  return { checkUpload: makeCheckUpload(deps), events, notifier };
}
describe('checkUpload', () => {
  it('allows a clean face upload', async () => {
    const { checkUpload } = build();
    await expect(checkUpload({ userId, purpose: 'face', content })).resolves.toBeUndefined();
  });
  it('allows a clean non-face upload', async () => {
    const { checkUpload } = build();
    await expect(checkUpload({ userId, purpose: 'product', content })).resolves.toBeUndefined();
  });
  it('blocks a face upload with a restricted subject, and records the event with its score', async () => {
    const { checkUpload, events, notifier } = build({
      faceAgeClassifier: fakeFaceAgeClassifier({ blocked: true, hasRealFace: true, highestMinorScore: 0.9 }),
    });
    await expect(checkUpload({ userId, purpose: 'face', content })).rejects.toMatchObject({
      details: { category: 'restricted-subject' },
    });
    expect(events.all()).toMatchObject([
      { source: 'upload', category: 'restricted-subject', detail: { highestMinorScore: 0.9 } },
    ]);
    expect(notifier.events).toMatchObject([
      { type: 'upload_block', userId, reason: expect.stringContaining('purpose face, highestMinorScore 0.9') },
    ]);
  });
  it.each(['reference', 'product', 'inspiration', 'workflow_input'] as const)(
    'blocks a %s upload with a restricted subject',
    async (purpose) => {
      const { checkUpload, events } = build({
        faceAgeClassifier: fakeFaceAgeClassifier({ blocked: true, hasRealFace: true, highestMinorScore: 0.7 }),
      });
      await expect(checkUpload({ userId, purpose, content })).rejects.toMatchObject({
        details: { category: 'restricted-subject' },
      });
      expect(events.all()).toMatchObject([{ source: 'upload', category: 'restricted-subject' }]);
    },
  );
  it('blocks a face upload with no real face', async () => {
    const { checkUpload } = build({
      faceAgeClassifier: fakeFaceAgeClassifier({ blocked: false, hasRealFace: false, highestMinorScore: 0 }),
    });
    await expect(checkUpload({ userId, purpose: 'face', content })).rejects.toMatchObject({
      details: { category: 'high-risk-term' },
    });
  });
  it('does not require a real face for a non-face purpose', async () => {
    const { checkUpload } = build({
      faceAgeClassifier: fakeFaceAgeClassifier({ blocked: false, hasRealFace: false, highestMinorScore: 0 }),
    });
    await expect(checkUpload({ userId, purpose: 'reference', content })).resolves.toBeUndefined();
  });
  it('blocks flagged content regardless of purpose', async () => {
    const verdict = {
      flagged: true,
      violation: { category: 'host-policy' as const, severity: 'medium' as const, reason: 'x', matchedTerms: [] },
    };
    const { checkUpload } = build({ imageClassifier: fakeImageClassifier({ input: verdict }) });
    await expect(checkUpload({ userId, purpose: 'product', content })).rejects.toMatchObject({
      details: { category: 'host-policy' },
    });
  });
  it.each(['face', 'product'] as const)(
    'fails closed when the face-age classifier is unavailable for a %s upload',
    async (purpose) => {
      const { checkUpload } = build({ faceAgeClassifier: unavailableFaceAgeClassifier() });
      await expect(checkUpload({ userId, purpose, content })).rejects.toThrow('classifier unreachable');
    },
  );
  it('fails closed when the image classifier is unavailable', async () => {
    const { checkUpload } = build({ imageClassifier: unavailableImageClassifier() });
    await expect(checkUpload({ userId, purpose: 'reference', content })).rejects.toThrow('classifier unreachable');
  });
});
