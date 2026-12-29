export const RATE_LIMITS = {
  'generation-start': { limit: 30, windowSeconds: 60 },
  quotes: { limit: 120, windowSeconds: 60 },
  uploads: { limit: 60, windowSeconds: 60 },
  reports: { limit: 15, windowSeconds: 600 },
  auth: { limit: 30, windowSeconds: 60 },
} as const satisfies Record<
  string,
  {
    readonly limit: number;
    readonly windowSeconds: number;
  }
>;
export type RateLimitBucket = keyof typeof RATE_LIMITS;
