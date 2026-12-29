import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import type { PricingPolicy } from '../domain/models/pricing';
import { makeGetModeCatalog } from './get-mode-catalog';
import { fakeEntitlements, inMemoryModeSettings } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const user: Actor = { kind: 'user', userId: owner, isAdmin: false };
const admin: Actor = { kind: 'user', userId: owner, isAdmin: true };
const policy: PricingPolicy = { netUsdPerCredit: 0.000894529, targetGrossMargin: 0.4 };
function setup(
  granted: Parameters<typeof fakeEntitlements>[0] = [],
  overrides: Parameters<typeof inMemoryModeSettings>[0] = {},
) {
  const entitlements = fakeEntitlements(granted);
  const modeSettings = inMemoryModeSettings(overrides);
  const getModeCatalog = makeGetModeCatalog({ entitlements, modeSettings, pricingPolicy: policy });
  return { getModeCatalog };
}
describe('getModeCatalog', () => {
  it('refuses a system actor', async () => {
    const { getModeCatalog } = setup();
    await expect(getModeCatalog({ kind: 'system', name: 'cron' })).rejects.toMatchObject({
      code: 'generation.actor_not_user',
    });
  });
  it('lists startable modes in registry order, hiding admin-only modes from members', async () => {
    const { getModeCatalog } = setup();
    const catalog = await getModeCatalog(user);
    const keys = catalog.map((entry) => entry.key);
    expect(keys).toEqual([
      'create_image',
      'create_video',
      'custom_scene',
      'edit',
      'image_to_json',
      'inspiration',
      'posts',
      'selfies',
      'ugc_reaction',
      'ultrareal_remix',
      'ultrareal_selfies',
      'video',
    ]);
    expect(keys).not.toContain('slideshow_deck');
    expect(keys).not.toContain('legacy_hook');
  });
  it('shows admin-only modes to an admin actor, still in registry order', async () => {
    const { getModeCatalog } = setup();
    const catalog = await getModeCatalog(admin);
    const keys = catalog.map((entry) => entry.key);
    expect(keys).toContain('slideshow_deck');
    expect(keys.indexOf('create_video')).toBeLessThan(keys.indexOf('slideshow_deck'));
  });
  it('hides a mode an admin switched off, from admins too', async () => {
    const { getModeCatalog } = setup([], { selfies: 'disabled' });
    expect((await getModeCatalog(admin)).map((entry) => entry.key)).not.toContain('selfies');
  });
  it('follows an admin override that opens an admin-only mode to members', async () => {
    const { getModeCatalog } = setup([], { slideshow_deck: 'active' });
    expect((await getModeCatalog(user)).map((entry) => entry.key)).toContain('slideshow_deck');
  });
  it('carries the mode fields a composer needs', async () => {
    const { getModeCatalog } = setup();
    const posts = (await getModeCatalog(user)).find((entry) => entry.key === 'posts')!;
    expect(posts).toMatchObject({
      key: 'posts',
      labels: { product: 'Photoshoot', short: 'Photoshoot' },
      outputKind: 'image',
      surfaces: { allowed: ['studio', 'workflow'], default: 'studio' },
      subject: 'required',
      outputs: { min: 3, max: 12, default: 6 },
      teaserEligible: true,
      locked: null,
    });
  });
  it("publishes each mode's input schema, references and admin-only fields", async () => {
    const { getModeCatalog } = setup();
    const posts = (await getModeCatalog(user)).find((entry) => entry.key === 'posts')!;
    expect(posts.input.adminOnlyFields).toEqual([]);
    expect(posts.input.references).toEqual([
      { field: 'baseImageAssetId', kind: 'asset', mediaType: 'image', purposes: ['face', 'reference', 'output'] },
      { field: 'productAssetId', kind: 'asset', mediaType: 'image', purposes: ['product'] },
      { field: 'partnerPersonaId', kind: 'persona' },
    ]);
    expect(posts.input.schema).toMatchObject({
      type: 'object',
      properties: {
        baseImageAssetId: { type: 'string', format: 'uuid' },
      },
    });
    expect(posts.input.schema.properties?.prompt).toMatchObject({ type: 'string' });
  });
  it("omits admin-only fields from a member's input schema, keeping them for an admin", async () => {
    const { getModeCatalog } = setup();
    const memberInspiration = (await getModeCatalog(user)).find((entry) => entry.key === 'inspiration')!;
    const adminInspiration = (await getModeCatalog(admin)).find((entry) => entry.key === 'inspiration')!;
    expect(memberInspiration.input.adminOnlyFields).toEqual(['lane']);
    expect(memberInspiration.input.schema.properties).not.toHaveProperty('lane');
    expect(adminInspiration.input.schema.properties).toHaveProperty('lane');
  });
  it('offers ugc_reaction its stepped output counts', async () => {
    const { getModeCatalog } = setup();
    const ugc = (await getModeCatalog(user)).find((entry) => entry.key === 'ugc_reaction')!;
    expect(ugc.outputs).toEqual({ min: 3, max: 12, default: 6, offered: [3, 6, 9, 12] });
    expect(ugc.teaserEligible).toBe(false);
  });
  it('prices nano-banana-2 at 1K as 75 credits per output, with a 40-credit planning fee', async () => {
    const { getModeCatalog } = setup();
    const posts = (await getModeCatalog(user)).find((entry) => entry.key === 'posts')!;
    const model = posts.models.find((candidate) => candidate.key === 'nano-banana-2')!;
    expect(model.isDefault).toBe(true);
    expect(model.planningFeeCredits).toBe(40);
    expect(model.prices).toContainEqual({ renderSpec: { kind: 'image', resolution: '1K' }, perOutputCredits: 75 });
    expect(model.prices).toHaveLength(3);
  });
  it('has no planning fee for a mode that does not carry one', async () => {
    const { getModeCatalog } = setup();
    const editMode = (await getModeCatalog(user)).find((entry) => entry.key === 'edit')!;
    expect(editMode.models.every((model) => model.planningFeeCredits === null)).toBe(true);
  });
  it('prices every quality and duration a video model offers', async () => {
    const { getModeCatalog } = setup();
    const video = (await getModeCatalog(user)).find((entry) => entry.key === 'video')!;
    const kling = video.models.find((candidate) => candidate.key === 'kling-3-0-video')!;
    expect(kling.prices).toHaveLength(9);
    expect(kling.prices).toContainEqual(
      expect.objectContaining({ renderSpec: { kind: 'video', quality: 'std', durationSeconds: 6 } }),
    );
  });
  it('shows a locked, entitlement-missing mode, unlocked once the entitlement is granted', async () => {
    const locked = await setup().getModeCatalog(user);
    expect(locked.find((entry) => entry.key === 'ultrareal_selfies')!.locked).toEqual({
      reason: 'entitlement_missing',
      entitlement: 'ultrareal_modes',
    });
    const unlocked = await setup(['ultrareal_modes']).getModeCatalog(user);
    expect(unlocked.find((entry) => entry.key === 'ultrareal_selfies')!.locked).toBeNull();
  });
  it('shows a free admin mode at 0 credits per output', async () => {
    const { getModeCatalog } = setup();
    const deck = (await getModeCatalog(admin)).find((entry) => entry.key === 'slideshow_deck')!;
    for (const model of deck.models) {
      expect(model.prices.every((price) => price.perOutputCredits === 0)).toBe(true);
    }
  });
});
