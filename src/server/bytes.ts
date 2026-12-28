import { StudioError } from './errors';

// Enforce the limit while streaming, even when the sender omits Content-Length.
export async function readBytesWithCap(source: Request | Response, limit: number) {
  const reader = source.body?.getReader();
  if (!reader) throw new StudioError(400, 'Empty request or response.');
  const chunks: Buffer[] = [];
  let total = 0;
  try {
    if (Number(source.headers.get('content-length')) > limit) throw tooLarge();
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) throw tooLarge();
      chunks.push(Buffer.from(value.buffer, value.byteOffset, value.byteLength));
    }
    return Buffer.concat(chunks, total);
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
}
function tooLarge() {
  return new StudioError(413, 'This file is too large.');
}

export async function jsonBody(request: Request) {
  const bytes = await readBytesWithCap(request, 32 * 1024);
  try {
    return JSON.parse(bytes.toString()) as unknown;
  } catch {
    throw new StudioError(400, 'Expected a JSON request.');
  }
}
