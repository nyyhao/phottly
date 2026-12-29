import { describe, expect, it } from 'vitest';
import { workflowNodeRunStatusSchema, workflowRunStatusSchema } from '@/contracts/workflows';
import { WORKFLOW_NODE_RUN_STATUSES, WORKFLOW_RUN_STATUSES } from '../../domain/vocabulary';
describe('workflows contract vocabularies match the domain', () => {
  it.each([
    ['run status', workflowRunStatusSchema.options, WORKFLOW_RUN_STATUSES],
    ['node run status', workflowNodeRunStatusSchema.options, WORKFLOW_NODE_RUN_STATUSES],
  ] as const)('%s', (_name, contractValues, domainValues) => {
    expect([...contractValues].sort()).toEqual([...domainValues].sort());
  });
});
