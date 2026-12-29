import { z } from 'zod';
export const healthCheckStatus = z.enum(['healthy', 'unreachable']);
export const healthResponse = z.object({
  status: z.enum(['healthy', 'degraded']),
  timestamp: z.iso.datetime({ offset: true }),
  checks: z.object({ database: healthCheckStatus, queue: healthCheckStatus }),
});
export type HealthResponse = z.infer<typeof healthResponse>;
