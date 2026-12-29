import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { createSignupPolicyRepository } from './signup-policy-repository';
const { db, close } = connectTestDatabase();
const repository = createSignupPolicyRepository(db);
let original: boolean;
beforeAll(async () => {
  original = (await repository.get()).emailSignupEnabled;
});
afterAll(async () => {
  await repository.set(original);
  await close();
});
describe('createSignupPolicyRepository', () => {
  it('reads the singleton row', async () => {
    const policy = await repository.get();
    expect(typeof policy.emailSignupEnabled).toBe('boolean');
  });
  it('set updates the row and returns the new value', async () => {
    await repository.set(true);
    expect((await repository.get()).emailSignupEnabled).toBe(true);
    await repository.set(false);
    expect((await repository.get()).emailSignupEnabled).toBe(false);
  });
});
