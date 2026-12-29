import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { burst } from '@/components/mosh/burst';
import { Dialog, DialogContent, DialogTitle } from '@/components/mosh/dialog';
import { Doodle } from '@/components/mosh/doodle';
import { Circled } from '@/components/mosh/marks';
import { Marquee } from '@/components/mosh/marquee';
import { MediaTile } from '@/components/mosh/media-tile';
import { Rail, RailItem } from '@/components/mosh/rail';
import { Reveal } from '@/components/mosh/reveal';
import { SectionRail } from '@/components/mosh/section-rail';
import { Sheet, SheetContent, SheetTitle } from '@/components/mosh/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/mosh/tabs';
import { Textarea } from '@/components/mosh/textarea';
import { toast, Toaster } from '@/components/mosh/toast';
for (const api of ['matchMedia', 'ResizeObserver', 'IntersectionObserver']) vi.stubGlobal(api, undefined);
afterAll(() => vi.unstubAllGlobals());
describe('kit in a bare browser environment', () => {
  it('confirms the environment really lacks the APIs', () => {
    expect(typeof window.matchMedia).toBe('undefined');
    expect(typeof globalThis.ResizeObserver).toBe('undefined');
    expect(typeof globalThis.IntersectionObserver).toBe('undefined');
  });
  it('renders a Sheet that picks its side from a media query', () => {
    render(
      <Sheet open>
        <SheetContent side="auto">
          <SheetTitle>Filters</SheetTitle>
        </SheetContent>
      </Sheet>,
    );
    expect(screen.getByRole('dialog', { name: 'Filters' })).toBeInTheDocument();
  });
  it('renders a Dialog that becomes a sheet on phones', () => {
    render(
      <Dialog open>
        <DialogContent>
          <DialogTitle>Buy credits</DialogTitle>
        </DialogContent>
      </Dialog>,
    );
    expect(screen.getByRole('dialog', { name: 'Buy credits' })).toBeInTheDocument();
  });
  it('renders media, motion and measuring components', () => {
    render(
      <>
        <MediaTile src="/photo.jpg" video="/clip.mp4" alt="Beach shoot" />
        <MediaTile status="loading" alt="Rendering" />
        <Doodle kind="circle" draw />
        <Circled draw>UI</Circled>
        <Marquee>
          <span>Scene</span>
        </Marquee>
        <Reveal>
          <p>Seen without an observer</p>
        </Reveal>
        <Rail aria-label="Scenes">
          <RailItem>One</RailItem>
          <RailItem>Two</RailItem>
        </Rail>
        <Textarea
          aria-label="Prompt"
          minRows={2}
          maxRows={6}
          maxLength={400}
          showCount
          defaultValue="A rooftop at night"
        />
        <SectionRail sections={[{ id: 'one', label: 'One' }]} />
      </>,
    );
    expect(screen.getByText('Seen without an observer')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Prompt' })).toHaveValue('A rooftop at night');
  });
  it('switches tabs and shows toasts', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Tabs defaultValue="photos">
          <TabsList aria-label="Library">
            <TabsTrigger value="photos">Photos</TabsTrigger>
            <TabsTrigger value="videos">Videos</TabsTrigger>
          </TabsList>
          <TabsContent value="photos">All photos</TabsContent>
          <TabsContent value="videos">All videos</TabsContent>
        </Tabs>
        <Toaster />
      </>,
    );
    await user.click(screen.getByRole('tab', { name: 'Videos' }));
    expect(screen.getByText('All videos')).toBeInTheDocument();
    act(() => {
      toast.success('Saved to your library');
    });
    expect((await screen.findAllByText('Saved to your library')).length).toBeGreaterThan(0);
  });
  it('skips a burst instead of throwing', () => {
    expect(() => burst({ x: 10, y: 10 })).not.toThrow();
  });
});
