import { describe, expect, it } from 'vitest';
import { ledgerReasonSchema, ledgerReferenceTypeSchema } from '@/contracts/credits';
import { LEDGER_REASONS, LEDGER_REFERENCE_TYPES } from '../../domain/vocabulary';
describe('credits contract vocabularies match the domain', () => {
  it.each([
    ['ledger reason', ledgerReasonSchema.options, LEDGER_REASONS],
    ['ledger reference type', ledgerReferenceTypeSchema.options, LEDGER_REFERENCE_TYPES],
  ] as const)('%s', (_name, contractValues, domainValues) => {
    expect([...contractValues].sort()).toEqual([...domainValues].sort());
  });
});
