import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { modeInputJsonSchema } from './input-json-schema';
import { isStartableMode, modeDefinition } from './registry';
import { STARTABLE_MODE_KEYS } from './mode-keys';
describe('modeInputJsonSchema', () => {
  it('publishes an input-side object schema with only the composer keywords', () => {
    const schema = modeInputJsonSchema(
      {
        adminOnlyFields: [],
        schema: z
          .object({
            prompt: z.string().min(3).max(200),
            style: z.enum(['raw', 'polished']).default('raw'),
            tags: z.array(z.string()).max(4).optional(),
            count: z.number().int().min(1).max(9),
            flag: z.boolean(),
          })
          .strict(),
      },
      { admin: true },
    );
    expect(schema).toEqual({
      type: 'object',
      properties: {
        prompt: { type: 'string', minLength: 3, maxLength: 200 },
        style: { type: 'string', enum: ['raw', 'polished'], default: 'raw' },
        tags: { type: 'array', items: { type: 'string' }, maxItems: 4 },
        count: { type: 'integer', minimum: 1, maximum: 9 },
        flag: { type: 'boolean' },
      },
      required: ['prompt', 'count', 'flag'],
    });
  });
  it('rewrites a literal as a one-value enum and drops the uuid pattern noise', () => {
    const schema = modeInputJsonSchema(
      {
        adminOnlyFields: [],
        schema: z.object({
          teaser: z.literal(true).optional(),
          assetId: z.uuid(),
        }),
      },
      { admin: true },
    );
    expect(schema.properties?.teaser).toEqual({ type: 'boolean', enum: [true] });
    expect(schema.properties?.assetId).toEqual({ type: 'string', format: 'uuid' });
  });
  it('keeps a pattern that is not the uuid format noise, so the registry test sees it', () => {
    const schema = modeInputJsonSchema(
      { adminOnlyFields: [], schema: z.object({ slug: z.string().regex(/^[a-z-]+$/) }) },
      { admin: true },
    );
    expect(schema.properties?.slug).toMatchObject({ type: 'string', pattern: '^[a-z-]+$' });
  });
  it('describes the input side of a piped transform, not the output', () => {
    const schema = modeInputJsonSchema(
      {
        adminOnlyFields: [],
        schema: z.object({
          name: z
            .string()
            .transform((value) => value.trim())
            .pipe(z.string().max(10)),
        }),
      },
      { admin: true },
    );
    expect(schema.properties?.name).toEqual({ type: 'string' });
  });
  it('omits admin-only fields from the schema for a member, keeping them for an admin', () => {
    const input = {
      adminOnlyFields: ['lane'],
      schema: z.object({ lane: z.enum(['a', 'b']).default('a'), prompt: z.string() }),
    };
    const member = modeInputJsonSchema(input, { admin: false });
    expect(Object.keys(member.properties ?? {})).toEqual(['prompt']);
    expect(member.required).toEqual(['prompt']);
    const admin = modeInputJsonSchema(input, { admin: true });
    expect(Object.keys(admin.properties ?? {}).sort()).toEqual(['lane', 'prompt']);
  });
  it('strips a required admin-only field from required for a member', () => {
    const member = modeInputJsonSchema(
      { adminOnlyFields: ['secret'], schema: z.object({ secret: z.string(), prompt: z.string() }) },
      { admin: false },
    );
    expect(member.required).toEqual(['prompt']);
    expect(member.properties).not.toHaveProperty('secret');
  });
  it('fails loudly on a schema JSON Schema cannot represent', () => {
    expect(() =>
      modeInputJsonSchema({ adminOnlyFields: [], schema: z.object({ when: z.date() }) }, { admin: true }),
    ).toThrow();
  });
  it('names every reference field in the published properties', () => {
    for (const key of STARTABLE_MODE_KEYS) {
      const definition = modeDefinition(key);
      if (!isStartableMode(definition)) continue;
      const schema = modeInputJsonSchema(definition.input, { admin: true });
      for (const reference of definition.input.references) {
        expect(schema.properties, `${key}.${reference.field}`).toHaveProperty(reference.field);
      }
    }
  });
});
