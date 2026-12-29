import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/server/kernel/application/ports';
import type { AssetId, PersonaId, UserId } from '@/server/kernel/domain/brand';
import { archive, createPersona } from '../domain/persona';
import { makeFindUsablePersonas } from './find-usable-personas';
import { inMemoryPersonas } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const stranger = '99999999-9999-4999-8999-999999999999' as UserId;
const anchorAssetId = '33333333-3333-4333-8333-333333333333' as AssetId;
const tx = {} as Transaction;
const now = new Date('2026-09-16T12:00:00Z');
function persona(id: string, ownerId: UserId, archived = false) {
  const created = createPersona({
    id: id as PersonaId,
    ownerId,
    name: null,
    anchorAssetId,
    origin: 'upload',
    createdAt: now,
  });
  return archived ? archive(created, now) : created;
}
describe('findUsablePersonas', () => {
  it('returns only the owner’s non-archived personas among the ids given', async () => {
    const personas = inMemoryPersonas();
    const mine = persona('11111111-1111-4111-8111-111111111112', owner);
    const archivedMine = persona('11111111-1111-4111-8111-111111111113', owner, true);
    const theirs = persona('11111111-1111-4111-8111-111111111114', stranger);
    await personas.insert(tx, mine);
    await personas.insert(tx, archivedMine);
    await personas.insert(tx, theirs);
    const findUsablePersonas = makeFindUsablePersonas({ personas });
    const result = await findUsablePersonas(owner, [
      mine.id,
      archivedMine.id,
      theirs.id,
      '11111111-1111-4111-8111-111111111115' as PersonaId,
    ]);
    expect(result).toEqual(new Set([mine.id]));
  });
  it('is empty for no ids, without querying', async () => {
    const findUsablePersonas = makeFindUsablePersonas({ personas: inMemoryPersonas() });
    await expect(findUsablePersonas(owner, [])).resolves.toEqual(new Set());
  });
});
