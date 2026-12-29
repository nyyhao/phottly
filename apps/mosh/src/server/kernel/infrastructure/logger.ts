import type { LogFields, Logger } from '../application/ports';
type Level = 'debug' | 'info' | 'warn' | 'error';
const LEVEL_ORDER: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };
const sensitive =
  /(?:password|secret|credential|authorization|cookie|signature|token|key|prompt|payload|body|email|address|headers?|query|parameters?|params|message|stack|detail|cause|input|output|url|reason|data|bytes|content|text|session)/i;
const mask = '[redacted]';
function scrub(value: string) {
  return value
    .slice(0, 1024)
    .replace(/(?:https?|postgres(?:ql)?|s3):\/\/\S+|data:[^\s]+/gi, mask)
    .replace(/\b(?:Bearer|Basic|Key)\s+\S+/gi, mask)
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, mask)
    .replace(/[\w+/=-]{44,}/g, mask);
}
function safeField(value: unknown, depth: number): unknown {
  if (depth > 4) return mask;
  if (value instanceof Error) {
    const code =
      'code' in value && typeof value.code === 'string' && /^[a-z0-9._-]{1,72}$/i.test(value.code)
        ? value.code
        : undefined;
    return { name: scrub(value.name), code };
  }
  if (typeof value === 'bigint') return value.toString();
  if (typeof value === 'string') return scrub(value);
  if (typeof value !== 'object' || !value) return value;
  if (value instanceof Date) return value.toISOString();
  if (ArrayBuffer.isView(value) || value instanceof URL) return mask;
  if (Array.isArray(value)) return value.slice(0, 60).map((item) => safeField(item, depth + 1));
  return Object.fromEntries(
    Object.entries(value)
      .slice(0, 64)
      .map(([key, item]) => [key, sensitive.test(key) ? mask : safeField(item, depth + 1)]),
  );
}
export function createLogger(options: { level: Level; bindings?: LogFields }): Logger {
  const minimum = LEVEL_ORDER[options.level];
  const bindings = options.bindings ?? {};
  const write = (level: Level, message: string, fields?: LogFields) => {
    if (LEVEL_ORDER[level] < minimum) return;
    const metadata = safeField({ ...bindings, ...fields }, 0) as LogFields;
    const line = JSON.stringify({ ...metadata, time: new Date().toISOString(), level, message: scrub(message) });
    const stream = level === 'error' || level === 'warn' ? process.stderr : process.stdout;
    stream.write(`${line}\n`);
  };
  return {
    debug: (message, fields) => write('debug', message, fields),
    info: (message, fields) => write('info', message, fields),
    warn: (message, fields) => write('warn', message, fields),
    error: (message, fields) => write('error', message, fields),
    child: (fields) => createLogger({ level: options.level, bindings: { ...bindings, ...fields } }),
  };
}
