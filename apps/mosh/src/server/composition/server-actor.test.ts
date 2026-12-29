import { describe, expect, it, vi } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { resolveServerActor, type ServerActor } from './server-actor';
const actor: ServerActor = { kind: 'user', userId: 'user-1' as UserId, isAdmin: false };
describe('resolveServerActor', () => {
  it('returns null without calling resolveActor when there is no access token cookie', async () => {
    const resolveActor = vi.fn(async () => actor);
    const result = await resolveServerActor({ resolveActor, getAccessToken: async () => null });
    expect(result).toBeNull();
    expect(resolveActor).not.toHaveBeenCalled();
  });
  it('resolves the actor from the cookie access token', async () => {
    const resolveActor = vi.fn(async () => actor);
    const result = await resolveServerActor({ resolveActor, getAccessToken: async () => 'a-token' });
    expect(result).toBe(actor);
    expect(resolveActor).toHaveBeenCalledWith({ accessToken: 'a-token' });
  });
  it('returns null when resolveActor itself finds no session', async () => {
    const resolveActor = vi.fn(async () => null);
    const result = await resolveServerActor({ resolveActor, getAccessToken: async () => 'expired-token' });
    expect(result).toBeNull();
  });
});
