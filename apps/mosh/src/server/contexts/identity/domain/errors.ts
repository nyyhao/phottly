import { AppError } from '@/server/kernel/domain/errors';
export function signupDisabled(): AppError {
  return new AppError('forbidden', 'identity.signup_disabled', 'Email sign-up is currently closed.');
}
export function disposableEmail(): AppError {
  return new AppError('invalid', 'identity.disposable_email', 'Please use a permanent email address.');
}
export function humanVerificationFailed(): AppError {
  return new AppError(
    'forbidden',
    'identity.human_verification_failed',
    'We could not verify you are human. Try again.',
  );
}
