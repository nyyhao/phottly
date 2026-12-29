import { describe, expect, it, vi } from 'vitest';
import type { AdminModeEntry } from '@/server/contexts/generation';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { AppError } from '@/server/kernel/domain/errors';
import { saveProviderRouting, setModeAvailability, type AdminModesDeps } from './admin-modes';
const admin: Actor = { kind: 'user', userId: '11111111-1111-4111-8111-111111111111' as UserId, isAdmin: true };
const selfies: AdminModeEntry = {
  key: 'selfies',
  labels: { product: 'Selfies', short: 'Selfies' },
  outputKind: 'image',
  defaultAvailability: 'active',
  override: 'disabled',
  availability: 'disabled',
  models: ['nano-banana-2'],
  planning: 'llm',
};
function deps(overrides: Partial<AdminModesDeps['generation']> = {}): AdminModesDeps {
  return {
    generation: {
      listAdminModes: vi.fn(),
      setModeAvailability: vi.fn(async () => selfies),
      listAdminProviders: vi.fn(),
      saveProviderRouting: vi.fn(),
      ...overrides,
    },
  };
}
describe('setModeAvailability', () => {
  it('passes a valid request to the use case and returns the updated mode', async () => {
    const d = deps();
    const result = await setModeAvailability(d, admin, { mode: 'selfies', availability: 'disabled' });
    expect(result).toEqual({ ok: true, data: selfies });
    expect(d.generation.setModeAvailability).toHaveBeenCalledWith(admin, 'selfies', 'disabled');
  });
  it('returns field errors for a request the contract refuses, without calling the use case', async () => {
    const d = deps();
    const result = await setModeAvailability(d, admin, { mode: 'selfies', availability: 'sometimes' });
    expect(result).toMatchObject({
      ok: false,
      error: { code: 'kernel.invalid_input', fieldErrors: { availability: expect.any(String) } },
    });
    expect(d.generation.setModeAvailability).not.toHaveBeenCalled();
  });
  it("returns the use case's own error code", async () => {
    const d = deps({
      setModeAvailability: vi.fn(async () => {
        throw new AppError('forbidden', 'generation.admin_only', 'This is only available to admins.');
      }),
    });
    const result = await setModeAvailability(d, admin, { mode: 'selfies', availability: null });
    expect(result).toEqual({
      ok: false,
      error: { code: 'generation.admin_only', message: 'This is only available to admins.' },
    });
  });
});
describe('saveProviderRouting', () => {
  it('refuses an empty provider list', async () => {
    const result = await saveProviderRouting(deps(), admin, { providers: [] });
    expect(result).toMatchObject({ ok: false, error: { code: 'kernel.invalid_input' } });
  });
});
