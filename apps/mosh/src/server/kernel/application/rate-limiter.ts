export type RateLimitOptions = {
  readonly limit: number;
  readonly windowSeconds: number;
};
export type RateLimitDecision = {
  readonly allowed: boolean;
  readonly retryAfterSeconds: number;
};
export interface RateLimiter {
  consume(bucket: string, key: string, options: RateLimitOptions): Promise<RateLimitDecision>;
}
