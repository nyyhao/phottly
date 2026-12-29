import { z, type ZodType } from 'zod';
export function defineConfig<Shape>(name: string, schema: ZodType<Shape>): () => Shape {
  let cached: Shape | undefined;
  return () => {
    if (cached === undefined) {
      const env = Object.fromEntries(Object.entries(process.env).filter(([, value]) => value !== ''));
      const parsed = schema.safeParse(env);
      if (!parsed.success) {
        const problems = parsed.error.issues
          .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
          .join('\n');
        throw new Error(`Invalid ${name} configuration:\n${problems}`);
      }
      cached = parsed.data;
    }
    return cached;
  };
}
export const kernelConfig = defineConfig(
  'kernel',
  z
    .object({
      NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
      APP_ENV: z.enum(['local', 'staging', 'production']),
      DATABASE_URL: z.url(),
      DATABASE_POOL_MAX: z.coerce.number().int().positive().default(10),
      LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
      APP_ORIGIN: z.url().transform((value) => new URL(value)),
    })
    .refine(
      (value) =>
        !value.APP_ORIGIN.username &&
        !value.APP_ORIGIN.password &&
        value.APP_ORIGIN.href === value.APP_ORIGIN.origin + '/' &&
        (value.APP_ENV === 'local'
          ? ['localhost', '127.0.0.1', '[::1]'].includes(value.APP_ORIGIN.hostname) &&
            ['http:', 'https:'].includes(value.APP_ORIGIN.protocol)
          : value.APP_ORIGIN.protocol === 'https:'),
      { message: 'APP_ORIGIN must be a loopback origin for local development and an HTTPS origin elsewhere.' },
    )
    .transform((value) => ({ ...value, APP_ORIGIN: value.APP_ORIGIN.origin })),
);
