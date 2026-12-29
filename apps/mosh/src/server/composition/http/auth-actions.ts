'use server';
import { trustedClientIp } from '@/server/kernel/interface/http/client-ip';

import { cookies, headers } from 'next/headers';
import type {
  BeginOAuthSignInRequest,
  CompletePasswordResetRequest,
  RequestPasswordResetRequest,
  SignInWithPasswordRequest,
  SignUpWithPasswordRequest,
} from '@/contracts/identity';
import { kernelConfig } from '@/server/kernel/infrastructure/config';
import { getApp, getPlatform } from '../app';
import * as core from './auth-actions-core';
export type { AuthActionError, AuthActionResult } from './auth-actions-core';
function secureCookies(): boolean {
  return kernelConfig().APP_ENV !== 'local' || kernelConfig().APP_ORIGIN.startsWith('https://');
}
async function remoteIpFromHeaders(): Promise<string | null> {
  return trustedClientIp(await headers());
}
function deps(): core.AuthActionsDeps {
  return {
    identity: getApp().identity,
    rateLimiter: getPlatform().rateLimiter,
    cookies,
    now: () => getPlatform().clock.now(),
    secureCookies: secureCookies(),
    appOrigin: kernelConfig().APP_ORIGIN,
    remoteIp: remoteIpFromHeaders,
  };
}
export async function signInWithPassword(input: SignInWithPasswordRequest): Promise<core.AuthActionResult> {
  return core.signInWithPassword(deps(), input);
}
export async function signUpWithPassword(input: SignUpWithPasswordRequest): Promise<core.AuthActionResult> {
  return core.signUpWithPassword(deps(), input);
}
export async function signOut(): Promise<core.AuthActionResult> {
  return core.signOut(deps());
}
export async function requestPasswordReset(input: RequestPasswordResetRequest): Promise<core.AuthActionResult> {
  return core.requestPasswordReset(deps(), input);
}
export async function completePasswordReset(input: CompletePasswordResetRequest): Promise<core.AuthActionResult> {
  return core.completePasswordReset(deps(), input);
}
export async function beginOAuthSignIn(input: BeginOAuthSignInRequest): Promise<
  core.AuthActionResult<{
    readonly url: string;
  }>
> {
  return core.beginOAuthSignIn(deps(), input);
}
