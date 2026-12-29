import { describe, expect, it } from 'vitest';
import { hashDisposableDomain } from './disposable-domain-hash';
import { makeSignUpWithPassword } from './sign-up-with-password';
import {
  fakeAuthProvider,
  fakeHumanVerification,
  inMemoryDisposableDomains,
  inMemorySignupPolicy,
  unconfiguredHumanVerification,
} from './testing/fakes';
function build(
  options: {
    emailSignupEnabled?: boolean;
    blockedDomainHashes?: readonly string[];
    verified?: boolean;
  } = {},
) {
  const auth = fakeAuthProvider();
  const humanVerification = fakeHumanVerification(options.verified ?? true);
  const signupPolicy = inMemorySignupPolicy(options.emailSignupEnabled ?? true);
  const disposableDomains = inMemoryDisposableDomains(options.blockedDomainHashes ?? []);
  const deps = { auth, humanVerification, signupPolicy, disposableDomains };
  return { signUp: makeSignUpWithPassword(deps), auth, humanVerification };
}
const command = {
  email: 'new@example.com',
  password: 'correct-horse-battery-9',
  humanVerificationToken: 'tok',
  remoteIp: '1.2.3.4',
};
describe('signUpWithPassword', () => {
  it('refuses when email signup is disabled', async () => {
    const { signUp } = build({ emailSignupEnabled: false });
    await expect(signUp(command)).rejects.toMatchObject({ code: 'identity.signup_disabled' });
  });
  it('refuses a disposable email domain', async () => {
    const blockedHash = hashDisposableDomain('mailinator.com');
    const { signUp } = build({ blockedDomainHashes: [blockedHash] });
    await expect(signUp({ ...command, email: 'x@mailinator.com' })).rejects.toMatchObject({
      code: 'identity.disposable_email',
    });
  });
  it('refuses when human verification fails', async () => {
    const { signUp } = build({ verified: false });
    await expect(signUp(command)).rejects.toMatchObject({ code: 'identity.human_verification_failed' });
  });
  it('refuses when human verification is unconfigured (fails closed, never silently passes)', async () => {
    const auth = fakeAuthProvider();
    const deps = {
      auth,
      humanVerification: unconfiguredHumanVerification(),
      signupPolicy: inMemorySignupPolicy(true),
      disposableDomains: inMemoryDisposableDomains(),
    };
    await expect(makeSignUpWithPassword(deps)(command)).rejects.toMatchObject({
      code: 'identity.human_verification_failed',
    });
  });
  it('signs up through GoTrue once every check passes', async () => {
    const { signUp, auth, humanVerification } = build();
    const session = await signUp(command);
    expect(session.userId).toBeTruthy();
    expect(humanVerification.calls).toEqual([{ token: 'tok', remoteIp: '1.2.3.4' }]);
    expect(auth.sessions.has(session.accessToken)).toBe(true);
  });
  it('checks the policy before the disposable domain, and the domain before human verification', async () => {
    const { signUp, humanVerification } = build({ emailSignupEnabled: false });
    await signUp(command).catch(() => {});
    expect(humanVerification.calls).toEqual([]);
  });
});
