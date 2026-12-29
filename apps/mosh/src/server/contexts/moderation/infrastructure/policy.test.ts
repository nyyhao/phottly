import { expect, it, vi } from 'vitest';
import { createPolicy } from './policy';
const endpoint = 'https://policy.example.org/check';
it('makes no network requests when a host has not configured a policy', async () => {
  const request = vi.fn();
  const { textClassifier, imageClassifier } = createPolicy({}, request);
  expect(await textClassifier.classifyText('a tree')).toEqual({ flagged: false, violation: null });
  await imageClassifier.classifyImage({ url: 'https://example.org/image' }, { mode: 'output' });
  expect(request).not.toHaveBeenCalled();
});
it('sends only the submitted content and rejects a declined upload', async () => {
  const request = vi.fn().mockResolvedValue(Response.json({ allow: false }));
  const { imageClassifier } = createPolicy({ PHOTTLY_MODERATION_URL: endpoint }, request);
  const result = await imageClassifier.classifyImage(
    { bytes: new Uint8Array([0]), contentType: 'image/png' },
    { mode: 'input' },
  );
  expect(request).toHaveBeenCalledWith(
    endpoint,
    expect.objectContaining({
      redirect: 'error',
      body: JSON.stringify({ kind: 'image', mode: 'input', data: 'AA==', contentType: 'image/png' }),
    }),
  );
  expect(result.violation?.category).toBe('host-policy');
});
it('applies the policy to signed output URLs', async () => {
  const request = vi.fn().mockResolvedValue(Response.json({ allow: true }));
  const { imageClassifier } = createPolicy({ PHOTTLY_MODERATION_URL: endpoint }, request);
  expect(
    (await imageClassifier.classifyImage({ url: 'https://example.org/image' }, { mode: 'output' })).flagged,
  ).toBe(false);
});
it.each([Response.json({ allow: 'yes' }), new Response('', { status: 500 }), new Response('invalid')])(
  'fails closed on a malformed or unsuccessful response',
  async (response) => {
    const policy = createPolicy({ PHOTTLY_MODERATION_URL: endpoint }, async () => response);
    await expect(policy.textClassifier.classifyText('a tree')).rejects.toMatchObject({
      code: 'moderation.classifier_unavailable',
    });
  },
);
