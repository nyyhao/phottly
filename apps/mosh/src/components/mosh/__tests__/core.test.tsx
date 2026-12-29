import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import './dom-polyfills';
import { triggerIntersection } from './dom-polyfills';
import { Badge } from '@/components/mosh/badge';
import { Button } from '@/components/mosh/button';
import { Doodle } from '@/components/mosh/doodle';
import { IconButton } from '@/components/mosh/icon-button';
import { Kbd, KbdGroup } from '@/components/mosh/kbd';
import { Logo } from '@/components/mosh/logo';
import { Highlight, Note, Strike } from '@/components/mosh/marks';
import { Spinner } from '@/components/mosh/spinner';
import { Sticker } from '@/components/mosh/sticker';
describe('Button', () => {
  it('keeps a label split by JSX expressions in one text run', () => {
    const credits = 5;
    render(
      <Button>
        <svg data-testid="icon" />
        Claim +{credits} credits
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Claim +5 credits' });
    const labels = button.querySelectorAll(':scope > span.truncate');
    expect(labels).toHaveLength(1);
    expect(labels[0]).toHaveTextContent('Claim +5 credits');
  });
  it('renders type=button by default', () => {
    render(<Button>Create your AI influencer</Button>);
    expect(screen.getByRole('button', { name: 'Create your AI influencer' })).toHaveAttribute('type', 'button');
  });
  it('loading sets aria-busy, keeps the button enabled, and swallows onClick', async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(
      <Button loading onClick={onClick}>
        Generate
      </Button>,
    );
    const btn = screen.getByRole('button', { name: 'Generate' });
    expect(btn).not.toBeDisabled();
    expect(btn).toHaveAttribute('aria-busy', 'true');
    await user.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });
  it('asChild renders the child element with the button data attributes', () => {
    render(
      <Button asChild variant="secondary">
        <a href="/studio">Open studio</a>
      </Button>,
    );
    const link = screen.getByRole('link', { name: 'Open studio' });
    expect(link.tagName).toBe('A');
    expect(link).toHaveAttribute('data-slot', 'button');
    expect(link).toHaveAttribute('data-variant', 'secondary');
    expect(link).not.toHaveAttribute('type');
    expect(link).not.toHaveAttribute('disabled');
  });
  it('renders a trailing tag pill', () => {
    render(<Button tag="15 cr">Generate 6 photos</Button>);
    const tag = screen.getByText('15 cr');
    expect(tag.closest('[data-slot="button-tag"]')).toBeInTheDocument();
  });
});
describe('IconButton', () => {
  it('renders with its required aria-label as the accessible name', () => {
    render(
      <IconButton aria-label="Close">
        <svg aria-hidden />
      </IconButton>,
    );
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
  });
  it('passes aria-pressed through for toggle usage', () => {
    render(
      <IconButton aria-label="Bold" aria-pressed>
        <svg aria-hidden />
      </IconButton>,
    );
    expect(screen.getByRole('button', { name: 'Bold' })).toHaveAttribute('aria-pressed', 'true');
  });
});
describe('Badge', () => {
  it('renders a decorative dot before the label when dot is set', () => {
    const { container, rerender } = render(<Badge>Plain</Badge>);
    expect(container.querySelector('[aria-hidden="true"]')).not.toBeInTheDocument();
    rerender(<Badge dot>Live</Badge>);
    expect(container.querySelector('[aria-hidden="true"]')).toBeInTheDocument();
    expect(screen.getByText('Live')).toBeInTheDocument();
  });
});
describe('Sticker', () => {
  it('sets --mosh-rot from the rotate prop, defaulting to -4deg', () => {
    const { container, rerender } = render(<Sticker>New</Sticker>);
    const sticker = container.querySelector('[data-slot="sticker"]') as HTMLElement;
    expect(sticker.style.getPropertyValue('--mosh-rot')).toBe('-4deg');
    rerender(<Sticker rotate={12}>New</Sticker>);
    expect(sticker.style.getPropertyValue('--mosh-rot')).toBe('12deg');
  });
});
describe('Spinner', () => {
  it('with a label is a named status region', () => {
    render(<Spinner label="Loading" />);
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
  });
  it('without a label is aria-hidden', () => {
    const { container } = render(<Spinner />);
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
describe('Kbd', () => {
  it('renders a <kbd> per key inside a KbdGroup', () => {
    render(
      <KbdGroup>
        <Kbd>⌘</Kbd>
        <Kbd>K</Kbd>
      </KbdGroup>,
    );
    expect(screen.getByText('⌘').tagName).toBe('KBD');
    expect(screen.getByText('K').tagName).toBe('KBD');
  });
});
describe('Doodle', () => {
  it('is decorative (aria-hidden, no role) without a title', () => {
    const { container } = render(<Doodle kind="star" />);
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).not.toHaveAttribute('role');
  });
  it('with a title becomes a named image', () => {
    render(<Doodle kind="heart" title="Favorited" />);
    expect(screen.getByRole('img', { name: 'Favorited' })).toBeInTheDocument();
  });
  it('draw="mount" arms immediately and switches to "on" once the draw timer fires', async () => {
    const { container } = render(<Doodle kind="check" draw="mount" />);
    const svg = container.querySelector('svg') as SVGSVGElement;
    expect(svg).toHaveAttribute('data-draw', 'armed');
    await waitFor(() => expect(svg).toHaveAttribute('data-draw', 'on'));
  });
  it('draw=true stays armed until it scrolls into view, then switches to "on"', async () => {
    const { container } = render(<Doodle kind="arrow" draw />);
    const svg = container.querySelector('svg') as SVGSVGElement;
    expect(svg).toHaveAttribute('data-draw', 'armed');
    act(() => triggerIntersection(svg, true));
    await waitFor(() => expect(svg).toHaveAttribute('data-draw', 'on'));
  });
});
describe('marks', () => {
  it('Highlight and Strike arm on mount and switch to "on" once in view when draw is set', () => {
    const { container } = render(
      <p>
        <Highlight draw>golden hour</Highlight> <Strike draw>free</Strike>
      </p>,
    );
    const highlight = container.querySelector('[data-slot="highlight"]') as HTMLElement;
    const strike = container.querySelector('[data-slot="strike"]') as HTMLElement;
    expect(highlight).toHaveAttribute('data-draw', 'armed');
    expect(strike).toHaveAttribute('data-draw', 'armed');
    act(() => triggerIntersection(highlight, true));
    expect(highlight).toHaveAttribute('data-draw', 'on');
    expect(strike).toHaveAttribute('data-draw', 'armed');
  });
  it('without draw, marks render with no data-draw state', () => {
    const { container } = render(<Highlight>plain</Highlight>);
    expect(container.querySelector('[data-slot="highlight"]')).not.toHaveAttribute('data-draw');
  });
  it('Note renders its text', () => {
    render(<Note>Actual footage, not stock.</Note>);
    expect(screen.getByText('Actual footage, not stock.')).toBeInTheDocument();
  });
});
describe('Logo', () => {
  it('exposes "Phottly" as sr-only text for screen readers', () => {
    render(<Logo />);
    expect(screen.getByText('Phottly')).toBeInTheDocument();
  });
});
