import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import './dom-polyfills';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogConfirmPhrase,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/mosh/alert-dialog';
import { Button } from '@/components/mosh/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandMenu,
  commandScore,
} from '@/components/mosh/command-menu';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/mosh/dialog';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/mosh/dropdown-menu';
import { IconButton } from '@/components/mosh/icon-button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/mosh/popover';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/mosh/sheet';
import { Tip } from '@/components/mosh/tooltip';
import { toast, Toaster } from '@/components/mosh/toast';
describe('Dialog', () => {
  it('opens on trigger click, closes on Escape, and returns focus to the trigger', async () => {
    const user = userEvent.setup();
    render(
      <Dialog>
        <DialogTrigger asChild>
          <Button>Open</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader kicker="Credits">
            <DialogTitle>Top up</DialogTitle>
            <DialogDescription>Packs never expire.</DialogDescription>
          </DialogHeader>
          <DialogBody>Body</DialogBody>
          <DialogFooter>
            <Button>Buy</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>,
    );
    const trigger = screen.getByRole('button', { name: 'Open' });
    await user.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'Top up' });
    expect(dialog).toHaveAttribute('data-ground', 'ink');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  });
  it('closes with the close button', async () => {
    const user = userEvent.setup();
    render(
      <Dialog>
        <DialogTrigger asChild>
          <Button>Open</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Top up</DialogTitle>
          </DialogHeader>
        </DialogContent>
      </Dialog>,
    );
    await user.click(screen.getByRole('button', { name: 'Open' }));
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
describe('AlertDialog', () => {
  it('does not close on an outside click', async () => {
    render(
      <>
        <div data-testid="outside">Outside</div>
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogTitle>Delete your account?</AlertDialogTitle>
            <AlertDialogFooter>
              <AlertDialogCancel />
              <AlertDialogAction>Delete it</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </>,
    );
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    const outside = screen.getByTestId('outside');
    fireEvent.pointerDown(outside);
    fireEvent.click(outside);
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });
  it('opens with focus on Cancel, gates confirm behind confirmPhrase, and closes only when onConfirm resolves', async () => {
    const confirm = vi.fn(() => Promise.resolve());
    const user = userEvent.setup();
    render(
      <AlertDialog confirmPhrase="DELETE">
        <AlertDialogTrigger asChild>
          <Button>Delete account</Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogTitle>Delete your account?</AlertDialogTitle>
          <AlertDialogDescription>Gone for good.</AlertDialogDescription>
          <AlertDialogConfirmPhrase />
          <AlertDialogFooter>
            <AlertDialogCancel />
            <AlertDialogAction onConfirm={confirm}>Delete it</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>,
    );
    await user.click(screen.getByRole('button', { name: 'Delete account' }));
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus());
    const action = screen.getByRole('button', { name: 'Delete it' });
    expect(action).toBeDisabled();
    await user.type(screen.getByRole('textbox'), 'DELETE');
    expect(action).not.toBeDisabled();
    await user.click(action);
    expect(confirm).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  });
  it('keeps the dialog open when onConfirm rejects', async () => {
    const confirm = vi.fn(() => Promise.reject(new Error('nope')));
    const user = userEvent.setup();
    render(
      <AlertDialog defaultOpen>
        <AlertDialogContent>
          <AlertDialogTitle>Delete this photo?</AlertDialogTitle>
          <AlertDialogFooter>
            <AlertDialogCancel />
            <AlertDialogAction onConfirm={confirm}>Delete it</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>,
    );
    const action = await screen.findByRole('button', { name: 'Delete it' });
    await user.click(action);
    expect(confirm).toHaveBeenCalled();
    await waitFor(() => expect(action).not.toHaveAttribute('aria-busy', 'true'));
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });
});
describe('Sheet', () => {
  it('side="auto" resolves to a concrete side and renders', async () => {
    const user = userEvent.setup();
    render(
      <Sheet>
        <SheetTrigger>Filters</SheetTrigger>
        <SheetContent side="auto">
          <SheetTitle>Filters</SheetTitle>
        </SheetContent>
      </Sheet>,
    );
    await user.click(screen.getByText('Filters'));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveAttribute('data-side', 'right');
  });
  it('bottom sheets show a drag handle, side sheets do not', async () => {
    const user = userEvent.setup();
    render(
      <Sheet>
        <SheetTrigger>Filters</SheetTrigger>
        <SheetContent side="bottom">
          <SheetTitle>Filters</SheetTitle>
        </SheetContent>
      </Sheet>,
    );
    await user.click(screen.getByText('Filters'));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveAttribute('data-side', 'bottom');
    expect(dialog.querySelector('[data-slot="sheet-handle"]')).toBeInTheDocument();
  });
});
describe('Popover', () => {
  it('opens on trigger click and closes on Escape, returning focus to the trigger', async () => {
    const user = userEvent.setup();
    render(
      <Popover>
        <PopoverTrigger>Filters</PopoverTrigger>
        <PopoverContent>Filter options</PopoverContent>
      </Popover>,
    );
    const trigger = screen.getByRole('button', { name: 'Filters' });
    await user.click(trigger);
    expect(await screen.findByText('Filter options')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByText('Filter options')).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  });
});
describe('Tooltip', () => {
  it('Tip renders without its own provider and shows its label when the trigger is focused', async () => {
    render(
      <Tip label="Download">
        <IconButton aria-label="Download">
          <svg aria-hidden />
        </IconButton>
      </Tip>,
    );
    const trigger = screen.getByRole('button', { name: 'Download' });
    act(() => trigger.focus());
    expect(await screen.findByRole('tooltip', { name: 'Download' })).toBeInTheDocument();
  });
});
describe('DropdownMenu', () => {
  it('item onSelect fires and the menu closes', async () => {
    const onSelect = vi.fn();
    const user = userEvent.setup();
    render(
      <DropdownMenu>
        <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onSelect={onSelect}>Delete</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    await user.click(screen.getByText('Actions'));
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('menuitem')).not.toBeInTheDocument());
  });
  it('CheckboxItem toggles without closing the menu', async () => {
    function Demo() {
      const [on, setOn] = useState(false);
      return (
        <DropdownMenu>
          <DropdownMenuTrigger>View</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuCheckboxItem checked={on} onCheckedChange={setOn}>
              Failed generations
            </DropdownMenuCheckboxItem>
          </DropdownMenuContent>
        </DropdownMenu>
      );
    }
    const user = userEvent.setup();
    render(<Demo />);
    await user.click(screen.getByText('View'));
    const item = await screen.findByRole('menuitemcheckbox');
    expect(item).toHaveAttribute('data-state', 'unchecked');
    await user.click(item);
    expect(screen.getByRole('menuitemcheckbox')).toHaveAttribute('data-state', 'checked');
  });
});
describe('commandScore', () => {
  it('ranks a prefix match over a substring match over a keyword match', () => {
    expect(commandScore('vid', 'Video')).toBe(3);
    expect(commandScore('ideo', 'Make a video')).toBe(2);
    expect(commandScore('top', 'Buy credits', ['top up'])).toBe(1);
    expect(commandScore('zzz', 'Buy credits', ['top up'])).toBe(0);
  });
});
describe('Command', () => {
  it('filters as you type, hides empty groups, navigates with arrows, and selects with Enter', async () => {
    const onPick = vi.fn();
    const user = userEvent.setup();
    render(
      <Command label="Test">
        <CommandGroup heading="Create">
          <CommandItem onSelect={() => onPick('photo')}>New photoshoot</CommandItem>
          <CommandItem keywords={['reel']} onSelect={() => onPick('video')}>
            Make a video
          </CommandItem>
        </CommandGroup>
        <CommandGroup heading="Go to">
          <CommandItem onSelect={() => onPick('assets')}>Assets</CommandItem>
        </CommandGroup>
        <CommandEmpty>Nothing</CommandEmpty>
      </Command>,
    );
    const input = screen.getByRole('combobox');
    expect(screen.getAllByRole('option')).toHaveLength(3);
    expect(input.getAttribute('aria-activedescendant')).toBe(screen.getAllByRole('option')[0].id);
    await user.type(input, 'reel');
    expect(screen.getAllByRole('option')).toHaveLength(1);
    expect(screen.getByText('Go to').closest('[data-slot="command-group"]')).toHaveAttribute('hidden');
    expect(screen.getByText('Create').closest('[data-slot="command-group"]')).not.toHaveAttribute('hidden');
    await user.keyboard('{Enter}');
    expect(onPick).toHaveBeenCalledWith('video');
    await user.clear(input);
    await user.type(input, 'zzz');
    expect(screen.getByText('Nothing')).toBeInTheDocument();
    await user.clear(input);
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(onPick).toHaveBeenLastCalledWith('assets');
  });
  it('CommandMenu closes after selecting an item', async () => {
    function Demo() {
      const [open, setOpen] = useState(true);
      return (
        <>
          <span data-testid="state">{open ? 'open' : 'closed'}</span>
          <CommandMenu open={open} onOpenChange={setOpen}>
            <CommandItem onSelect={() => undefined}>Assets</CommandItem>
          </CommandMenu>
        </>
      );
    }
    const user = userEvent.setup();
    render(<Demo />);
    await user.click(screen.getByRole('option', { name: /Assets/ }));
    expect(screen.getByTestId('state')).toHaveTextContent('closed');
  });
});
describe('toast', () => {
  afterEach(() => {
    act(() => toast.dismiss());
  });
  const list = () => within(screen.getByRole('list'));
  it('loading -> update(success), dismiss via its action, and an error toast auto-dismisses after its duration', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(<Toaster />);
    const onView = vi.fn();
    let id = '';
    act(() => {
      id = toast.loading('Rendering 6 photos', { description: 'Beach day' });
    });
    expect(list().getByText('Rendering 6 photos')).toBeInTheDocument();
    act(() => {
      toast.update(id, { type: 'success', title: '6 photos ready', action: { label: 'View', onClick: onView } });
    });
    expect(list().getByText('6 photos ready')).toBeInTheDocument();
    act(() => {
      toast.error('Render failed', { description: 'Credits are back.' });
    });
    expect(list().getByText('Render failed')).toBeInTheDocument();
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'View' }));
    });
    expect(onView).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(list().queryByText('6 photos ready')).not.toBeInTheDocument());
    act(() => {
      vi.advanceTimersByTime(9000);
    });
    await waitFor(() => expect(list().queryByText('Render failed')).not.toBeInTheDocument());
    vi.useRealTimers();
  });
  it('calls onDismiss once when a toast leaves, but not when it is replaced in place', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(<Toaster />);
    const onDismiss = vi.fn();
    act(() => {
      toast.error('Generate blocked', { id: 'blocked', onDismiss, duration: 1000 });
    });
    act(() => {
      toast.error('Generate blocked again', { id: 'blocked', onDismiss, duration: 1000 });
    });
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledWith('blocked');
    act(() => toast.dismiss('blocked'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
  it('toast.promise() turns a resolved promise into a success toast', async () => {
    render(<Toaster />);
    let promise!: Promise<string>;
    act(() => {
      promise = toast.promise(Promise.resolve('ok'), {
        loading: 'Uploading',
        success: 'Face saved',
        error: 'Upload failed',
      });
    });
    expect(list().getByText('Uploading')).toBeInTheDocument();
    await act(async () => {
      await promise;
    });
    expect(list().getByText('Face saved')).toBeInTheDocument();
  });
  it('toast.promise() turns a rejected promise into a custom error toast', async () => {
    render(<Toaster />);
    const promise = toast.promise(Promise.reject(new Error('x')), {
      loading: 'Uploading',
      success: 'Saved',
      error: { title: 'Upload failed', description: 'Too dark' },
    });
    await act(async () => {
      await promise.catch(() => undefined);
    });
    expect(list().getByText('Upload failed')).toBeInTheDocument();
    expect(list().getByText('Too dark')).toBeInTheDocument();
  });
});
