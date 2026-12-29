import { describe, expect, it } from 'vitest';
import { buildUseInUgcHref } from './ugc-reactions';
describe('buildUseInUgcHref', () => {
  it('links both ids into the UGC screen', () => {
    expect(buildUseInUgcHref('avatar-1', 'frame-2')).toBe('/app/ugc?avatar=avatar-1&ref=frame-2');
  });
});
