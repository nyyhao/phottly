import { z } from 'zod';
const PLATFORMS = ['ios', 'android'] as const;
export const platformSchema = z.enum(PLATFORMS);
export const registerPushTokenRequest = z.object({
  token: z.string().min(1),
  platform: platformSchema,
  deviceName: z.string().nullable(),
});
export type RegisterPushTokenRequest = z.infer<typeof registerPushTokenRequest>;
export const unregisterPushTokensQuery = z.object({
  tokens: z
    .string()
    .min(1)
    .optional()
    .transform((value) =>
      value === undefined
        ? undefined
        : value
            .split(',')
            .map((token) => token.trim())
            .filter(Boolean),
    ),
});
export type UnregisterPushTokensQuery = z.infer<typeof unregisterPushTokensQuery>;
export const setPushPreferenceRequest = z.object({ runFinished: z.boolean() });
export type SetPushPreferenceRequest = z.infer<typeof setPushPreferenceRequest>;
