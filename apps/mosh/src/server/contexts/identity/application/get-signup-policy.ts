import type { Actor } from '@/server/kernel/application/ports';
import { identityErrors } from './errors';
import type { SignupPolicy, SignupPolicyRepository } from './ports';
export type GetSignupPolicyDeps = {
  readonly signupPolicy: SignupPolicyRepository;
};
export const makeGetSignupPolicy =
  (deps: GetSignupPolicyDeps) =>
  async (actor: Actor): Promise<SignupPolicy> => {
    if (actor.kind !== 'user' || !actor.isAdmin) throw identityErrors.adminOnly();
    return deps.signupPolicy.get();
  };
