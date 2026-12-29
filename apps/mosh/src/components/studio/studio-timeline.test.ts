import { describe, expect, it } from 'vitest';
import type { PersonaResponse } from '@/contracts/personas';
import { buildConversationTimelineGroups } from './studio-timeline';
import { personaToStudioAsset } from './studio.utils';
const PERSONA_ID = '0190a000-0000-7000-8000-00000000000a';
const ANCHOR_ASSET_ID = '0190a000-0000-7000-8000-00000000000b';
function persona(): PersonaResponse {
  return {
    id: PERSONA_ID,
    ownerId: '0190a000-0000-7000-8000-00000000000c',
    name: 'T1',
    origin: 'upload',
    anchorAssetId: ANCHOR_ASSET_ID,
    thumbnailAssetId: null,
    createdAt: '2026-09-01T00:00:00.000Z',
  } as PersonaResponse;
}
describe('buildConversationTimelineGroups', () => {
  it("references the persona card's photo by its media asset id, not the persona id", () => {
    const groups = buildConversationTimelineGroups({
      personas: [personaToStudioAsset(persona())],
      photoshoots: [],
      videos: [],
      conversationPersonaId: PERSONA_ID,
    });
    const item = groups.flatMap((group) => group.items).find((entry) => entry.type === 'avatar');
    expect(item?.assetIds).toEqual([ANCHOR_ASSET_ID]);
  });
});
