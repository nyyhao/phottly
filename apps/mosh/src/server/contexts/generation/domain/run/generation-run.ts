import type {
  AssetId,
  LedgerEntryId,
  PersonaId,
  RunId,
  UserId,
  WorkflowRunId,
} from '@/server/kernel/domain/brand';
import { corruptRun, illegalRunTransition, invalidRun } from '../errors';
import type { ModelKey } from '../models/model-keys';
import type { ModeKey } from '../modes/mode-keys';
import type {
  Allowance,
  FailureCode,
  PlanningShortfall,
  RunOrigin,
  RunStage,
  RunStatus,
  Surface,
} from '../vocabulary';
import {
  beginSlotRender,
  blockSlot,
  cancelSlot,
  deliverSlot,
  failSlot,
  isTerminalSlot,
  pendingSlot,
  planSlot,
  skipSlot,
  type RunSlot,
  type SlotPlan,
} from './run-slot';
export type ModeInput = Readonly<Record<string, unknown>>;
export type RunPricing = {
  readonly chargedCredits: number;
  readonly planningFeeCredits: number;
  readonly perOutputCredits: number;
  readonly chargeEntryId: LedgerEntryId | null;
  readonly refundEntryId: LedgerEntryId | null;
  readonly refundedCredits: number;
  readonly allowance: Allowance | null;
  readonly teaser: boolean;
};
export type RunLineage = {
  readonly parentRunId: RunId | null;
  readonly parentSlotIndex: number | null;
  readonly workflowRunId: WorkflowRunId | null;
  readonly workflowNodeId: string | null;
};
export type RunFailure = {
  readonly code: FailureCode;
  readonly message: string;
};
export type GenerationRunState = {
  readonly id: RunId;
  readonly ownerId: UserId;
  readonly mode: ModeKey;
  readonly modeVersion: number;
  readonly surface: Surface;
  readonly subjectPersonaId: PersonaId | null;
  readonly origin: RunOrigin;
  readonly clientRequestId: string | null;
  readonly input: ModeInput;
  readonly renderModel: ModelKey | null;
  readonly status: RunStatus;
  readonly stage: RunStage | null;
  readonly slots: readonly RunSlot[];
  readonly pricing: RunPricing;
  readonly lineage: RunLineage;
  readonly failure: RunFailure | null;
  readonly createdAt: Date;
  readonly startedAt: Date | null;
  readonly finishedAt: Date | null;
  readonly cancelledAt: Date | null;
  readonly deletedAt: Date | null;
};
export type NewGenerationRun = Omit<
  GenerationRunState,
  | 'status'
  | 'stage'
  | 'slots'
  | 'pricing'
  | 'failure'
  | 'createdAt'
  | 'startedAt'
  | 'finishedAt'
  | 'cancelledAt'
  | 'deletedAt'
> & {
  readonly requestedOutputs: number;
  readonly pricing: Omit<RunPricing, 'refundEntryId' | 'refundedCredits'>;
  readonly plans?: readonly PlannedSlot[];
};
export type PlannedSlot = {
  readonly title: string | null;
  readonly plan: SlotPlan | null;
};
export const FAILURE_MESSAGES: Readonly<Record<FailureCode, string>> = {
  provider_error: 'The image service could not finish this run.',
  planning_failed: 'We could not plan this run.',
  moderation_blocked: 'This run was blocked by content moderation.',
  timeout: 'This run took too long and was stopped.',
  internal: 'Something went wrong while generating.',
  cancelled_by_admin: 'This run was cancelled by support.',
};
const TERMINAL_RUN_STATUSES: ReadonlySet<RunStatus> = new Set(['completed', 'failed', 'cancelled']);
export class GenerationRun {
  private state: GenerationRunState;
  private constructor(state: GenerationRunState) {
    this.state = state;
  }
  static create(run: NewGenerationRun, now: Date): GenerationRun {
    const { requestedOutputs, pricing, plans } = run;
    if (!Number.isInteger(requestedOutputs) || requestedOutputs < 1) {
      throw invalidRun('A run needs at least one output.', { requestedOutputs });
    }
    if (plans !== undefined && plans.length !== requestedOutputs) {
      throw invalidRun('A reused plan is needed for every requested output.', {
        requestedOutputs,
        plans: plans.length,
      });
    }
    for (const [field, value] of Object.entries({
      chargedCredits: pricing.chargedCredits,
      planningFeeCredits: pricing.planningFeeCredits,
      perOutputCredits: pricing.perOutputCredits,
    })) {
      if (!Number.isInteger(value) || value < 0)
        throw invalidRun(`${field} must be a non-negative integer.`, { [field]: value });
    }
    const listPrice = pricing.planningFeeCredits + pricing.perOutputCredits * requestedOutputs;
    if (pricing.chargedCredits !== 0 && pricing.chargedCredits !== listPrice) {
      throw invalidRun('The charge must be free or the full price.', {
        chargedCredits: pricing.chargedCredits,
        listPrice,
      });
    }
    if ((pricing.teaser || pricing.allowance !== null) && pricing.chargedCredits !== 0) {
      throw invalidRun('Teaser and allowance runs are free.', { chargedCredits: pricing.chargedCredits });
    }
    if ((pricing.chargedCredits === 0) !== (pricing.chargeEntryId === null)) {
      throw invalidRun('A charged run references its ledger entry, and only a charged run does.');
    }
    assertLineage(run.lineage);
    const { requestedOutputs: _outputs, plans: _plans, ...rest } = run;
    return new GenerationRun({
      ...rest,
      status: 'queued',
      stage: null,
      slots: Array.from({ length: requestedOutputs }, (_, index) => {
        const planned = plans?.[index];
        return planned ? planSlot(pendingSlot(index), planned.title, planned.plan) : pendingSlot(index);
      }),
      pricing: { ...pricing, refundEntryId: null, refundedCredits: 0 },
      failure: null,
      createdAt: now,
      startedAt: null,
      finishedAt: null,
      cancelledAt: null,
      deletedAt: null,
    });
  }
  static rehydrate(state: GenerationRunState): GenerationRun {
    const context = { runId: state.id };
    if (state.slots.length === 0) throw corruptRun('a run has no slots', context);
    state.slots.forEach((slot, position) => {
      if (slot.index !== position)
        throw corruptRun('slot indexes are not contiguous', { ...context, position, index: slot.index });
      if (slot.status === 'delivered' && slot.assetId === null)
        throw corruptRun('a delivered slot has no asset', { ...context, index: slot.index });
    });
    if (TERMINAL_RUN_STATUSES.has(state.status) && !state.slots.every(isTerminalSlot)) {
      throw corruptRun('a finished run has unfinished slots', { ...context, status: state.status });
    }
    if (state.status === 'completed' && !state.slots.some((slot) => slot.status === 'delivered')) {
      throw corruptRun('a completed run delivered nothing', context);
    }
    if (state.status === 'queued' && !state.slots.every((slot) => slot.status === 'pending')) {
      throw corruptRun('a queued run has started slots', context);
    }
    if ((state.pricing.refundEntryId === null) !== (state.pricing.refundedCredits === 0)) {
      throw corruptRun('a refund amount and its ledger entry disagree', context);
    }
    if (state.deletedAt !== null && !TERMINAL_RUN_STATUSES.has(state.status)) {
      throw corruptRun('a deleted run is not finished', { ...context, status: state.status });
    }
    return new GenerationRun({ ...state, slots: [...state.slots] });
  }
  get id(): RunId {
    return this.state.id;
  }
  get ownerId(): UserId {
    return this.state.ownerId;
  }
  get status(): RunStatus {
    return this.state.status;
  }
  get stage(): RunStage | null {
    return this.state.stage;
  }
  get slots(): readonly RunSlot[] {
    return this.state.slots;
  }
  get pricing(): RunPricing {
    return this.state.pricing;
  }
  get isFinished(): boolean {
    return TERMINAL_RUN_STATUSES.has(this.state.status);
  }
  get deletedAt(): Date | null {
    return this.state.deletedAt;
  }
  get deliveredCount(): number {
    return this.state.slots.filter((slot) => slot.status === 'delivered').length;
  }
  toState(): GenerationRunState {
    return this.state;
  }
  slot(index: number): RunSlot {
    const slot = this.state.slots[index];
    if (!slot) throw invalidRun(`Run has no slot ${index}.`, { runId: this.state.id, index });
    return slot;
  }
  start(now: Date): void {
    this.requireStatus('start', ['queued']);
    this.state = { ...this.state, status: 'running', stage: 'planning', startedAt: now };
  }
  applyPlans(plans: readonly PlannedSlot[], shortfall: PlanningShortfall, now: Date): readonly number[] {
    this.requireStatus('record plans', ['running']);
    if (this.state.stage !== 'planning')
      throw illegalRunTransition('record plans', `${this.state.status} (${this.state.stage})`);
    if (plans.length > this.state.slots.length) {
      throw corruptRun('the planner returned more plans than slots', {
        runId: this.state.id,
        plans: plans.length,
      });
    }
    if (plans.length === 0 || (plans.length < this.state.slots.length && shortfall === 'fail_run')) {
      this.fail('planning_failed', now);
      return [];
    }
    const slots = this.state.slots.map((slot) => {
      const planned = plans[slot.index];
      return planned ? planSlot(slot, planned.title, planned.plan) : skipSlot(slot, now);
    });
    this.state = { ...this.state, stage: 'rendering', slots };
    return plans.map((_, index) => index);
  }
  beginSlotRender(index: number, now: Date): void {
    this.requireRendering('start rendering a slot');
    this.replaceSlot(beginSlotRender(this.slot(index), now));
  }
  deliverSlot(index: number, assetId: AssetId, now: Date): void {
    this.requireRendering('deliver a slot');
    this.replaceSlot(deliverSlot(this.slot(index), assetId, now));
  }
  failSlot(index: number, failureCode: FailureCode, now: Date): void {
    this.requireRendering('fail a slot');
    this.replaceSlot(failSlot(this.slot(index), failureCode, now));
  }
  blockSlot(index: number, now: Date): void {
    this.requireRendering('block a slot');
    this.replaceSlot(blockSlot(this.slot(index), now));
  }
  finalize(now: Date): void {
    this.requireStatus('finalize', ['running']);
    if (!this.state.slots.every(isTerminalSlot))
      throw illegalRunTransition('finalize with unfinished slots', this.state.status);
    if (this.deliveredCount > 0) {
      this.state = { ...this.state, status: 'completed', stage: null, finishedAt: now };
      return;
    }
    const code = dominantFailureCode(this.state.slots);
    this.state = {
      ...this.state,
      status: 'failed',
      stage: null,
      finishedAt: now,
      failure: { code, message: FAILURE_MESSAGES[code] },
    };
  }
  fail(code: FailureCode, now: Date): void {
    this.requireStatus('fail', ['queued', 'running']);
    const slots = this.state.slots.map((slot) => (isTerminalSlot(slot) ? slot : failSlot(slot, code, now)));
    this.state = {
      ...this.state,
      status: 'failed',
      stage: null,
      slots,
      finishedAt: now,
      failure: { code, message: FAILURE_MESSAGES[code] },
    };
  }
  cancel(by: 'owner' | 'admin', now: Date): void {
    this.requireStatus('be cancelled', ['queued', 'running']);
    const slots = this.state.slots.map((slot) => (isTerminalSlot(slot) ? slot : cancelSlot(slot, now)));
    this.state = {
      ...this.state,
      status: 'cancelled',
      stage: null,
      slots,
      cancelledAt: now,
      finishedAt: now,
      failure:
        by === 'admin' ? { code: 'cancelled_by_admin', message: FAILURE_MESSAGES.cancelled_by_admin } : null,
    };
  }
  delete(now: Date): void {
    if (this.state.deletedAt !== null) return;
    if (!this.isFinished) throw illegalRunTransition('be deleted', this.state.status);
    this.state = { ...this.state, deletedAt: now };
  }
  refundDue(): number {
    if (!this.isFinished) throw illegalRunTransition('compute a refund', this.state.status);
    const { chargedCredits, perOutputCredits } = this.state.pricing;
    if (chargedCredits === 0) return 0;
    const delivered = this.deliveredCount;
    if (delivered === 0) return chargedCredits;
    return Math.min(chargedCredits, perOutputCredits * (this.state.slots.length - delivered));
  }
  recordRefund(entryId: LedgerEntryId): void {
    if (!this.isFinished) throw illegalRunTransition('record a refund', this.state.status);
    const current = this.state.pricing.refundEntryId;
    if (current === entryId) return;
    if (current !== null) throw illegalRunTransition('record a second refund', this.state.status);
    const refundedCredits = this.refundDue();
    if (refundedCredits === 0) throw illegalRunTransition('record a refund of nothing', this.state.status);
    this.state = { ...this.state, pricing: { ...this.state.pricing, refundEntryId: entryId, refundedCredits } };
  }
  private replaceSlot(slot: RunSlot): void {
    const slots = this.state.slots.map((current) => (current.index === slot.index ? slot : current));
    const stage: RunStage = slots.every(isTerminalSlot) ? 'finalizing' : 'rendering';
    this.state = { ...this.state, slots, stage };
  }
  private requireStatus(action: string, allowed: readonly RunStatus[]): void {
    if (!allowed.includes(this.state.status)) throw illegalRunTransition(action, this.state.status);
  }
  private requireRendering(action: string): void {
    this.requireStatus(action, ['running']);
    if (this.state.stage === 'planning') throw illegalRunTransition(action, `${this.state.status} (planning)`);
  }
}
function assertLineage(lineage: RunLineage): void {
  if ((lineage.parentRunId === null) !== (lineage.parentSlotIndex === null)) {
    throw invalidRun('A regeneration names both its parent run and slot.');
  }
  if ((lineage.workflowRunId === null) !== (lineage.workflowNodeId === null)) {
    throw invalidRun('A workflow run names both its workflow run and node.');
  }
}
function dominantFailureCode(slots: readonly RunSlot[]): FailureCode {
  const codes = new Set(slots.map((slot) => slot.failureCode ?? 'internal'));
  const [only] = codes;
  return codes.size === 1 && only ? only : 'provider_error';
}
