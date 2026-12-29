import type { ZodType } from 'zod';
import { isAppError } from '@/server/kernel/domain/errors';
export type ActionError = {
  readonly code: string;
  readonly message: string;
  readonly fieldErrors?: Readonly<Record<string, string>>;
};
export type ActionResult<T = undefined> =
  | {
      readonly ok: true;
      readonly data: T;
    }
  | {
      readonly ok: false;
      readonly error: ActionError;
    };
export function toActionError(error: unknown): ActionError {
  if (isAppError(error)) return { code: error.code, message: error.message };
  return { code: 'kernel.internal', message: 'Something went wrong on our side. Try again in a moment.' };
}
export function parseActionInput<T>(
  schema: ZodType<T>,
  input: unknown,
):
  | {
      readonly data: T;
    }
  | {
      readonly error: ActionError;
    } {
  const parsed = schema.safeParse(input);
  if (parsed.success) return { data: parsed.data };
  const fieldErrors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const path = issue.path.length > 0 ? issue.path.join('.') : '_root';
    if (!(path in fieldErrors)) fieldErrors[path] = issue.message;
  }
  return {
    error: { code: 'kernel.invalid_input', message: 'Some of the information was not valid.', fieldErrors },
  };
}
export async function runAction<Input, Output>(
  schema: ZodType<Input>,
  input: unknown,
  body: (data: Input) => Promise<Output>,
): Promise<ActionResult<Output>> {
  const parsed = parseActionInput(schema, input);
  if ('error' in parsed) return { ok: false, error: parsed.error };
  try {
    return { ok: true, data: await body(parsed.data) };
  } catch (error) {
    return { ok: false, error: toActionError(error) };
  }
}
