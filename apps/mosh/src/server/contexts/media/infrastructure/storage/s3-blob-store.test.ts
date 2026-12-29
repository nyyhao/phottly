import { Readable } from 'node:stream';
import {
  DeleteObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
} from '@aws-sdk/client-s3';
import { describe, expect, it, vi } from 'vitest';
import { createS3BlobStore } from './s3-blob-store';
function testClient(): S3Client {
  return new S3Client({
    region: 'auto',
    endpoint: 'https://test.example.r2.cloudflarestorage.com',
    credentials: { accessKeyId: 'test-access-key', secretAccessKey: 'test-secret-key' },
  });
}
function notFound(): S3ServiceException {
  const error = new S3ServiceException({
    name: 'NotFound',
    $fault: 'client',
    $metadata: { httpStatusCode: 404 },
  });
  return error;
}
describe('createS3BlobStore', () => {
  it('puts an object with its content type', async () => {
    const client = testClient();
    const send = vi.fn().mockResolvedValue({});
    client.send = send;
    const store = createS3BlobStore(client, 'phottly-test');
    await store.put('assets/u1/a1.png', new Uint8Array([1, 2, 3]), 'image/png');
    expect(send).toHaveBeenCalledTimes(1);
    const command = send.mock.calls[0]![0] as PutObjectCommand;
    expect(command).toBeInstanceOf(PutObjectCommand);
    expect(command.input).toMatchObject({
      Bucket: 'phottly-test',
      Key: 'assets/u1/a1.png',
      ContentType: 'image/png',
    });
  });
  it('reads an object as bytes', async () => {
    const client = testClient();
    client.send = vi.fn().mockResolvedValue({
      Body: sdkStreamOf(Buffer.from('hello')),
      ContentType: 'text/plain',
    });
    const store = createS3BlobStore(client, 'phottly-test');
    expect(await store.getBytes('assets/u1/a1.png')).toEqual(new Uint8Array(Buffer.from('hello')));
  });
  it('reads an object as a stream', async () => {
    const client = testClient();
    const readable = Readable.from(Buffer.from('hello'));
    client.send = vi.fn().mockResolvedValue({ Body: readable });
    const store = createS3BlobStore(client, 'phottly-test');
    const stream = await store.getStream('assets/u1/a1.png');
    expect(stream).toBe(readable);
  });
  it('throws when a get returns no body', async () => {
    const client = testClient();
    client.send = vi.fn().mockResolvedValue({ Body: undefined });
    const store = createS3BlobStore(client, 'phottly-test');
    await expect(store.getBytes('assets/u1/a1.png')).rejects.toThrow(/no body/);
  });
  it('deletes an object', async () => {
    const client = testClient();
    const send = vi.fn().mockResolvedValue({});
    client.send = send;
    const store = createS3BlobStore(client, 'phottly-test');
    await store.delete('assets/u1/a1.png');
    const command = send.mock.calls[0]![0] as DeleteObjectCommand;
    expect(command).toBeInstanceOf(DeleteObjectCommand);
    expect(command.input).toMatchObject({ Bucket: 'phottly-test', Key: 'assets/u1/a1.png' });
  });
  it('signs a GET url with the requested TTL', async () => {
    const client = testClient();
    client.send = vi.fn();
    const store = createS3BlobStore(client, 'phottly-test');
    const url = await store.presignGet('assets/u1/a1.png', 600);
    expect(url).toContain('assets/u1/a1.png');
    expect(url).toContain('X-Amz-Expires=600');
  });
  it('signs the same url for the same signing date, carrying the response Cache-Control', async () => {
    const client = testClient();
    client.send = vi.fn();
    const store = createS3BlobStore(client, 'phottly-test');
    const options = {
      signedAt: new Date('2026-09-16T12:00:00Z'),
      cacheControl: 'private, max-age=7200, immutable',
    };
    const first = await store.presignGet('assets/u1/a1.png', 7200, options);
    const second = await store.presignGet('assets/u1/a1.png', 7200, options);
    expect(first).toBe(second);
    expect(first).toContain('X-Amz-Date=20260916T120000Z');
    expect(new URL(first).searchParams.get('response-cache-control')).toBe('private, max-age=7200, immutable');
  });
  it('heads an existing object', async () => {
    const client = testClient();
    client.send = vi.fn().mockImplementation(async (command: unknown) => {
      expect(command).toBeInstanceOf(HeadObjectCommand);
      return { ContentType: 'image/png', ContentLength: 42 };
    });
    const store = createS3BlobStore(client, 'phottly-test');
    expect(await store.head('assets/u1/a1.png')).toEqual({ contentType: 'image/png', sizeBytes: 42 });
  });
  it('returns null when heading a missing object', async () => {
    const client = testClient();
    client.send = vi.fn().mockRejectedValue(notFound());
    const store = createS3BlobStore(client, 'phottly-test');
    expect(await store.head('assets/u1/a1.png')).toBeNull();
  });
  it('rethrows a head failure that is not "not found"', async () => {
    const client = testClient();
    client.send = vi.fn().mockRejectedValue(new Error('network blip'));
    const store = createS3BlobStore(client, 'phottly-test');
    await expect(store.head('assets/u1/a1.png')).rejects.toThrow('network blip');
  });
});
function sdkStreamOf(buffer: Buffer): {
  transformToByteArray(): Promise<Uint8Array>;
} {
  return { transformToByteArray: async () => new Uint8Array(buffer) };
}
