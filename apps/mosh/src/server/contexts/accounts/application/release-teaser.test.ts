import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/server/kernel/application/ports';
import type { RunId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock } from '@/server/kernel/testing/fakes';
import { makeClaimTeaser } from './claim-teaser';
import { makeReleaseTeaser } from './release-teaser';
import { inMemoryTeaserClaims } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const runA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' as RunId;
const runB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' as RunId;
const tx = {} as Transaction;
const clock = fixedClock('2026-09-16T12:00:00Z');
describe('releaseTeaser', () => {
  it('gives the teaser back so the account can claim it again', async () => {
    const teaserClaims = inMemoryTeaserClaims();
    const claimTeaser = makeClaimTeaser({ teaserClaims, clock });
    const releaseTeaser = makeReleaseTeaser({ teaserClaims });
    await claimTeaser(tx, owner, runA);
    await releaseTeaser(tx, owner, runA);
    await expect(teaserClaims.get(owner)).resolves.toBeNull();
    await expect(claimTeaser(tx, owner, runB)).resolves.toBeUndefined();
  });
  it('is a no-op when there is nothing to release', async () => {
    const releaseTeaser = makeReleaseTeaser({ teaserClaims: inMemoryTeaserClaims() });
    await expect(releaseTeaser(tx, owner, runA)).resolves.toBeUndefined();
  });
  it('never undoes a claim for a different run', async () => {
    const teaserClaims = inMemoryTeaserClaims();
    const claimTeaser = makeClaimTeaser({ teaserClaims, clock });
    const releaseTeaser = makeReleaseTeaser({ teaserClaims });
    await claimTeaser(tx, owner, runA);
    await releaseTeaser(tx, owner, runB);
    await expect(teaserClaims.get(owner)).resolves.toMatchObject({ runId: runA });
  });
});
