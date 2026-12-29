import { describe, expect, it } from 'vitest';
import { WEB_CREDIT_PACKS } from '../domain/models/credit-packs';
import { makeListCreditPacks } from './list-credit-packs';
describe('listCreditPacks', () => {
  it('is the web credit pack catalog', async () => {
    const listCreditPacks = makeListCreditPacks();
    await expect(listCreditPacks()).resolves.toEqual(WEB_CREDIT_PACKS);
  });
});
