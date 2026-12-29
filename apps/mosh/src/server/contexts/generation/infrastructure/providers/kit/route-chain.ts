import type { Clock } from '@/server/kernel/application/ports';
import { AppError } from '@/server/kernel/domain/errors';
import type { ProviderTask } from '../../../application/ports';
import type { ProviderRenderResult, RenderControl } from '../contracts';
import { ProviderSubmitRefused, ProviderSubmitFailed, pollUntilDone, type ProviderTaskClient } from './poll';
import type { Sleep } from './rate-limiter';
export type RouteLeg = {
  readonly client: ProviderTaskClient;
  readonly model: string;
  readonly input: Record<string, unknown>;
  readonly pollTimeoutMs: number;
  readonly isFallback: boolean;
};
export type RouteTiming = {
  readonly clock?: Clock;
  readonly sleep?: Sleep;
};
export async function renderThroughChain(
  legs: readonly RouteLeg[],
  control: RenderControl,
  timing: RouteTiming = {},
): Promise<ProviderRenderResult> {
  if (control.resume) {
    return resumeRender(legs, control, control.resume, timing);
  }
  if (legs.length === 0) throw noProviderConfiguredError();
  return runFrom(legs, 0, control, timing);
}
async function runFrom(
  legs: readonly RouteLeg[],
  start: number,
  control: RenderControl,
  timing: RouteTiming,
): Promise<ProviderRenderResult> {
  let result: ProviderRenderResult | null = null;
  for (const leg of legs.slice(start)) {
    result = await runLeg(leg, control, timing);
    if (result.kind !== 'failed') return result;
  }
  if (!result) throw noProviderConfiguredError();
  return result;
}
async function resumeRender(
  legs: readonly RouteLeg[],
  control: RenderControl,
  resume: ProviderTask,
  timing: RouteTiming,
): Promise<ProviderRenderResult> {
  const index = legs.findIndex((leg) => leg.client.provider === resume.provider);
  const leg = legs[index];
  if (!leg) throw noProviderConfiguredError();
  const result = await finishPolling(leg, resume, control, timing);
  if (result.kind !== 'failed' || index === legs.length - 1) return result;
  return runFrom(legs, index + 1, control, timing);
}
async function runLeg(leg: RouteLeg, control: RenderControl, timing: RouteTiming): Promise<ProviderRenderResult> {
  let taskId: string;
  try {
    taskId = await leg.client.submit(leg.model, leg.input);
  } catch (error) {
    if (error instanceof ProviderSubmitRefused) return { kind: 'refused', task: null };
    if (error instanceof ProviderSubmitFailed) {
      return { kind: 'failed', detail: error.detail, task: null };
    }
    throw error;
  }
  const task: ProviderTask = { provider: leg.client.provider, taskId, isFallback: leg.isFallback };
  await control.onSubmitted(task);
  return finishPolling(leg, task, control, timing);
}
async function finishPolling(
  leg: RouteLeg,
  task: ProviderTask,
  control: RenderControl,
  timing: RouteTiming,
): Promise<ProviderRenderResult> {
  const status = await pollUntilDone(leg.client, task.taskId, {
    timeoutMs: leg.pollTimeoutMs,
    clock: timing.clock,
    sleep: timing.sleep,
    signal: control.signal,
  });
  if (status.kind === 'succeeded') {
    const url = status.urls[0];
    if (url === undefined) {
      return { kind: 'failed', detail: 'The provider reported success without any output.', task };
    }
    return { kind: 'output', url, task };
  }
  if (status.refusedByProvider) {
    return { kind: 'refused', task };
  }
  return { kind: 'failed', detail: status.detail, task };
}
function noProviderConfiguredError(): AppError {
  return new AppError(
    'internal',
    'providers.no_provider_configured',
    'No provider is configured to render this model.',
  );
}
