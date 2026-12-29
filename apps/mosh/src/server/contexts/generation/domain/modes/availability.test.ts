import { describe, expect, it } from 'vitest';
import { effectiveAvailability, isModeVisibleTo, NO_MODE_OVERRIDES } from './availability';
import { modeDefinition } from './registry';
import type { StartableModeDefinition } from './mode-definition';
const definition = modeDefinition('selfies') as StartableModeDefinition;
describe('effectiveAvailability', () => {
  it("follows the definition's lifecycle when no override is saved", () => {
    expect(effectiveAvailability(definition, NO_MODE_OVERRIDES)).toBe(definition.lifecycle);
  });
  it('lets a saved override win', () => {
    expect(effectiveAvailability(definition, new Map([['selfies', 'disabled']]))).toBe('disabled');
  });
});
describe('isModeVisibleTo', () => {
  it('shows an active mode to everyone', () => {
    expect(isModeVisibleTo('active', false)).toBe(true);
  });
  it('shows an admin-only mode to admins only', () => {
    expect(isModeVisibleTo('admin_only', true)).toBe(true);
    expect(isModeVisibleTo('admin_only', false)).toBe(false);
  });
  it('hides a disabled mode from everyone, admins included', () => {
    expect(isModeVisibleTo('disabled', true)).toBe(false);
  });
});
