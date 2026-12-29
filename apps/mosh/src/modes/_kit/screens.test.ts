import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { MODE_CLIENT_MODULES } from '../_registry/client/modules';
import { MODE_SCREEN_COMPONENTS } from '../_registry/client/screens';
import { STARTABLE_MODE_KEYS } from '../_registry/keys';
import { LIBRARY_MODES } from '@/components/assets/asset-library';
import { getStudioNavSections } from '@/components/riot-studio/studio-nav';
import { MODE_SCREENS } from './screens';
const here = dirname(fileURLToPath(import.meta.url));
const appRoutes = readdirSync(join(here, '../../app/app'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && !entry.name.startsWith('['))
  .map((entry) => entry.name);
describe('mode client modules', () => {
  it('each sits in the folder of the mode it names', () => {
    const folders = readdirSync(join(here, '..'), { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith('_'))
      .flatMap((entry) =>
        readdirSync(join(here, '..', entry.name)).includes('client') &&
        readdirSync(join(here, '..', entry.name, 'client')).includes('module.ts')
          ? [entry.name.replaceAll('-', '_')]
          : [],
      );
    expect(MODE_CLIENT_MODULES.map((clientModule) => clientModule.key).sort()).toEqual(folders.sort());
    for (const clientModule of MODE_CLIENT_MODULES) expect(STARTABLE_MODE_KEYS).toContain(clientModule.key);
  });
  it('declare a screen exactly when the folder has client/Screen.tsx', () => {
    expect(MODE_SCREENS.map((screen) => screen.key).sort()).toEqual(Object.keys(MODE_SCREEN_COMPONENTS).sort());
  });
  it('use unique slugs that no static /app route shadows', () => {
    const slugs = MODE_SCREENS.map((screen) => screen.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(appRoutes, slug).not.toContain(slug);
  });
  it('leave out a mode screen the account may not see', () => {
    const hidden = MODE_SCREENS[0]!;
    const hrefs = getStudioNavSections(false, (key) => key !== hidden.key)[0].items.map((item) => item.href);
    expect(hrefs).not.toContain(`/app/${hidden.slug}`);
    expect(hrefs).toContain(`/app/${MODE_SCREENS[1]!.slug}`);
  });
  it('put the mode screens between Studio and Assets in the sidebar', () => {
    expect(getStudioNavSections(false)[0].items.map((item) => item.href)).toEqual([
      '/app/ai-studio',
      '/app/ultrareal',
      '/app/inspiration',
      '/app/ugc',
      '/app/json',
      '/app/assets',
      '/app/workflow',
    ]);
  });
  it('list the Assets filter in its established order', () => {
    expect(LIBRARY_MODES.map((entry) => entry.value)).toEqual([
      'all',
      'posts',
      'selfies',
      'inspiration',
      'ugc_reaction',
      'create_image',
      'edit',
      'ultrareal_selfies',
      'ultrareal_fits',
      'viral',
    ]);
  });
});
