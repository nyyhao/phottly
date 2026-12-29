import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import '../mosh/__tests__/dom-polyfills';
import { RefImagePicker, type UploadedRef } from './RefImagePicker';
const api = { uploads: 0 };
const ensureConsent = vi.fn(async () => true);
vi.mock('@/providers/AiConsentContext', () => ({ useAiConsent: () => ({ ensureConsent }) }));
vi.mock('@/features/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/api')>();
  return {
    ...actual,
    apiClient: {
      request: async () => ({ id: `asset-${++api.uploads}` }),
    },
  };
});
function ref(assetId: string): UploadedRef {
  return { assetId, url: `/u/${assetId}`, thumbnailUrl: `/t/${assetId}` };
}
function imageFile(name: string) {
  return new File(['pixels'], name, { type: 'image/png' });
}
function fileInput(): HTMLInputElement {
  const input = document.querySelector('input[type="file"]');
  if (!(input instanceof HTMLInputElement)) throw new Error('no file input rendered');
  return input;
}
describe('RefImagePicker compact, maxImages > 1', () => {
  it('renders one fixed-width pill reading "Add" and opens an add prompt', async () => {
    const user = userEvent.setup();
    render(<RefImagePicker refs={[]} onChange={vi.fn()} maxImages={8} compact label="Refs" />);
    const trigger = screen.getByRole('button', { name: 'Refs: 0 of 8 added' });
    expect(trigger).toHaveTextContent('Add');
    expect(trigger.className).toContain('w-[140px]');
    await user.click(trigger);
    expect(await screen.findByText('Add photos')).toBeInTheDocument();
    expect(screen.getByText(/Up to 8/)).toBeInTheDocument();
  });
  it('keeps thumbnails out of the composer row — the pill shows the count, the popover the grid', async () => {
    const user = userEvent.setup();
    const refs = [ref('a'), ref('b'), ref('c')];
    render(<RefImagePicker refs={refs} onChange={vi.fn()} maxImages={8} compact label="Refs" />);
    const trigger = screen.getByRole('button', { name: 'Refs: 3 of 8 added' });
    expect(trigger).toHaveTextContent('3 of 8');
    expect(screen.queryByRole('button', { name: 'Remove reference image' })).toBeNull();
    await user.click(trigger);
    expect(await screen.findAllByRole('button', { name: 'Remove reference image' })).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Add reference image' })).toBeInTheDocument();
  });
  it('removes a ref from the popover grid', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<RefImagePicker refs={[ref('a'), ref('b')]} onChange={onChange} maxImages={8} compact />);
    await user.click(screen.getByRole('button', { name: /2 of 8 added/ }));
    const [first] = await screen.findAllByRole('button', { name: 'Remove reference image' });
    await user.click(first);
    expect(onChange).toHaveBeenCalledWith([ref('b')]);
  });
  it('hides the add tile at the cap', async () => {
    const user = userEvent.setup();
    const refs = Array.from({ length: 8 }, (_, i) => ref(`r${i}`));
    render(<RefImagePicker refs={refs} onChange={vi.fn()} maxImages={8} compact />);
    const trigger = screen.getByRole('button', { name: /8 of 8 added/ });
    expect(trigger).toHaveTextContent('8 of 8');
    await user.click(trigger);
    await screen.findAllByRole('button', { name: 'Remove reference image' });
    expect(screen.queryByRole('button', { name: 'Add reference image' })).toBeNull();
  });
  it('uploads picked files into refs, capped at maxImages', async () => {
    const onChange = vi.fn();
    render(<RefImagePicker refs={[ref('a')]} onChange={onChange} maxImages={3} compact />);
    fireEvent.change(fileInput(), {
      target: { files: [imageFile('x.png'), imageFile('y.png'), imageFile('z.png')] },
    });
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(onChange).toHaveBeenCalledWith([
      ref('a'),
      {
        assetId: 'asset-1',
        url: '/api/v1/assets/asset-1/content?variant=original',
        thumbnailUrl: '/api/v1/assets/asset-1/content?variant=thumbnail',
      },
      {
        assetId: 'asset-2',
        url: '/api/v1/assets/asset-2/content?variant=original',
        thumbnailUrl: '/api/v1/assets/asset-2/content?variant=thumbnail',
      },
    ]);
  });
});
describe('RefImagePicker compact, maxImages = 1', () => {
  it('stays an inline slot — no pill, no popover', async () => {
    const user = userEvent.setup();
    render(<RefImagePicker refs={[]} onChange={vi.fn()} maxImages={1} compact label="Start frame" />);
    const add = screen.getByRole('button', { name: 'Start frame' });
    expect(screen.queryByRole('button', { name: /of 1 added/ })).toBeNull();
    await user.click(add);
    expect(screen.queryByText('Add photos')).toBeNull();
  });
  it('renders the single thumb inline with a remove button', () => {
    render(<RefImagePicker refs={[ref('a')]} onChange={vi.fn()} maxImages={1} compact />);
    expect(screen.getByRole('button', { name: 'Remove reference image' })).toBeInTheDocument();
  });
});
describe('RefImagePicker default', () => {
  it('renders the dropzone surface while under the cap', () => {
    render(<RefImagePicker refs={[]} onChange={vi.fn()} maxImages={4} />);
    expect(screen.getByText('Drop a photo here')).toBeInTheDocument();
  });
});

it('keeps reference images on device when consent is declined', async () => {
  const change = vi.fn();
  const before = api.uploads;
  ensureConsent.mockResolvedValueOnce(false);
  render(<RefImagePicker refs={[]} onChange={change} maxImages={4} />);
  fireEvent.change(fileInput(), { target: { files: [imageFile('sample.png')] } });
  await waitFor(() => expect(ensureConsent).toHaveBeenCalled());
  expect(api.uploads).toBe(before);
  expect(change).not.toHaveBeenCalled();
});
