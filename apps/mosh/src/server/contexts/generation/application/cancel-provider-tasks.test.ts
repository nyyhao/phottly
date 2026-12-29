import { describe, expect, it } from 'vitest';
import type { RunId } from '@/server/kernel/domain/brand';
import { AppError } from '@/server/kernel/domain/errors';
import { makeCancelProviderTasks } from './cancel-provider-tasks';
import { fakeProviderCalls, fakeProviderTaskCancel } from './testing/fakes';
const runId = '0190a000-0000-7000-8000-0000000000a1' as RunId;
describe('cancelProviderTasks', () => {
  it('asks the provider to cancel every call the run left cancelled with a live task', async () => {
    const providerCalls = fakeProviderCalls();
    await providerCalls.openRenderCall({ runId, slotIndex: 0, model: 'nano-banana-2' });
    await providerCalls.recordSubmitted(providerCalls.calls[0]!.callId, {
      provider: 'poyo',
      taskId: 'task-1',
      isFallback: false,
    });
    await providerCalls.closeOpenRenderCalls({} as never, runId, null, 'cancelled');
    const providerTaskCancel = fakeProviderTaskCancel('cancelled');
    const results = await makeCancelProviderTasks({ providerCalls, providerTaskCancel })({ runId });
    expect(results).toEqual([{ slotIndex: 0, provider: 'poyo', outcome: 'cancelled' }]);
    expect(providerTaskCancel.calls).toEqual([{ provider: 'poyo', taskId: 'task-1' }]);
  });
  it('does nothing when no call recorded a submitted task', async () => {
    const providerCalls = fakeProviderCalls();
    const providerTaskCancel = fakeProviderTaskCancel('cancelled');
    const results = await makeCancelProviderTasks({ providerCalls, providerTaskCancel })({ runId });
    expect(results).toEqual([]);
    expect(providerTaskCancel.calls).toEqual([]);
  });
  it('records unsupported instead of throwing, for a provider with no cancel endpoint', async () => {
    const providerCalls = fakeProviderCalls();
    await providerCalls.openRenderCall({ runId, slotIndex: 0, model: 'nano-banana-2' });
    await providerCalls.recordSubmitted(providerCalls.calls[0]!.callId, {
      provider: 'kie',
      taskId: 'task-2',
      isFallback: true,
    });
    await providerCalls.closeOpenRenderCalls({} as never, runId, null, 'cancelled');
    const providerTaskCancel = fakeProviderTaskCancel('unsupported');
    const results = await makeCancelProviderTasks({ providerCalls, providerTaskCancel })({ runId });
    expect(results).toEqual([{ slotIndex: 0, provider: 'kie', outcome: 'unsupported' }]);
  });
  it('records a failed cancel instead of throwing, and keeps going, for a non-retryable error', async () => {
    const providerCalls = fakeProviderCalls();
    await providerCalls.openRenderCall({ runId, slotIndex: 0, model: 'nano-banana-2' });
    await providerCalls.recordSubmitted(providerCalls.calls[0]!.callId, {
      provider: 'poyo',
      taskId: 'task-3',
      isFallback: false,
    });
    await providerCalls.openRenderCall({ runId, slotIndex: 1, model: 'nano-banana-2' });
    await providerCalls.recordSubmitted(providerCalls.calls[1]!.callId, {
      provider: 'poyo',
      taskId: 'task-4',
      isFallback: false,
    });
    await providerCalls.closeOpenRenderCalls({} as never, runId, null, 'cancelled');
    const providerTaskCancel = fakeProviderTaskCancel(
      new AppError('not_found', 'providers.task_not_found', 'Gone.'),
    );
    const results = await makeCancelProviderTasks({ providerCalls, providerTaskCancel })({ runId });
    expect(results).toEqual([
      { slotIndex: 0, provider: 'poyo', outcome: 'failed' },
      { slotIndex: 1, provider: 'poyo', outcome: 'failed' },
    ]);
  });
  it('throws a retryable error instead of recording it, so the queue tries the batch again', async () => {
    const providerCalls = fakeProviderCalls();
    await providerCalls.openRenderCall({ runId, slotIndex: 0, model: 'nano-banana-2' });
    await providerCalls.recordSubmitted(providerCalls.calls[0]!.callId, {
      provider: 'poyo',
      taskId: 'task-5',
      isFallback: false,
    });
    await providerCalls.closeOpenRenderCalls({} as never, runId, null, 'cancelled');
    const providerTaskCancel = fakeProviderTaskCancel(
      new AppError('unavailable', 'providers.http.network_error', 'Down.'),
    );
    await expect(makeCancelProviderTasks({ providerCalls, providerTaskCancel })({ runId })).rejects.toMatchObject({
      code: 'providers.http.network_error',
    });
  });
});
