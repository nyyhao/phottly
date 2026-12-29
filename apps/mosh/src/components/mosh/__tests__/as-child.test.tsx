import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Trash2 } from '@/components/mosh/icons';
import { afterEach, describe, expect, it, vi } from 'vitest';
import './dom-polyfills';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/mosh/accordion';
import { Badge } from '@/components/mosh/badge';
import { Button } from '@/components/mosh/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/mosh/dropdown-menu';
import { IconButton } from '@/components/mosh/icon-button';
import { NavItem, NavList } from '@/components/mosh/nav-list';
import { Sticker } from '@/components/mosh/sticker';
import { Tabs, TabsList, TabsTrigger } from '@/components/mosh/tabs';
afterEach(() => {
  vi.restoreAllMocks();
});
describe('asChild with a link child', () => {
  it('DropdownMenuItem keeps its icon and label inside the link', async () => {
    const user = userEvent.setup();
    render(
      <DropdownMenu>
        <DropdownMenuTrigger>Account</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem
            icon={<Trash2 data-testid="icon" />}
            variant="danger"
            shortcut={['⌘', 'D']}
            description="Removes everything"
            asChild
          >
            <a href="/account/delete">Delete account</a>
          </DropdownMenuItem>
          <DropdownMenuCheckboxItem checked asChild>
            <a href="/settings">Hide failed</a>
          </DropdownMenuCheckboxItem>
          <DropdownMenuRadioGroup value="a">
            <DropdownMenuRadioItem value="a" asChild>
              <a href="/a">Newest</a>
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    await user.click(screen.getByRole('button', { name: 'Account' }));
    const link = await screen.findByRole('menuitem', { name: /Delete account/ });
    expect(link.tagName).toBe('A');
    expect(link).toHaveAttribute('href', '/account/delete');
    expect(link).toHaveAttribute('data-variant', 'danger');
    expect(link.querySelector('[data-testid="icon"]')).not.toBeNull();
    expect(link).toHaveTextContent('Removes everything');
    expect(screen.getByRole('menuitemcheckbox', { name: /Hide failed/ }).tagName).toBe('A');
    expect(screen.getByRole('menuitemradio', { name: /Newest/ }).tagName).toBe('A');
  });
  it('falls back to the default element instead of crashing when asChild gets several children', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const user = userEvent.setup();
    render(
      <DropdownMenu>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem asChild>
            <span>One</span>
            <span>Two</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    expect(await screen.findByRole('menuitem', { name: /One\s*Two/ })).toBeInTheDocument();
    expect(warn).toHaveBeenCalled();
  });
  it('TabsTrigger keeps its count inside the link', () => {
    render(
      <Tabs value="photos">
        <TabsList aria-label="Library">
          <TabsTrigger value="photos" count={6} asChild>
            <a href="/collection?tab=photos">Photos</a>
          </TabsTrigger>
          <TabsTrigger value="videos" asChild>
            <a href="/collection?tab=videos">Videos</a>
          </TabsTrigger>
        </TabsList>
      </Tabs>,
    );
    const photos = screen.getByRole('tab', { name: /Photos/ });
    expect(photos.tagName).toBe('A');
    expect(photos).toHaveAttribute('aria-selected', 'true');
    expect(photos.querySelector('[data-slot="tabs-count"]')).toHaveTextContent('6');
  });
  it('AccordionTrigger keeps its plus icon inside the child', () => {
    render(
      <Accordion type="single" collapsible>
        <AccordionItem value="one">
          <AccordionTrigger asChild>
            <button type="button">Question</button>
          </AccordionTrigger>
          <AccordionContent>Answer</AccordionContent>
        </AccordionItem>
      </Accordion>,
    );
    const trigger = screen.getByRole('button', { name: 'Question' });
    expect(trigger).toHaveAttribute('data-slot', 'accordion-trigger');
    expect(trigger.querySelector('svg')).not.toBeNull();
  });
  it('Button, IconButton, Badge, Sticker and NavItem render as the link', () => {
    render(
      <>
        <Button asChild>
          <a href="/pricing">See pricing</a>
        </Button>
        <IconButton asChild aria-label="Home">
          <a href="#home">
            <Trash2 />
          </a>
        </IconButton>
        <Badge asChild>
          <a href="/new">New</a>
        </Badge>
        <Sticker asChild interactive>
          <a href="/offer">-20%</a>
        </Sticker>
        <NavList aria-label="App">
          <NavItem asChild active icon={<Trash2 />}>
            <a href="/studio">Studio</a>
          </NavItem>
        </NavList>
      </>,
    );
    expect(screen.getByRole('link', { name: 'See pricing' })).toHaveAttribute('data-slot', 'button');
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '#home');
    expect(screen.getByRole('link', { name: 'New' })).toHaveAttribute('href', '/new');
    expect(screen.getByRole('link', { name: '-20%' })).toHaveAttribute('href', '/offer');
    expect(screen.getByRole('link', { name: /Studio/ })).toHaveAttribute('aria-current', 'page');
  });
});
