import { describe, expect, it } from 'vitest';
import type { AssetId, PersonaId } from '@/server/kernel/domain/brand';
import { createAngleImage, createReferenceImage, nextPosition, orderAngleAssetIds } from './persona-image';
const personaId = '11111111-1111-4111-8111-111111111111' as PersonaId;
const assetA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' as AssetId;
const assetB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' as AssetId;
const assetC = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc' as AssetId;
const now = new Date('2026-09-16T12:00:00Z');
describe('createReferenceImage / createAngleImage', () => {
  it('a reference image has no angle slot', () => {
    const image = createReferenceImage({ id: 'img-1', personaId, assetId: assetA, position: 0, createdAt: now });
    expect(image.role).toBe('reference');
    expect(image.angleSlot).toBeNull();
  });
  it('an angle image carries its slot', () => {
    const image = createAngleImage({
      id: 'img-1',
      personaId,
      assetId: assetA,
      angleSlot: 'left',
      position: 0,
      createdAt: now,
    });
    expect(image.role).toBe('angle');
    expect(image.angleSlot).toBe('left');
  });
  it('rejects a negative position', () => {
    expect(() =>
      createReferenceImage({ id: 'img-1', personaId, assetId: assetA, position: -1, createdAt: now }),
    ).toThrow(/non-negative/);
  });
});
describe('nextPosition', () => {
  it('starts at 0 for an empty timeline', () => {
    expect(nextPosition([])).toBe(0);
  });
  it('continues after the highest position present, across roles', () => {
    const images = [
      createReferenceImage({ id: 'img-1', personaId, assetId: assetA, position: 0, createdAt: now }),
      createAngleImage({
        id: 'img-2',
        personaId,
        assetId: assetB,
        angleSlot: 'front',
        position: 1,
        createdAt: now,
      }),
    ];
    expect(nextPosition(images)).toBe(2);
  });
});
describe('orderAngleAssetIds', () => {
  it('orders front, left, right, skipping empty slots', () => {
    const images = [
      createAngleImage({
        id: 'img-1',
        personaId,
        assetId: assetA,
        angleSlot: 'right',
        position: 0,
        createdAt: now,
      }),
      createAngleImage({
        id: 'img-2',
        personaId,
        assetId: assetB,
        angleSlot: 'front',
        position: 1,
        createdAt: now,
      }),
    ];
    expect(orderAngleAssetIds(images)).toEqual([assetB, assetA]);
  });
  it('ignores reference images', () => {
    const images = [
      createReferenceImage({ id: 'img-1', personaId, assetId: assetC, position: 0, createdAt: now }),
      createAngleImage({
        id: 'img-2',
        personaId,
        assetId: assetA,
        angleSlot: 'front',
        position: 1,
        createdAt: now,
      }),
    ];
    expect(orderAngleAssetIds(images)).toEqual([assetA]);
  });
  it('is empty when no angle images are present', () => {
    expect(orderAngleAssetIds([])).toEqual([]);
  });
});
