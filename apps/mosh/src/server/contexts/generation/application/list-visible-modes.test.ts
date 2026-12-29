import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { makeListVisibleModes } from './list-visible-modes';
import { inMemoryModeSettings } from './testing/fakes';
const member: Actor = { kind: 'user', userId: '11111111-1111-4111-8111-111111111111' as UserId, isAdmin: false };
describe('listVisibleModes', () => {
  it('drops switched-off modes and admin-only ones a member may not see', async () => {
    const list = makeListVisibleModes({ modeSettings: inMemoryModeSettings({ selfies: 'disabled' }) });
    const { modes: keys } = await list(member);
    expect(keys).not.toContain('selfies');
    expect(keys).not.toContain('slideshow_deck');
    expect(keys).toContain('posts');
  });
});
