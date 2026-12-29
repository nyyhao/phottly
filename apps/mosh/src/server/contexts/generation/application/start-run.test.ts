import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId, PersonaId, UserId, WorkflowRunId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, recordingJobQueue, sequentialIds } from '@/server/kernel/testing/fakes';
import type { PricingPolicy } from '../domain/models/pricing';
import { makeStartRun, type StartRunCommand } from './start-run';
import { GENERATION_TASKS } from './tasks';
import {
  fakeAccounts,
  fakeCredits,
  fakeEntitlements,
  fakeModeration,
  fakeReferences,
  inMemoryRuns,
  inMemoryModeSettings,
} from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const stranger = '22222222-2222-4222-8222-222222222222' as UserId;
const persona = '0190a000-0000-7000-8000-00000000000a' as PersonaId;
const partner = '0190a000-0000-7000-8000-00000000000b' as PersonaId;
const frame = '0190a000-0000-7000-8000-0000000000f1' as AssetId;
const product = '0190a000-0000-7000-8000-0000000000f2' as AssetId;
const video = '0190a000-0000-7000-8000-0000000000f3' as AssetId;
const foreignFrame = '0190a000-0000-7000-8000-0000000000f4' as AssetId;
const policy: PricingPolicy = { netUsdPerCredit: 0.000894529, targetGrossMargin: 0.4 };
const user: Actor = { kind: 'user', userId: owner, isAdmin: false };
const admin: Actor = { kind: 'user', userId: owner, isAdmin: true };
function setup(
  options: {
    availability?: import('./model-availability').ReadAvailability;
    balance?: number;
    entitlements?: Parameters<typeof fakeEntitlements>[0];
    accounts?: Parameters<typeof fakeAccounts>[0];
    moderation?: Parameters<typeof fakeModeration>[0];
    modeOverrides?: Parameters<typeof inMemoryModeSettings>[0];
  } = {},
) {
  const runs = inMemoryRuns();
  const credits = fakeCredits({ [owner]: options.balance ?? 10000 });
  const accounts = fakeAccounts(options.accounts);
  const moderation = fakeModeration(options.moderation);
  const queue = recordingJobQueue();
  const startRun = makeStartRun({
    availability: options.availability,
    uow: immediateUnitOfWork(),
    runs,
    credits,
    accounts,
    entitlements: fakeEntitlements(options.entitlements),
    moderation,
    references: fakeReferences({
      personas: [
        { id: persona, ownerId: owner },
        { id: partner, ownerId: owner },
      ],
      assets: [
        { id: frame, ownerId: owner, mediaType: 'image', purpose: 'output' },
        { id: product, ownerId: owner, mediaType: 'image', purpose: 'product' },
        { id: video, ownerId: owner, mediaType: 'video', purpose: 'output' },
        { id: foreignFrame, ownerId: stranger, mediaType: 'image', purpose: 'output' },
      ],
    }),
    queue,
    clock: fixedClock('2026-09-16T12:00:00Z'),
    ids: sequentialIds(),
    modeSettings: inMemoryModeSettings(options.modeOverrides),
    pricingPolicy: policy,
  });
  return { startRun, runs, credits, accounts, moderation, queue };
}
function ugc(overrides: Partial<StartRunCommand> = {}): StartRunCommand {
  return {
    actor: user,
    mode: 'ugc_reaction',
    subjectPersonaId: persona,
    outputs: 6,
    input: { emotions: ['shocked'], context: 'unboxing', baseImageAssetId: frame },
    clientRequestId: 'req-1',
    origin: 'web',
    ...overrides,
  };
}
describe('startRun', () => {
  it('does not debit or enqueue a run when the selected provider is unavailable', async () => {
    const { startRun, runs, credits, queue } = setup({
      availability: async () => ({ render: new Set(['nano-banana-3']), planning: false }),
    });
    await expect(startRun(ugc())).rejects.toMatchObject({ code: 'generation.mode_unavailable' });
    await expect(
      startRun(
        ugc({
          mode: 'create_image',
          model: 'nano-banana-2',
          subjectPersonaId: null,
          outputs: 1,
          input: { prompt: 'Blue mug' },
        }),
      ),
    ).rejects.toMatchObject({ code: 'generation.model_not_allowed' });
    expect(runs.all()).toHaveLength(0);
    expect(credits.movements).toHaveLength(0);
    expect(queue.jobs).toHaveLength(0);
  });
  it('charges, stores a queued run with one slot per output, and enqueues its execution', async () => {
    const { startRun, runs, credits, queue } = setup();
    const result = await startRun(ugc());
    expect(result).toEqual({
      runId: expect.any(String),
      status: 'queued',
      chargedCredits: 40 + 75 * 6,
      created: true,
    });
    const [run] = runs.all();
    expect(run!.toState()).toMatchObject({
      id: result.runId,
      ownerId: owner,
      mode: 'ugc_reaction',
      modeVersion: 1,
      surface: 'ugc',
      subjectPersonaId: persona,
      renderModel: 'nano-banana-2',
      input: { emotions: ['shocked'], context: 'unboxing', baseImageAssetId: frame },
      pricing: {
        chargedCredits: 490,
        planningFeeCredits: 40,
        perOutputCredits: 75,
        chargeEntryId: 'ledger-1',
        teaser: false,
      },
    });
    expect(run!.slots).toHaveLength(6);
    expect(credits.movements).toEqual([
      {
        kind: 'spend',
        userId: owner,
        runId: result.runId,
        credits: 490,
        idempotencyKey: `run:${result.runId}:charge`,
      },
    ]);
    expect(queue.jobs).toEqual([
      {
        task: GENERATION_TASKS.executeRun.name,
        payload: { runId: result.runId },
        options: { jobKey: `run:${result.runId}`, maxAttempts: 3 },
      },
    ]);
  });
  it('returns the existing run for a retried request without charging again', async () => {
    const { startRun, runs, credits, queue } = setup();
    const first = await startRun(ugc());
    const retry = await startRun(ugc());
    expect(retry).toEqual({ ...first, created: false });
    expect(runs.all()).toHaveLength(1);
    expect(credits.movements).toHaveLength(1);
    expect(queue.jobs).toHaveLength(1);
  });
  it('moderates the typed text and the referenced images before charging', async () => {
    const { startRun, moderation } = setup();
    const { runId } = await startRun(ugc());
    expect(moderation.checks).toEqual([
      { kind: 'prompt', runId, values: ['unboxing'] },
      { kind: 'images', runId, values: [frame] },
    ]);
  });
  it('leaves nothing behind when moderation refuses the prompt', async () => {
    const { startRun, runs, credits, queue } = setup({ moderation: { refuseText: 'unboxing' } });
    await expect(startRun(ugc())).rejects.toMatchObject({ code: 'moderation.prompt_refused' });
    expect(runs.all()).toHaveLength(0);
    expect(credits.movements).toHaveLength(0);
    expect(queue.jobs).toHaveLength(0);
  });
  it('refuses when the balance is short, before storing the run', async () => {
    const { startRun, runs, queue } = setup({ balance: 100 });
    await expect(startRun(ugc())).rejects.toMatchObject({
      kind: 'payment_required',
      code: 'credits.insufficient',
    });
    expect(runs.all()).toHaveLength(0);
    expect(queue.jobs).toHaveLength(0);
  });
  it('records the workflow that started a run on the workflow surface', async () => {
    const { startRun, runs } = setup();
    const workflow = {
      workflowRunId: '0190a000-0000-7000-8000-0000000000e1' as WorkflowRunId,
      workflowNodeId: 'node-1',
    };
    await startRun(
      ugc({
        mode: 'create_image',
        surface: 'workflow',
        subjectPersonaId: null,
        outputs: 1,
        input: { prompt: 'a cat' },
        workflow,
      }),
    );
    expect(runs.all()[0]!.toState().lineage).toMatchObject(workflow);
  });
  it('applies the mode defaults', async () => {
    const { startRun, runs } = setup();
    await startRun(ugc({ outputs: undefined, model: undefined, input: {} }));
    expect(runs.all()[0]!.toState()).toMatchObject({ renderModel: 'nano-banana-2', input: { emotions: [] } });
    expect(runs.all()[0]!.slots).toHaveLength(6);
  });
  it('runs the teaser for free and claims it', async () => {
    const { startRun, credits, accounts } = setup();
    const result = await startRun(ugc({ mode: 'posts', surface: 'studio', input: { teaser: true }, outputs: 3 }));
    expect(result.chargedCredits).toBe(0);
    expect(credits.movements).toHaveLength(0);
    expect(accounts.teaserClaims).toEqual([result.runId]);
  });
  it('refuses the teaser on modes that do not offer it', async () => {
    const { startRun } = setup();
    await expect(
      startRun(ugc({ mode: 'selfies', surface: 'studio', input: { teaser: true } })),
    ).rejects.toMatchObject({
      code: 'generation.invalid_input',
    });
  });
  it('records the price of free admin tools without charging', async () => {
    const { startRun, credits, runs } = setup();
    const result = await startRun(
      ugc({
        actor: admin,
        mode: 'slideshow_deck',
        surface: 'backoffice',
        outputs: 6,
        input: { niche: 'photo_dump' },
      }),
    );
    expect(result.chargedCredits).toBe(0);
    expect(credits.movements).toHaveLength(0);
    expect(runs.all()[0]!.pricing).toMatchObject({ chargedCredits: 0, perOutputCredits: 75, chargeEntryId: null });
  });
  describe("honors an admin's availability override", () => {
    it('refuses a mode an admin switched off, even for an admin, before charging', async () => {
      const { startRun, credits } = setup({ modeOverrides: { ugc_reaction: 'disabled' } });
      await expect(startRun(ugc({ actor: admin }))).rejects.toMatchObject({ code: 'generation.mode_disabled' });
      expect(credits.movements).toHaveLength(0);
    });
    it('refuses a member once an admin keeps the mode to admins', async () => {
      const { startRun } = setup({ modeOverrides: { ugc_reaction: 'admin_only' } });
      await expect(startRun(ugc())).rejects.toMatchObject({ code: 'generation.mode_admin_only' });
    });
  });
  describe('refuses', () => {
    const cases: Array<[string, Partial<StartRunCommand>, string]> = [
      ['an unknown mode', { mode: 'photoshoot' }, 'generation.unknown_mode'],
      ['a retired mode', { mode: 'legacy_hook' }, 'generation.mode_retired'],
      [
        'an admin-only mode for a member',
        { mode: 'slideshow_deck', input: { niche: 'photo_dump' } },
        'generation.mode_admin_only',
      ],
      ['invalid input', { input: { emotions: ['bored'] } }, 'generation.invalid_input'],
      ['a surface the mode is not listed on', { surface: 'studio' }, 'generation.surface_not_allowed'],
      ['a missing subject', { subjectPersonaId: null }, 'generation.subject_required'],
      ['outputs outside the range', { outputs: 13 }, 'generation.outputs_out_of_range'],
      ['a model the mode does not offer', { model: 'gpt-image-2' }, 'generation.model_not_allowed'],
      ['an unknown model', { model: 'flux-schnell' }, 'generation.model_not_allowed'],
      [
        'a persona the owner does not have',
        { subjectPersonaId: '0190a000-0000-7000-8000-0000000000ee' as PersonaId },
        'generation.reference_not_found',
      ],
      [
        'an asset of another owner',
        { input: { baseImageAssetId: foreignFrame } },
        'generation.reference_not_found',
      ],
      [
        'an asset of the wrong media type',
        { input: { baseImageAssetId: video } },
        'generation.reference_not_usable',
      ],
      [
        'an asset with a purpose the field does not take',
        { input: { baseImageAssetId: product } },
        'generation.reference_not_usable',
      ],
      ['a system actor', { actor: { kind: 'system', name: 'cron' } }, 'generation.actor_not_user'],
    ];
    it.each(cases)('%s', async (_name, overrides, code) => {
      const { startRun, runs, credits } = setup();
      await expect(startRun(ugc(overrides))).rejects.toMatchObject({ code });
      expect(runs.all()).toHaveLength(0);
      expect(credits.movements).toHaveLength(0);
    });
    it('the workflow surface without a workflow, and a workflow on another surface', async () => {
      const create = { mode: 'create_image', subjectPersonaId: null, outputs: 1, input: { prompt: 'a cat' } };
      await expect(setup().startRun(ugc({ ...create, surface: 'workflow' }))).rejects.toMatchObject({
        code: 'generation.workflow_lineage_mismatch',
      });
      const workflow = {
        workflowRunId: '0190a000-0000-7000-8000-0000000000e1' as WorkflowRunId,
        workflowNodeId: 'node-1',
      };
      await expect(setup().startRun(ugc({ ...create, surface: 'create', workflow }))).rejects.toMatchObject({
        code: 'generation.workflow_lineage_mismatch',
      });
    });
    it('a persona reference that is the run subject', async () => {
      const { startRun } = setup();
      await expect(
        startRun(ugc({ mode: 'posts', surface: 'studio', input: { partnerPersonaId: persona } })),
      ).rejects.toMatchObject({
        code: 'generation.reference_is_subject',
      });
    });
    it('a subject on a mode without one', async () => {
      const { startRun } = setup();
      await expect(
        startRun(ugc({ mode: 'create_image', surface: 'create', outputs: 1, input: { prompt: 'a cat' } })),
      ).rejects.toMatchObject({
        code: 'generation.subject_not_allowed',
      });
    });
    it('admin-only input fields for members, and accepts them for admins', async () => {
      const inspiration = {
        mode: 'inspiration',
        surface: 'inspiration' as const,
        outputs: 4,
        input: { inspirationAssetId: frame, lane: 'b' },
      };
      await expect(setup().startRun(ugc(inspiration))).rejects.toMatchObject({
        code: 'generation.admin_only_field',
        details: { field: 'lane' },
      });
      await expect(setup().startRun(ugc({ ...inspiration, actor: admin }))).resolves.toMatchObject({
        created: true,
      });
    });
    it('modes the plan does not include', async () => {
      const selfies = { mode: 'ultrareal_selfies', surface: 'ultrareal' as const, outputs: 4, input: {} };
      await expect(setup().startRun(ugc(selfies))).rejects.toMatchObject({
        code: 'generation.entitlement_missing',
      });
      await expect(setup({ entitlements: ['ultrareal_modes'] }).startRun(ugc(selfies))).resolves.toMatchObject({
        created: true,
      });
    });
    it('accounts that fail a guard, and blocked accounts', async () => {
      await expect(setup({ accounts: { refuse: 'age' } }).startRun(ugc())).rejects.toMatchObject({
        code: 'accounts.age_required',
      });
      await expect(setup({ moderation: { blocked: true } }).startRun(ugc())).rejects.toMatchObject({
        code: 'moderation.account_blocked',
      });
    });
    it('a model that does not offer the chosen aspect ratio or reference count', async () => {
      const create = { mode: 'create_image', surface: 'create' as const, subjectPersonaId: null, outputs: 1 };
      await expect(
        setup().startRun(
          ugc({ ...create, model: 'gpt-image-2', input: { prompt: 'a cat', aspectRatio: '9:16' } }),
        ),
      ).rejects.toMatchObject({ code: 'generation.model_does_not_fit', details: { reason: 'aspect_ratio' } });
      await expect(
        setup().startRun(
          ugc({ ...create, model: 'nano-banana-2', input: { prompt: 'a cat', aspectRatio: '9:16' } }),
        ),
      ).resolves.toMatchObject({ created: true });
    });
  });
});
