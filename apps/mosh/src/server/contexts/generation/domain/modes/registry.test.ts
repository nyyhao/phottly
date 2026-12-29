import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { MODEL_CATALOG } from '../models/catalog';
import { INPUT_JSON_SCHEMA_KEYWORDS, modeInputJsonSchema } from './input-json-schema';
import { LEGACY_INPUT_VERSION, type StartableModeDefinition } from './mode-definition';
import { MODE_KEYS, RETIRED_MODE_KEYS, STARTABLE_MODE_KEYS } from './mode-keys';
import { findModeDefinition, isStartableMode, listModeDefinitions, modeDefinition } from './registry';
const startable = STARTABLE_MODE_KEYS.map((key) => modeDefinition(key)).filter(isStartableMode);
function inputFields(definition: StartableModeDefinition): string[] {
  const schema = definition.input.schema;
  if (!(schema instanceof z.ZodObject)) throw new Error(`${definition.key}: input schema must be an object`);
  return Object.keys(schema.shape);
}
describe('mode registry', () => {
  it('holds one definition per key, under its own key', () => {
    expect(listModeDefinitions().map((definition) => definition.key)).toEqual([...MODE_KEYS]);
    for (const key of MODE_KEYS) expect(modeDefinition(key).key).toBe(key);
  });
  it('knows which modes can start runs', () => {
    expect(startable.map((definition) => definition.key)).toEqual([...STARTABLE_MODE_KEYS]);
    for (const key of RETIRED_MODE_KEYS) expect(isStartableMode(modeDefinition(key))).toBe(false);
  });
  it('finds definitions by untrusted key', () => {
    expect(findModeDefinition('posts')?.key).toBe('posts');
    expect(findModeDefinition('photoshoot')).toBeNull();
    expect(findModeDefinition('toString')).toBeNull();
  });
  it('lists every mode under a surface it allows', () => {
    for (const definition of listModeDefinitions()) {
      expect(definition.surfaces.allowed, definition.key).toContain(definition.surfaces.default);
    }
  });
  it.each(startable)('$key: versions its input schema from 1', (definition) => {
    expect(Number.isInteger(definition.version) && definition.version > LEGACY_INPUT_VERSION).toBe(true);
  });
  it.each(startable)('$key: output range, offered steps and default agree', (definition) => {
    const { min, max, offered } = definition.outputs;
    expect(Number.isInteger(min) && min >= 1).toBe(true);
    expect(min).toBeLessThanOrEqual(definition.outputs.default);
    expect(definition.outputs.default).toBeLessThanOrEqual(max);
    if (offered) {
      expect([...offered].sort((a, b) => a - b)).toEqual(offered);
      expect(offered.every((count) => count >= min && count <= max)).toBe(true);
      expect(offered).toContain(definition.outputs.default);
    }
    if (definition.rendering.anchorFirst) expect(min).toBeGreaterThanOrEqual(2);
  });
  it.each(startable)('$key: models exist, render its output kind and include the default', (definition) => {
    expect(definition.models.allowed).toContain(definition.models.default);
    for (const model of definition.models.allowed) {
      const entry = MODEL_CATALOG[model];
      expect(entry.lifecycle, model).toBe('active');
      if (definition.outputKind === 'json') continue;
      expect(entry.kind, model).toBe(definition.outputKind);
    }
  });
  it.each(startable)('$key: input publishes a JSON schema in the contract dialect', (definition) => {
    for (const admin of [false, true]) {
      const keywords = new Set<string>();
      const walk = (node: unknown): void => {
        if (node === null || typeof node !== 'object' || Array.isArray(node)) return;
        for (const [key, value] of Object.entries(node)) {
          keywords.add(key);
          if (key === 'properties' && value !== null && typeof value === 'object')
            Object.values(value).forEach(walk);
          if (key === 'items') walk(value);
          if (key === 'anyOf' && Array.isArray(value)) value.forEach(walk);
        }
      };
      expect(() => modeInputJsonSchema(definition.input, { admin })).not.toThrow();
      walk(modeInputJsonSchema(definition.input, { admin }));
      expect(
        [...keywords].filter((key) => !INPUT_JSON_SCHEMA_KEYWORDS.includes(key)),
        definition.key,
      ).toEqual([]);
    }
  });
  it.each(startable)('$key: field lists name input fields', (definition) => {
    const fields = inputFields(definition);
    for (const reference of definition.input.references) expect(fields).toContain(reference.field);
    for (const field of definition.input.adminOnlyFields) expect(fields).toContain(field);
    for (const field of definition.moderation.textFields) expect(fields).toContain(field);
  });
  it.each(startable)('$key: states model fit when its input picks an aspect ratio', (definition) => {
    if (inputFields(definition).includes('aspectRatio'))
      expect(definition.rendering.modelFit).toBeTypeOf('function');
  });
  it.each(startable)('$key: follows the owner rules', (definition) => {
    if (definition.outputKind === 'video') {
      expect(definition.moderation.images).toBe('none');
      expect(definition.moderation.outputs).toBe(false);
    }
    if (definition.pricing.charge === 'free') expect(definition.lifecycle).toBe('admin_only');
    if (definition.subject === 'none') expect(definition.rendering.identityAngles).toBe('never');
    if (definition.access.teaserEligible) expect(definition.pricing.charge).toBe('priced');
    expect(definition.access.accountGuards.length > 0 || definition.lifecycle === 'admin_only').toBe(true);
  });
});
