'use server';
import { revalidatePath } from 'next/cache';
import type { SaveProviderRoutingRequest, SetModeAvailabilityRequest } from '@/contracts/admin';
import { getApp } from '../app';
import { getServerActor } from '../server-actor';
import type { ActionResult } from './action-result';
import * as core from './admin-modes';
const SIGNED_OUT: ActionResult<never> = {
  ok: false,
  error: { code: 'identity.session_invalid', message: 'Your session has expired. Sign in again.' },
};
export async function setModeAvailability(input: SetModeAvailabilityRequest) {
  const actor = await getServerActor();
  if (!actor) return SIGNED_OUT;
  const result = await core.setModeAvailability({ generation: getApp().generation }, actor, input);
  if (result.ok) revalidatePath('/', 'layout');
  return result;
}
export async function saveProviderRouting(input: SaveProviderRoutingRequest) {
  const actor = await getServerActor();
  if (!actor) return SIGNED_OUT;
  return core.saveProviderRouting({ generation: getApp().generation }, actor, input);
}
