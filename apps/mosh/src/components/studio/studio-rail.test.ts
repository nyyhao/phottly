import { describe, expect, it } from 'vitest';
import { collectConversationRailPersonas, collectGeneratingConversationSubjects } from './studio-rail';
import type { StudioAsset, Photoshoot } from './studio.types';
function persona(id: string, createdAt: string, overrides: Partial<StudioAsset> = {}): StudioAsset {
  return {
    id,
    kind: 'avatar',
    name: id,
    contentType: 'image/webp',
    sizeBytes: 1,
    retention: 'permanent',
    expiresAt: null,
    sourceGenerationId: null,
    metadata: {},
    createdAt,
    updatedAt: createdAt,
    url: `https://cdn.test/${id}.webp`,
    ...overrides,
  };
}
function shoot(id: string, overrides: Partial<Photoshoot> = {}): Photoshoot {
  return {
    id,
    title: id,
    personaAssetId: null,
    productAssetId: null,
    frameCount: 1,
    frameAssetIds: [],
    frames: [],
    customCaptions: [],
    sourceGenerationId: null,
    metadata: {},
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    generationStatus: null,
    ...overrides,
  };
}
const NO_USAGE = { personaLastUsedAt: new Map<string, number>() };
describe('collectConversationRailPersonas', () => {
  it('includes a subject known only to the server scan', () => {
    const rail = collectConversationRailPersonas({
      personas: [persona('old', '2020-01-01T00:00:00.000Z')],
      conversationPersonaId: null,
      conversationSubjectLatestAt: { old: 1 },
      generationRailIds: { personaIds: new Set() },
      generationRailLatestUsage: NO_USAGE,
    });
    expect(rail.map((a) => a.id)).toEqual(['old']);
  });
  it('keeps uploaded avatars selectable before their first generation', () => {
    const rail = collectConversationRailPersonas({
      personas: [persona('unused', '2026-01-01T00:00:00.000Z')],
      conversationPersonaId: null,
      conversationSubjectLatestAt: {},
      generationRailIds: { personaIds: new Set() },
      generationRailLatestUsage: NO_USAGE,
    });
    expect(rail.map((a) => a.id)).toEqual(['unused']);
  });
  it('orders by latest activity, taking the newer of the two sources', () => {
    const rail = collectConversationRailPersonas({
      personas: [
        persona('a', '2026-01-01T00:00:00.000Z'),
        persona('b', '2026-01-01T00:00:00.000Z'),
        persona('c', '2026-01-01T00:00:00.000Z'),
      ],
      conversationPersonaId: null,
      conversationSubjectLatestAt: { a: 1, b: 50, c: 20 },
      generationRailIds: { personaIds: new Set(['a', 'b', 'c']) },
      generationRailLatestUsage: { personaLastUsedAt: new Map([['a', 99]]) },
    });
    expect(rail.map((a) => a.id)).toEqual(['a', 'b', 'c']);
  });
  it('breaks ties on creation date, newest first', () => {
    const rail = collectConversationRailPersonas({
      personas: [persona('older', '2026-01-01T00:00:00.000Z'), persona('newer', '2026-06-01T00:00:00.000Z')],
      conversationPersonaId: null,
      conversationSubjectLatestAt: { older: 5, newer: 5 },
      generationRailIds: { personaIds: new Set(['older', 'newer']) },
      generationRailLatestUsage: NO_USAGE,
    });
    expect(rail.map((a) => a.id)).toEqual(['newer', 'older']);
  });
  it('pins the open conversation that would otherwise be missing', () => {
    const rail = collectConversationRailPersonas({
      personas: [persona('listed', '2026-01-01T00:00:00.000Z'), persona('selected', '2026-01-01T00:00:00.000Z')],
      conversationPersonaId: 'selected',
      conversationSubjectLatestAt: { listed: 5 },
      generationRailIds: { personaIds: new Set(['listed']) },
      generationRailLatestUsage: NO_USAGE,
    });
    expect(rail.map((a) => a.id)).toEqual(['selected', 'listed']);
  });
  it('does not duplicate the open conversation when it is already listed', () => {
    const rail = collectConversationRailPersonas({
      personas: [persona('selected', '2026-01-01T00:00:00.000Z')],
      conversationPersonaId: 'selected',
      conversationSubjectLatestAt: { selected: 5 },
      generationRailIds: { personaIds: new Set(['selected']) },
      generationRailLatestUsage: NO_USAGE,
    });
    expect(rail.map((a) => a.id)).toEqual(['selected']);
  });
});
describe('collectGeneratingConversationSubjects', () => {
  it('marks a subject whose photoshoot is still running', () => {
    const { personaIds } = collectGeneratingConversationSubjects({
      personas: [],
      photoshoots: [
        shoot('s1', { personaAssetId: 'a1', generationStatus: 'processing' }),
        shoot('s2', { personaAssetId: 'a2', generationStatus: 'success' }),
      ],
      videos: [],
    });
    expect([...personaIds]).toEqual(['a1']);
  });
  it('reads the subject from metadata when the column is empty', () => {
    const { personaIds } = collectGeneratingConversationSubjects({
      personas: [],
      photoshoots: [
        shoot('s1', {
          personaAssetId: null,
          generationStatus: 'pending',
          metadata: { avatarAssetId: 'a9' },
        }),
      ],
      videos: [],
    });
    expect([...personaIds]).toEqual(['a9']);
  });
  it('marks a subject with a running video', () => {
    const { personaIds } = collectGeneratingConversationSubjects({
      personas: [],
      photoshoots: [],
      videos: [
        persona('v1', '2026-01-01T00:00:00.000Z', {
          kind: 'video',
          metadata: { generationStatus: 'pending', avatarAssetId: 'a3' },
        }),
        persona('v2', '2026-01-01T00:00:00.000Z', {
          kind: 'video',
          metadata: { generationStatus: 'success', avatarAssetId: 'a4' },
        }),
      ],
    });
    expect([...personaIds]).toEqual(['a3']);
  });
  it('counts an avatar that is still uploading as generating', () => {
    const { personaIds } = collectGeneratingConversationSubjects({
      personas: [
        persona('pending-upload-1', '2026-01-01T00:00:00.000Z'),
        persona('settled', '2026-01-01T00:00:00.000Z'),
      ],
      photoshoots: [],
      videos: [],
    });
    expect([...personaIds]).toEqual(['pending-upload-1']);
  });
});
