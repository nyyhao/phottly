import { describe, expect, it } from 'vitest';
import type { AssetId, PersonaId, UserId } from '@/server/kernel/domain/brand';
import { archive, createPersona, isArchived, rename, setThumbnail } from './persona';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const personaId = '22222222-2222-4222-8222-222222222222' as PersonaId;
const anchorAssetId = '33333333-3333-4333-8333-333333333333' as AssetId;
const now = new Date('2026-09-16T12:00:00Z');
function persona(overrides: Partial<Parameters<typeof createPersona>[0]> = {}) {
  return createPersona({
    id: personaId,
    ownerId: owner,
    name: null,
    anchorAssetId,
    origin: 'upload',
    createdAt: now,
    ...overrides,
  });
}
describe('createPersona', () => {
  it('starts with no thumbnail override and not archived', () => {
    const p = persona();
    expect(p.thumbnailAssetId).toBeNull();
    expect(p.archivedAt).toBeNull();
  });
  it('trims a given name and rejects a blank one', () => {
    expect(persona({ name: '  Alex  ' }).name).toBe('Alex');
    expect(() => persona({ name: '   ' })).toThrow(/blank/);
  });
  it('rejects a name over 140 characters', () => {
    expect(() => persona({ name: 'a'.repeat(141) })).toThrow(/140/);
  });
});
describe('rename', () => {
  it('sets a trimmed name', () => {
    expect(rename(persona(), '  Alex  ').name).toBe('Alex');
  });
  it('clears the name with null', () => {
    expect(rename(persona({ name: 'Alex' }), null).name).toBeNull();
  });
});
describe('setThumbnail', () => {
  it('sets and clears the override', () => {
    const withThumb = setThumbnail(persona(), anchorAssetId);
    expect(withThumb.thumbnailAssetId).toBe(anchorAssetId);
    expect(setThumbnail(withThumb, null).thumbnailAssetId).toBeNull();
  });
});
describe('archive / isArchived', () => {
  it('sets archivedAt the first time', () => {
    expect(isArchived(persona())).toBe(false);
    const archived = archive(persona(), now);
    expect(archived.archivedAt).toEqual(now);
    expect(isArchived(archived)).toBe(true);
  });
  it('is idempotent: archiving an archived persona does not move its clock', () => {
    const archivedOnce = archive(persona(), now);
    const later = new Date(now.getTime() + 60000);
    expect(archive(archivedOnce, later)).toBe(archivedOnce);
  });
});
