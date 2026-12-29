import type { Actor } from '@/server/kernel/application/ports';
import { identityErrors } from './errors';
import type { SignupPolicy, SignupPolicyRepository } from './ports';
export type SetSignupPolicyDeps = {
  readonly signupPolicy: SignupPolicyRepository;
};
export const makeSetSignupPolicy =
  (deps: SetSignupPolicyDeps) =>
  async (actor: Actor, emailSignupEnabled: boolean): Promise<SignupPolicy> => {
    if (actor.kind !== 'user' || !actor.isAdmin) throw identityErrors.adminOnly();
    return deps.signupPolicy.set(emailSignupEnabled);
  };
