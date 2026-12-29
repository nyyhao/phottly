import { disposableEmail, humanVerificationFailed, signupDisabled } from '../domain/errors';
import { extractEmailDomain } from '../domain/email';
import { hashDisposableDomain } from './disposable-domain-hash';
import type {
  AuthProvider,
  AuthSession,
  DisposableDomainsRepository,
  HumanVerification,
  SignupPolicyRepository,
} from './ports';
export type SignUpWithPasswordCommand = {
  readonly email: string;
  readonly password: string;
  readonly humanVerificationToken: string | null;
  readonly remoteIp: string | null;
};
export type SignUpWithPasswordDeps = {
  readonly auth: AuthProvider;
  readonly humanVerification: HumanVerification;
  readonly signupPolicy: SignupPolicyRepository;
  readonly disposableDomains: DisposableDomainsRepository;
};
export const makeSignUpWithPassword =
  (deps: SignUpWithPasswordDeps) =>
  async (command: SignUpWithPasswordCommand): Promise<AuthSession> => {
    const policy = await deps.signupPolicy.get();
    if (!policy.emailSignupEnabled) throw signupDisabled();
    const domain = extractEmailDomain(command.email);
    if (domain && (await deps.disposableDomains.isBlocked(hashDisposableDomain(domain)))) {
      throw disposableEmail();
    }
    const verified = await deps.humanVerification.verify({
      token: command.humanVerificationToken,
      remoteIp: command.remoteIp,
    });
    if (!verified) throw humanVerificationFailed();
    return deps.auth.signUpWithPassword(command.email, command.password);
  };
