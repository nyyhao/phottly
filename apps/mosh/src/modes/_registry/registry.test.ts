import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { STARTABLE_MODE_DEFINITIONS } from './definitions';
import { STARTABLE_MODE_KEYS } from './keys';
import { RETIRED_MODE_KEYS } from './retired';
const modesRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = join(modesRoot, '..', '..');
describe('mode registry', () => {
    it('is up to date with the mode folders (`npm run modes:sync`)', () => {
        expect(() => execFileSync('node', ['scripts/modes/sync.mjs', '--check'], { cwd: repoRoot, stdio: 'pipe' })).not.toThrow();
    });
    it('lists one startable mode per folder', () => {
        const folders = readdirSync(modesRoot, { withFileTypes: true })
            .filter((entry) => entry.isDirectory() && !entry.name.startsWith('_'))
            .map((entry) => entry.name.replaceAll('-', '_'));
        expect([...STARTABLE_MODE_KEYS].sort()).toEqual(folders.sort());
    });
    it.each(STARTABLE_MODE_KEYS)("%s: the folder's definition carries its own key", (key) => {
        expect(STARTABLE_MODE_DEFINITIONS[key].key).toBe(key);
    });
    it('never reuses a retired key for a startable mode', () => {
        const retired: readonly string[] = RETIRED_MODE_KEYS;
        expect(STARTABLE_MODE_KEYS.filter((key) => retired.includes(key))).toEqual([]);
    });
});
