import { it, expect, vi } from 'vitest';
import { createLogger } from './logger';
it('limits diagnostics to useful metadata and hides private fields and service errors', () => {
  const write = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
  try {
    const logger = createLogger({ level: 'warn' }).child({ token: 'example-session', component: 'worker' });
    const error = Object.assign(new Error('debug-only provider response'), { code: 'generation.failed' });
    const metadata: Record<string, unknown> = {
      prompt: 'customer input',
      headers: { authorization: 'Bearer example' },
      image: Buffer.from('invalid'),
    };
    metadata.self = metadata;
    logger.error('Cannot fetch https://example.org/private?signature=example', {
      metadata,
      error,
      extra: { apiKey: 'example-private', owner: 'test@example.org' },
      count: 3n,
    });
    const line = String(write.mock.calls[0]?.[0]);
    expect(JSON.parse(line)).toMatchObject({
      level: 'error',
      component: 'worker',
      count: '3',
      error: { code: 'generation.failed' },
    });
    expect(line).not.toMatch(/customer input|debug-only|example|Bearer|private/);
  } finally {
    write.mockRestore();
  }
});
