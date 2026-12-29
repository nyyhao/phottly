import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import './dom-polyfills';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/mosh/accordion';
import { Avatar, AvatarGroup } from '@/components/mosh/avatar';
import { Card } from '@/components/mosh/card';
import { EmptyState } from '@/components/mosh/empty-state';
import { MediaTile } from '@/components/mosh/media-tile';
import { Separator } from '@/components/mosh/separator';
import { Stat } from '@/components/mosh/stat';
import { Table, TableHead, TableHeader, TableRow } from '@/components/mosh/table';
describe('Card', () => {
  it('asChild renders the single child element as the card', () => {
    render(
      <Card asChild>
        <a href="/plans">Plans</a>
      </Card>,
    );
    const link = screen.getByRole('link', { name: 'Plans' });
    expect(link).toHaveAttribute('data-slot', 'card');
  });
});
describe('MediaTile', () => {
  it('playback="hover" shows the first frame and plays only under a mouse', () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
    const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    const { container } = render(<MediaTile video="/clip.mp4" playback="hover" alt="Clip" />);
    const tile = container.querySelector<HTMLElement>('[data-slot="media-tile"]')!;
    const video = container.querySelector('video')!;
    expect(video.getAttribute('src')).toBe('/clip.mp4#t=0.1');
    expect(video).toHaveAttribute('preload', 'metadata');
    expect(play).not.toHaveBeenCalled();
    fireEvent.pointerEnter(tile, { pointerType: 'touch' });
    expect(play).not.toHaveBeenCalled();
    fireEvent.pointerEnter(tile, { pointerType: 'mouse' });
    expect(play).toHaveBeenCalledTimes(1);
    fireEvent.pointerLeave(tile, { pointerType: 'mouse' });
    expect(pause).toHaveBeenCalled();
  });
  it('renders custom media and bottom slots in every state', () => {
    const { rerender } = render(
      <MediaTile
        media={<img src="/retrying.jpg" alt="" data-testid="custom" />}
        bottomStart={<span>Expires in 2 days</span>}
        alt="Custom"
      />,
    );
    expect(screen.getByTestId('custom')).toBeInTheDocument();
    expect(screen.getByText('Expires in 2 days')).toBeInTheDocument();
    rerender(<MediaTile status="loading" bottomEnd={<button type="button">Cancel</button>} alt="Custom" />);
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
  });
  it('loading status shows a status region with the generating label', () => {
    render(<MediaTile status="loading" alt="Beach day" />);
    expect(screen.getByRole('status')).toHaveTextContent('Generating');
  });
  it('saving status shows a status region with the saving label', () => {
    render(<MediaTile status="saving" alt="Beach day" />);
    expect(screen.getByRole('status')).toHaveTextContent('Saving');
  });
  it('failed status shows the retry action and calls it', async () => {
    const onRetry = vi.fn();
    const user = userEvent.setup();
    render(
      <MediaTile
        status="failed"
        alt="Beach day"
        failedAction={
          <button type="button" onClick={onRetry}>
            Retry
          </button>
        }
      />,
    );
    expect(screen.getByText(/render this one/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
  it('ready status renders the image with its alt text', () => {
    render(<MediaTile status="ready" src="/beach.jpg" alt="Beach day" />);
    expect(screen.getByRole('img', { name: 'Beach day' })).toBeInTheDocument();
  });
  it('an interactive ready tile moves the description onto the open button', async () => {
    const onOpen = vi.fn();
    const user = userEvent.setup();
    render(<MediaTile status="ready" src="/beach.jpg" alt="Beach day" onOpen={onOpen} />);
    const button = screen.getByRole('button', { name: 'Open: Beach day' });
    await user.click(button);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
describe('Table', () => {
  it('a sortable head sets aria-sort and calls onSort; a plain head has no aria-sort', async () => {
    const onSort = vi.fn();
    const user = userEvent.setup();
    render(
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead sort="asc" onSort={onSort}>
              Name
            </TableHead>
            <TableHead>Static</TableHead>
          </TableRow>
        </TableHeader>
      </Table>,
    );
    const nameHeader = screen.getByRole('columnheader', { name: /Name/ });
    expect(nameHeader).toHaveAttribute('aria-sort', 'ascending');
    expect(screen.getByRole('columnheader', { name: 'Static' })).not.toHaveAttribute('aria-sort');
    await user.click(screen.getByRole('button', { name: /Name/ }));
    expect(onSort).toHaveBeenCalledTimes(1);
  });
  it('an unsorted sortable column reports aria-sort=none', () => {
    render(
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead sort={false} onSort={() => {}}>
              Date
            </TableHead>
          </TableRow>
        </TableHeader>
      </Table>,
    );
    expect(screen.getByRole('columnheader', { name: /Date/ })).toHaveAttribute('aria-sort', 'none');
  });
});
describe('Accordion', () => {
  it('single collapsible: click opens and toggles aria-expanded, a second click closes it', async () => {
    const user = userEvent.setup();
    render(
      <Accordion type="single" collapsible>
        <AccordionItem value="a">
          <AccordionTrigger>Question A</AccordionTrigger>
          <AccordionContent>Answer A</AccordionContent>
        </AccordionItem>
        <AccordionItem value="b">
          <AccordionTrigger>Question B</AccordionTrigger>
          <AccordionContent>Answer B</AccordionContent>
        </AccordionItem>
      </Accordion>,
    );
    const triggerA = screen.getByRole('button', { name: 'Question A' });
    expect(triggerA).toHaveAttribute('aria-expanded', 'false');
    await user.click(triggerA);
    expect(triggerA).toHaveAttribute('aria-expanded', 'true');
    await user.click(triggerA);
    expect(triggerA).toHaveAttribute('aria-expanded', 'false');
  });
  it('single (non-collapsible by default): opening one item closes the previously open one', async () => {
    const user = userEvent.setup();
    render(
      <Accordion type="single">
        <AccordionItem value="a">
          <AccordionTrigger>Question A</AccordionTrigger>
          <AccordionContent>Answer A</AccordionContent>
        </AccordionItem>
        <AccordionItem value="b">
          <AccordionTrigger>Question B</AccordionTrigger>
          <AccordionContent>Answer B</AccordionContent>
        </AccordionItem>
      </Accordion>,
    );
    const triggerA = screen.getByRole('button', { name: 'Question A' });
    const triggerB = screen.getByRole('button', { name: 'Question B' });
    await user.click(triggerA);
    expect(triggerA).toHaveAttribute('aria-expanded', 'true');
    await user.click(triggerB);
    expect(triggerB).toHaveAttribute('aria-expanded', 'true');
    expect(triggerA).toHaveAttribute('aria-expanded', 'false');
  });
});
describe('Avatar', () => {
  it('falls back to initials and exposes role=img named after the person', () => {
    render(<Avatar name="Jordan Lee" />);
    const avatar = screen.getByRole('img', { name: 'Jordan Lee' });
    expect(avatar).toHaveTextContent('JL');
  });
  it('falls back to initials when the photo fails to load', () => {
    render(<Avatar name="Jordan Lee" src="/broken.jpg" />);
    const avatar = screen.getByRole('img', { name: 'Jordan Lee' });
    const img = avatar.querySelector('img') as HTMLImageElement;
    expect(img).toBeInTheDocument();
    fireEvent.error(img);
    expect(avatar.querySelector('img')).not.toBeInTheDocument();
    expect(avatar).toHaveTextContent('JL');
  });
});
describe('AvatarGroup', () => {
  it('shows a +N overflow badge past max', () => {
    render(
      <AvatarGroup max={2}>
        <Avatar name="A One" />
        <Avatar name="B Two" />
        <Avatar name="C Three" />
        <Avatar name="D Four" />
      </AvatarGroup>,
    );
    expect(screen.getByText('+2')).toBeInTheDocument();
    expect(screen.getAllByRole('img')).toHaveLength(3);
  });
});
describe('Stat', () => {
  it('renders the label, value, unit and a delta badge', () => {
    render(<Stat label="Credits left" value={128} unit="cr" delta={{ value: '+12', direction: 'up' }} />);
    expect(screen.getByText('Credits left')).toBeInTheDocument();
    expect(screen.getByText('128')).toBeInTheDocument();
    expect(screen.getByText('cr')).toBeInTheDocument();
    expect(screen.getByText('+12')).toBeInTheDocument();
  });
});
describe('EmptyState', () => {
  it('renders the title, description and actions', () => {
    render(
      <EmptyState
        title="No influencers yet"
        description="Create your first one to get started."
        actions={<button type="button">Create one</button>}
      />,
    );
    expect(screen.getByText('No influencers yet')).toBeInTheDocument();
    expect(screen.getByText('Create your first one to get started.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create one' })).toBeInTheDocument();
  });
});
describe('Separator', () => {
  it('is decorative (role=none) by default', () => {
    const { container } = render(<Separator />);
    expect(container.querySelector('[data-slot="separator"]')).toHaveAttribute('role', 'none');
  });
  it('exposes role=separator with aria-orientation when not decorative', () => {
    render(<Separator decorative={false} orientation="vertical" />);
    expect(screen.getByRole('separator')).toHaveAttribute('aria-orientation', 'vertical');
  });
});
