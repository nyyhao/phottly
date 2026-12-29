import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { makeListAdminModes, makeSetModeAvailability } from './manage-modes';
import { inMemoryModeSettings } from './testing/fakes';
const admin: Actor = { kind: 'user', userId: '11111111-1111-4111-8111-111111111111' as UserId, isAdmin: true };
const member: Actor = { ...admin, isAdmin: false };
function setup(initial: Parameters<typeof inMemoryModeSettings>[0] = {}) {
  const modeSettings = inMemoryModeSettings(initial);
  return {
    modeSettings,
    list: makeListAdminModes({ modeSettings }),
    set: makeSetModeAvailability({ modeSettings }),
  };
}
describe('listAdminModes', () => {
  it('refuses a member', async () => {
    await expect(setup().list(member)).rejects.toMatchObject({ code: 'generation.admin_only' });
  });
  it('lists every startable mode with its default, override and effective availability', async () => {
    const modes = await setup({ selfies: 'disabled' }).list(admin);
    expect(modes.find((mode) => mode.key === 'selfies')).toMatchObject({
      defaultAvailability: 'active',
      override: 'disabled',
      availability: 'disabled',
    });
    expect(modes.find((mode) => mode.key === 'slideshow_deck')).toMatchObject({
      defaultAvailability: 'admin_only',
      override: null,
      availability: 'admin_only',
    });
    expect(modes.map((mode) => mode.key)).not.toContain('legacy_hook');
  });
});
describe('setModeAvailability', () => {
  it('saves an override', async () => {
    const { set, modeSettings } = setup();
    const entry = await set(admin, 'selfies', 'admin_only');
    expect(entry).toMatchObject({ override: 'admin_only', availability: 'admin_only' });
    expect(await modeSettings.overrides()).toEqual(new Map([['selfies', 'admin_only']]));
  });
  it("clears the override when the admin picks the definition's own default", async () => {
    const { set, modeSettings } = setup({ selfies: 'disabled' });
    const entry = await set(admin, 'selfies', 'active');
    expect(entry).toMatchObject({ override: null, availability: 'active' });
    expect(await modeSettings.overrides()).toEqual(new Map());
  });
  it('refuses an unknown or retired mode', async () => {
    const { set } = setup();
    await expect(set(admin, 'photoshoot', 'active')).rejects.toMatchObject({ code: 'generation.unknown_mode' });
    await expect(set(admin, 'legacy_hook', 'active')).rejects.toMatchObject({ code: 'generation.mode_retired' });
  });
  it('refuses a member', async () => {
    await expect(setup().set(member, 'selfies', 'disabled')).rejects.toMatchObject({
      code: 'generation.admin_only',
    });
  });
});
