import { z } from 'zod';
import type { StartableModeDefinition } from './mode-definition';
export const INPUT_JSON_SCHEMA_KEYWORDS: readonly string[] = [
  'type',
  'properties',
  'required',
  'enum',
  'items',
  'minItems',
  'maxItems',
  'minimum',
  'maximum',
  'minLength',
  'maxLength',
  'default',
  'format',
  'anyOf',
];
export interface InputJsonSchema {
  readonly type?: 'object' | 'array' | 'string' | 'number' | 'integer' | 'boolean';
  readonly properties?: {
    readonly [field: string]: InputJsonSchema;
  };
  readonly required?: readonly string[];
  readonly enum?: readonly (string | number | boolean)[];
  readonly items?: InputJsonSchema;
  readonly minItems?: number;
  readonly maxItems?: number;
  readonly minimum?: number;
  readonly maximum?: number;
  readonly minLength?: number;
  readonly maxLength?: number;
  readonly default?: unknown;
  readonly format?: 'uuid';
  readonly anyOf?: readonly InputJsonSchema[];
}
type JsonObject = Record<string, unknown>;
const isSchemaObject = (value: unknown): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
export function modeInputJsonSchema(
  input: Pick<StartableModeDefinition['input'], 'schema' | 'adminOnlyFields'>,
  options: {
    readonly admin: boolean;
  },
): InputJsonSchema {
  const raw = z.toJSONSchema(input.schema, { io: 'input', reused: 'inline' }) as JsonObject;
  const normalized = normalizeNode(raw) as InputJsonSchema & {
    properties?: Record<string, InputJsonSchema>;
    required?: string[];
  };
  if (!options.admin && input.adminOnlyFields.length > 0 && normalized.properties !== undefined) {
    const hidden = new Set<string>(input.adminOnlyFields);
    for (const field of hidden) delete normalized.properties[field];
    if (normalized.required !== undefined) {
      normalized.required = normalized.required.filter((field) => !hidden.has(field));
    }
  }
  return normalized;
}
function normalizeNode(node: JsonObject): JsonObject {
  const normalized: JsonObject = {};
  for (const [key, value] of Object.entries(node)) {
    if (key === '$schema') continue;
    if (key === 'additionalProperties' && value === false) continue;
    if (key === 'pattern' && 'format' in node) continue;
    if (key === 'const') {
      normalized.enum = [value];
      continue;
    }
    normalized[key] = normalizeValue(key, value);
  }
  return normalized;
}
function normalizeValue(key: string, value: unknown): unknown {
  if (key === 'properties' && isSchemaObject(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([field, child]) => [field, isSchemaObject(child) ? normalizeNode(child) : child]),
    );
  }
  if (key === 'items' && isSchemaObject(value)) return normalizeNode(value);
  if (key === 'anyOf' && Array.isArray(value)) {
    return value.map((child) => (isSchemaObject(child) ? normalizeNode(child) : child));
  }
  return value;
}
