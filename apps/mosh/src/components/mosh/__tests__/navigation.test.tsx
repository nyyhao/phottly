import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import './dom-polyfills';
import { Alert } from '@/components/mosh/alert';
import { Breadcrumbs } from '@/components/mosh/breadcrumbs';
import { NavGroup, NavItem, NavList } from '@/components/mosh/nav-list';
import { Pagination, usePaginationRange } from '@/components/mosh/pagination';
import { Progress, ProgressRing } from '@/components/mosh/progress';
import { SectionRail } from '@/components/mosh/section-rail';
import { Skeleton } from '@/components/mosh/skeleton';
import { Step, Steps } from '@/components/mosh/steps';
import { TabBar, TabBarAction, TabBarItem } from '@/components/mosh/tab-bar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/mosh/tabs';
describe('Tabs', () => {
  it('arrow keys move focus and automatically activate the newly focused tab', async () => {
    const onValueChange = vi.fn();
    const user = userEvent.setup();
    render(
      <Tabs defaultValue="a" onValueChange={onValueChange}>
        <TabsList>
          <TabsTrigger value="a">A</TabsTrigger>
          <TabsTrigger value="b">B</TabsTrigger>
        </TabsList>
        <TabsContent value="a">Panel A</TabsContent>
        <TabsContent value="b">Panel B</TabsContent>
      </Tabs>,
    );
    const tabA = screen.getByRole('tab', { name: 'A' });
    const tabB = screen.getByRole('tab', { name: 'B' });
    expect(tabA).toHaveAttribute('aria-selected', 'true');
    act(() => tabA.focus());
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(tabB).toHaveFocus());
    await waitFor(() => expect(tabB).toHaveAttribute('aria-selected', 'true'));
    expect(onValueChange).toHaveBeenCalledWith('b');
    expect(screen.getByText('Panel B')).toBeInTheDocument();
  });
});
describe('Breadcrumbs', () => {
  it('marks the last entry as the current page; earlier ones are links', () => {
    render(
      <Breadcrumbs
        items={[
          { label: 'Assets', href: '/assets' },
          { label: 'Beach day', href: '/assets/1' },
          { label: 'Photo 4' },
        ]}
      />,
    );
    expect(screen.getByText('Photo 4')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Assets' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Beach day' })).toBeInTheDocument();
  });
});
describe('Pagination', () => {
  it('marks the current page with aria-current and disables prev/next at the ends', async () => {
    const onPageChange = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(<Pagination page={1} pageCount={5} onPageChange={onPageChange} />);
    expect(screen.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page');
    const prev = screen.getByText('Prev').closest('[aria-label="Previous page"]') as HTMLElement;
    expect(prev.tagName).toBe('SPAN');
    expect(prev).toHaveAttribute('aria-disabled', 'true');
    await user.click(screen.getByRole('button', { name: /Next/ }));
    expect(onPageChange).toHaveBeenCalledWith(2);
    rerender(<Pagination page={5} pageCount={5} onPageChange={onPageChange} />);
    expect(screen.getByRole('button', { name: 'Page 5' })).toHaveAttribute('aria-current', 'page');
    const next = screen.getByText('Next').closest('[aria-label="Next page"]') as HTMLElement;
    expect(next.tagName).toBe('SPAN');
    expect(next).toHaveAttribute('aria-disabled', 'true');
  });
  it('renders nothing for a single page', () => {
    const { container } = render(<Pagination page={1} pageCount={1} />);
    expect(container).toBeEmptyDOMElement();
  });
});
describe('usePaginationRange', () => {
  it('returns every page when they all fit with no folding needed', () => {
    expect(usePaginationRange({ page: 1, pageCount: 5 })).toEqual([1, 2, 3, 4, 5]);
  });
  it('folds both ends with ellipses when the current page is deep in a long list', () => {
    const range = usePaginationRange({ page: 10, pageCount: 20 });
    expect(range[0]).toBe(1);
    expect(range).toContain('start-ellipsis');
    expect(range).toContain(10);
    expect(range).toContain('end-ellipsis');
    expect(range[range.length - 1]).toBe(20);
  });
  it('folds only the end when the current page is near the start', () => {
    const range = usePaginationRange({ page: 2, pageCount: 20 });
    expect(range).not.toContain('start-ellipsis');
    expect(range).toContain('end-ellipsis');
    expect(range[0]).toBe(1);
    expect(range[range.length - 1]).toBe(20);
  });
  it('folds only the start when the current page is near the end', () => {
    const range = usePaginationRange({ page: 19, pageCount: 20 });
    expect(range).toContain('start-ellipsis');
    expect(range).not.toContain('end-ellipsis');
    expect(range[0]).toBe(1);
    expect(range[range.length - 1]).toBe(20);
  });
  it('is empty for a zero page count', () => {
    expect(usePaginationRange({ page: 1, pageCount: 0 })).toEqual([]);
  });
});
describe('Steps', () => {
  it('marks steps before current as complete, the current one as current, the rest upcoming', () => {
    render(
      <Steps current={1}>
        <Step title="Account" />
        <Step title="Payment" />
        <Step title="Confirm" />
      </Steps>,
    );
    const items = screen.getAllByRole('listitem');
    expect(items[0]).toHaveAttribute('data-status', 'complete');
    expect(items[1]).toHaveAttribute('data-status', 'current');
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    expect(items[2]).toHaveAttribute('data-status', 'upcoming');
    expect(items[2]).not.toHaveAttribute('aria-current');
  });
  it('marks every step complete when current is past the last index', () => {
    render(
      <Steps current={2}>
        <Step title="Account" />
        <Step title="Payment" />
      </Steps>,
    );
    const items = screen.getAllByRole('listitem');
    expect(items[0]).toHaveAttribute('data-status', 'complete');
    expect(items[1]).toHaveAttribute('data-status', 'complete');
  });
});
describe('NavList', () => {
  it('marks the active item with aria-current=page', () => {
    render(
      <NavList>
        <NavGroup title="Studio">
          <NavItem active>Photoshoot</NavItem>
          <NavItem>Assets</NavItem>
        </NavGroup>
      </NavList>,
    );
    expect(screen.getByRole('button', { name: 'Photoshoot' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'Assets' })).not.toHaveAttribute('aria-current');
  });
});
describe('SectionRail', () => {
  it('every section button has an accessible label', () => {
    render(
      <SectionRail
        sections={[
          { id: 'hero', label: 'Hero' },
          { id: 'pricing', label: 'Pricing' },
        ]}
      />,
    );
    expect(screen.getByRole('button', { name: 'Hero' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pricing' })).toBeInTheDocument();
  });
});
describe('TabBar', () => {
  it('renders items and an action, and marks the active item current', () => {
    render(
      <TabBar position="static">
        <TabBarItem icon={<svg aria-hidden />} label="Home" active />
        <TabBarItem icon={<svg aria-hidden />} label="Assets" />
        <TabBarAction icon={<svg aria-hidden />} label="Create" />
      </TabBar>,
    );
    expect(screen.getByRole('button', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'Assets' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('button', { name: 'Create' })).toBeInTheDocument();
  });
});
describe('Alert', () => {
  it('danger is role=alert by default; other variants are role=status', () => {
    const { rerender } = render(<Alert variant="danger">Failed</Alert>);
    expect(screen.getByRole('alert')).toHaveTextContent('Failed');
    rerender(<Alert variant="info">FYI</Alert>);
    expect(screen.getByRole('status')).toHaveTextContent('FYI');
    rerender(<Alert variant="success">Done</Alert>);
    expect(screen.getByRole('status')).toHaveTextContent('Done');
  });
  it('urgent overrides the default role regardless of variant', () => {
    render(
      <Alert variant="info" urgent>
        Read this now
      </Alert>,
    );
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
  it('dismiss fades out and then calls onDismiss', () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onDismiss = vi.fn();
    render(
      <Alert dismissible onDismiss={onDismiss}>
        Notice
      </Alert>,
    );
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    });
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});
describe('Skeleton', () => {
  it('is decorative (aria-hidden)', () => {
    const { container } = render(<Skeleton className="h-4 w-32" />);
    expect(container.querySelector('[data-slot="skeleton"]')).toHaveAttribute('aria-hidden', 'true');
  });
});
describe('Progress', () => {
  it('determinate progress sets aria-valuenow/valuemax from value/max', () => {
    render(<Progress value={4} max={6} aria-label="Rendering" />);
    const bar = screen.getByRole('progressbar');
    expect(bar).toHaveAttribute('aria-valuenow', '4');
    expect(bar).toHaveAttribute('aria-valuemax', '6');
  });
  it('indeterminate (value=null) has no aria-valuenow', () => {
    const { container } = render(<Progress value={null} aria-label="Loading" />);
    const bar = screen.getByRole('progressbar');
    expect(bar).not.toHaveAttribute('aria-valuenow');
    expect(container.querySelector('[data-indeterminate]')).toBeInTheDocument();
  });
});
describe('ProgressRing', () => {
  it('exposes role=progressbar with valuenow/valuetext when determinate', () => {
    render(<ProgressRing value={40} aria-label="Uploading" />);
    const ring = screen.getByRole('progressbar', { name: 'Uploading' });
    expect(ring).toHaveAttribute('aria-valuenow', '40');
    expect(ring).toHaveAttribute('aria-valuetext', '40%');
  });
  it('omits valuenow/valuetext when indeterminate', () => {
    render(<ProgressRing value={null} aria-label="Uploading" />);
    const ring = screen.getByRole('progressbar', { name: 'Uploading' });
    expect(ring).not.toHaveAttribute('aria-valuenow');
    expect(ring).not.toHaveAttribute('aria-valuetext');
  });
});
