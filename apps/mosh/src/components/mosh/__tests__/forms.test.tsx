import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import './dom-polyfills';
import { Checkbox } from '@/components/mosh/checkbox';
import { Chip, ChipGroup, ChipGroupItem, TagChip } from '@/components/mosh/chips';
import { ChoiceCard, ChoiceCards } from '@/components/mosh/choice-cards';
import { Dropzone } from '@/components/mosh/dropzone';
import { Field } from '@/components/mosh/field';
import { FieldButton } from '@/components/mosh/field-button';
import { Input } from '@/components/mosh/input';
import { NumberStepper } from '@/components/mosh/number-stepper';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/mosh/popover';
import { RadioGroup, RadioGroupItem } from '@/components/mosh/radio-group';
import { SearchField } from '@/components/mosh/search-field';
import { Segmented } from '@/components/mosh/segmented';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/mosh/select';
import { Slider } from '@/components/mosh/slider';
import { Switch } from '@/components/mosh/switch';
import { Textarea } from '@/components/mosh/textarea';
describe('Field', () => {
  it('wires label, hint and error into the control (id, aria-describedby, aria-invalid)', () => {
    const { rerender } = render(
      <Field label="Instagram handle" hint="Letters, numbers and underscores.">
        <Input />
      </Field>,
    );
    const input = screen.getByLabelText('Instagram handle');
    expect(input).toHaveAccessibleDescription('Letters, numbers and underscores.');
    expect(input).not.toHaveAttribute('aria-invalid');
    rerender(
      <Field label="Instagram handle" hint="Letters, numbers and underscores." error="Use 3 to 30 characters.">
        <Input />
      </Field>,
    );
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Use 3 to 30 characters.');
    expect(screen.queryByText('Letters, numbers and underscores.')).not.toBeInTheDocument();
  });
  it('marks the control required and disabled from the Field', () => {
    render(
      <Field label="Caption" required disabled>
        <Input />
      </Field>,
    );
    const input = screen.getByLabelText(/Caption/);
    expect(input).toBeRequired();
    expect(input).toBeDisabled();
  });
});
describe('Input', () => {
  it('password field toggles between masked and revealed text', async () => {
    const user = userEvent.setup();
    render(<Input type="password" aria-label="Password" defaultValue="hunter2" />);
    const pw = screen.getByLabelText('Password') as HTMLInputElement;
    expect(pw.type).toBe('password');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(pw.type).toBe('text');
    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(pw.type).toBe('password');
  });
});
describe('Textarea', () => {
  it('shows a used/max counter that updates with the text', () => {
    render(<Textarea aria-label="Bio" maxLength={20} defaultValue="short" />);
    expect(screen.getByText('5/20')).toBeInTheDocument();
    const area = screen.getByLabelText('Bio');
    fireEvent.change(area, { target: { value: 'x'.repeat(20) } });
    expect(screen.getByText('20/20')).toBeInTheDocument();
  });
});
describe('Select', () => {
  it('opens and picking an option calls onValueChange and updates the trigger', async () => {
    const onValueChange = vi.fn();
    const user = userEvent.setup();
    render(
      <Select defaultValue="beach" onValueChange={onValueChange}>
        <SelectTrigger aria-label="Scene">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="beach">Beach day</SelectItem>
          <SelectItem value="gym">Gym mirror</SelectItem>
        </SelectContent>
      </Select>,
    );
    const trigger = screen.getByRole('combobox', { name: 'Scene' });
    expect(trigger).toHaveTextContent('Beach day');
    await user.click(trigger);
    const option = await screen.findByRole('option', { name: 'Gym mirror' });
    await user.click(option);
    expect(onValueChange).toHaveBeenCalledWith('gym');
    expect(trigger).toHaveTextContent('Gym mirror');
  });
});
describe('Checkbox', () => {
  it('toggles checked state and supports an indeterminate value', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Checkbox aria-label="Select all" checked="indeterminate" onCheckedChange={onChange} />);
    const box = screen.getByRole('checkbox', { name: 'Select all' });
    expect(box).toHaveAttribute('data-state', 'indeterminate');
    await user.click(box);
    expect(onChange).toHaveBeenCalledWith(true);
  });
  it('uncontrolled: click flips unchecked to checked', async () => {
    const user = userEvent.setup();
    render(<Checkbox aria-label="Captions" defaultChecked={false} />);
    const box = screen.getByRole('checkbox', { name: 'Captions' });
    expect(box).toHaveAttribute('data-state', 'unchecked');
    await user.click(box);
    expect(box).toHaveAttribute('data-state', 'checked');
  });
});
describe('RadioGroup', () => {
  it('arrow keys move focus and selection between items', async () => {
    const onValueChange = vi.fn();
    render(
      <RadioGroup aria-label="Resolution" defaultValue="1k" onValueChange={onValueChange}>
        <RadioGroupItem value="1k" aria-label="1K" />
        <RadioGroupItem value="2k" aria-label="2K" />
        <RadioGroupItem value="4k" aria-label="4K" />
      </RadioGroup>,
    );
    const [first, second] = screen.getAllByRole('radio');
    act(() => first.focus());
    expect(first).toHaveAttribute('data-state', 'checked');
    fireEvent.keyDown(first, { key: 'ArrowDown' });
    await waitFor(() => expect(second).toHaveFocus());
    await waitFor(() => expect(second).toHaveAttribute('data-state', 'checked'));
    expect(onValueChange).toHaveBeenCalledWith('2k');
  });
});
describe('ChoiceCards', () => {
  it('selects a card and fires onValueChange', async () => {
    const onValueChange = vi.fn();
    const user = userEvent.setup();
    render(
      <ChoiceCards aria-label="Model" defaultValue="std" onValueChange={onValueChange}>
        <ChoiceCard value="std" title="Standard" />
        <ChoiceCard value="pro" title="NB Pro" />
      </ChoiceCards>,
    );
    const pro = screen.getByRole('radio', { name: /NB Pro/ });
    await user.click(pro);
    expect(pro).toHaveAttribute('data-state', 'checked');
    expect(onValueChange).toHaveBeenCalledWith('pro');
  });
});
describe('Switch', () => {
  it('toggles uncontrolled and calls onCheckedChange', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Switch aria-label="Notifications" onCheckedChange={onChange} />);
    const sw = screen.getByRole('switch', { name: 'Notifications' });
    expect(sw).toHaveAttribute('data-state', 'unchecked');
    await user.click(sw);
    expect(sw).toHaveAttribute('data-state', 'checked');
    expect(onChange).toHaveBeenCalledWith(true);
  });
  it('disabled switch does not toggle', async () => {
    const user = userEvent.setup();
    render(<Switch aria-label="Notifications" disabled />);
    const sw = screen.getByRole('switch');
    expect(sw).toBeDisabled();
    await user.click(sw);
    expect(sw).toHaveAttribute('data-state', 'unchecked');
  });
});
describe('Slider', () => {
  it('keyboard arrows change the value by one step', () => {
    const onValueChange = vi.fn();
    render(
      <Slider
        aria-label="Strength"
        min={0}
        max={100}
        step={5}
        defaultValue={[50]}
        onValueChange={onValueChange}
      />,
    );
    const thumb = screen.getByRole('slider');
    act(() => thumb.focus());
    fireEvent.keyDown(thumb, { key: 'ArrowRight' });
    expect(thumb).toHaveAttribute('aria-valuenow', '55');
    expect(onValueChange).toHaveBeenLastCalledWith([55]);
  });
});
describe('Segmented', () => {
  const options = [
    { value: 'a', label: 'A' },
    { value: 'b', label: 'B' },
  ] as const;
  it('arrow keys move focus between options; activating the focused one selects it', async () => {
    const onValueChange = vi.fn();
    const user = userEvent.setup();
    render(<Segmented aria-label="Aspect" options={options} defaultValue="a" onValueChange={onValueChange} />);
    const group = screen.getByRole('radiogroup', { name: 'Aspect' });
    const a = screen.getAllByRole('radio', { name: 'A' })[0];
    const b = screen.getAllByRole('radio', { name: 'B' })[0];
    expect(group).toContainElement(a);
    act(() => a.focus());
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(b).toHaveFocus());
    await user.keyboard('{Enter}');
    expect(b).toHaveAttribute('aria-checked', 'true');
    expect(onValueChange).toHaveBeenLastCalledWith('b');
  });
  it('always keeps a value: clicking the already-selected option does not clear it', async () => {
    const onValueChange = vi.fn();
    const user = userEvent.setup();
    render(<Segmented aria-label="Aspect" options={options} defaultValue="a" onValueChange={onValueChange} />);
    const a = screen.getByRole('radio', { name: 'A' });
    expect(a).toHaveAttribute('aria-checked', 'true');
    await user.click(a);
    expect(a).toHaveAttribute('aria-checked', 'true');
    expect(onValueChange).not.toHaveBeenCalled();
  });
});
describe('NumberStepper', () => {
  it('is a spinbutton with aria-valuenow/min/max and formatted text', () => {
    render(<NumberStepper aria-label="Photos" min={3} max={12} defaultValue={6} format={(n) => `${n} photos`} />);
    const spin = screen.getByRole('spinbutton');
    expect(spin).toHaveAttribute('aria-valuenow', '6');
    expect(spin).toHaveAttribute('aria-valuemin', '3');
    expect(spin).toHaveAttribute('aria-valuemax', '12');
    expect(spin).toHaveTextContent('6 photos');
  });
  it('ArrowUp/ArrowDown/Home/End move the value and buttons disable at the bounds', () => {
    render(<NumberStepper aria-label="Photos" min={3} max={12} defaultValue={6} />);
    const spin = screen.getByRole('spinbutton');
    fireEvent.keyDown(spin, { key: 'ArrowUp' });
    expect(spin).toHaveAttribute('aria-valuenow', '7');
    fireEvent.keyDown(spin, { key: 'ArrowDown' });
    expect(spin).toHaveAttribute('aria-valuenow', '6');
    fireEvent.keyDown(spin, { key: 'End' });
    expect(spin).toHaveAttribute('aria-valuenow', '12');
    expect(screen.getByRole('button', { name: 'Increase' })).toBeDisabled();
    fireEvent.keyDown(spin, { key: 'Home' });
    expect(spin).toHaveAttribute('aria-valuenow', '3');
    expect(screen.getByRole('button', { name: 'Decrease' })).toBeDisabled();
  });
  it('walks an uneven ladder of values and snaps a stray value onto it', () => {
    const onValueChange = vi.fn();
    const { rerender } = render(
      <NumberStepper aria-label="Photos" values={[12, 1, 3, 6, 9]} value={3} onValueChange={onValueChange} />,
    );
    const spin = screen.getByRole('spinbutton');
    expect(spin).toHaveAttribute('aria-valuemin', '1');
    expect(spin).toHaveAttribute('aria-valuemax', '12');
    fireEvent.keyDown(spin, { key: 'ArrowUp' });
    expect(onValueChange).toHaveBeenLastCalledWith(6);
    fireEvent.keyDown(spin, { key: 'ArrowDown' });
    expect(onValueChange).toHaveBeenLastCalledWith(1);
    fireEvent.keyDown(spin, { key: 'End' });
    expect(onValueChange).toHaveBeenLastCalledWith(12);
    rerender(
      <NumberStepper aria-label="Photos" values={[1, 3, 6, 9, 12]} value={7} onValueChange={onValueChange} />,
    );
    fireEvent.keyDown(screen.getByRole('spinbutton'), { key: 'ArrowUp' });
    expect(onValueChange).toHaveBeenLastCalledWith(9);
    rerender(
      <NumberStepper aria-label="Photos" values={[1, 3, 6, 9, 12]} value={12} onValueChange={onValueChange} />,
    );
    expect(screen.getByRole('button', { name: 'Increase' })).toBeDisabled();
  });
});
describe('Chip', () => {
  it('standalone chip toggles aria-pressed uncontrolled', async () => {
    const user = userEvent.setup();
    render(<Chip>Favorites only</Chip>);
    const chip = screen.getByRole('button', { name: 'Favorites only' });
    expect(chip).toHaveAttribute('aria-pressed', 'false');
    await user.click(chip);
    expect(chip).toHaveAttribute('aria-pressed', 'true');
  });
});
describe('ChipGroup', () => {
  it('type="single" keeps exactly one chip selected at a time', async () => {
    const onValueChange = vi.fn();
    const user = userEvent.setup();
    render(
      <ChipGroup type="single" aria-label="Sort" defaultValue="new" onValueChange={onValueChange}>
        <ChipGroupItem value="new">Newest</ChipGroupItem>
        <ChipGroupItem value="top">Top</ChipGroupItem>
      </ChipGroup>,
    );
    const newest = screen.getByText('Newest').closest('[data-slot="chip-group-item"]') as HTMLElement;
    const top = screen.getByText('Top').closest('[data-slot="chip-group-item"]') as HTMLElement;
    expect(newest).toHaveAttribute('data-state', 'on');
    expect(top).toHaveAttribute('data-state', 'off');
    await user.click(top);
    expect(top).toHaveAttribute('data-state', 'on');
    expect(newest).toHaveAttribute('data-state', 'off');
    expect(onValueChange).toHaveBeenLastCalledWith('top');
  });
  it('type="multiple" allows several chips active at once', async () => {
    const onValueChange = vi.fn();
    const user = userEvent.setup();
    render(
      <ChipGroup type="multiple" aria-label="Filters" defaultValue={['photo']} onValueChange={onValueChange}>
        <ChipGroupItem value="photo">Photos</ChipGroupItem>
        <ChipGroupItem value="video">Videos</ChipGroupItem>
      </ChipGroup>,
    );
    const photo = screen.getByText('Photos').closest('[data-slot="chip-group-item"]') as HTMLElement;
    const video = screen.getByText('Videos').closest('[data-slot="chip-group-item"]') as HTMLElement;
    expect(photo).toHaveAttribute('data-state', 'on');
    await user.click(video);
    expect(photo).toHaveAttribute('data-state', 'on');
    expect(video).toHaveAttribute('data-state', 'on');
    expect(onValueChange).toHaveBeenLastCalledWith(['photo', 'video']);
  });
});
describe('TagChip', () => {
  it('Backspace on the remove button removes the tag', () => {
    const onRemove = vi.fn();
    render(<TagChip onRemove={onRemove}>golden hour</TagChip>);
    const removeBtn = screen.getByRole('button', { name: 'Remove golden hour' });
    fireEvent.keyDown(removeBtn, { key: 'Backspace' });
    expect(onRemove).toHaveBeenCalledTimes(1);
  });
  it('clicking the remove button also removes the tag', () => {
    const onRemove = vi.fn();
    render(<TagChip onRemove={onRemove}>golden hour</TagChip>);
    fireEvent.click(screen.getByRole('button', { name: 'Remove golden hour' }));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });
});
describe('Dropzone', () => {
  it('rejects the wrong type and a too-large file via onReject, accepts a good file via onFiles', () => {
    const onFiles = vi.fn();
    const onReject = vi.fn();
    const { container } = render(
      <Dropzone accept="image/png,image/jpeg" maxSize={20 * 1024 * 1024} onFiles={onFiles} onReject={onReject} />,
    );
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const gif = new File(['x'], 'dance.gif', { type: 'image/gif' });
    fireEvent.change(input, { target: { files: [gif] } });
    expect(onReject).toHaveBeenCalledTimes(1);
    expect(onReject.mock.calls[0][0][0]).toMatchObject({ reason: 'type' });
    expect(onFiles).not.toHaveBeenCalled();
    const big = new File([new Uint8Array(21 * 1024 * 1024)], 'huge.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [big] } });
    expect(onReject).toHaveBeenCalledTimes(2);
    expect(onReject.mock.calls[1][0][0]).toMatchObject({ reason: 'size' });
    const good = new File(['x'], 'face.jpg', { type: 'image/jpeg' });
    fireEvent.change(input, { target: { files: [good] } });
    expect(onFiles).toHaveBeenCalledTimes(1);
    expect(onFiles).toHaveBeenCalledWith([good]);
  });
});
describe('SearchField', () => {
  it('Enter calls onSearch with the current text', () => {
    const onSearch = vi.fn();
    render(<SearchField aria-label="Search scenes" onSearch={onSearch} />);
    const box = screen.getByRole('searchbox', { name: 'Search scenes' });
    fireEvent.change(box, { target: { value: 'beach' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(onSearch).toHaveBeenCalledWith('beach');
  });
  it('Escape clears the field and calls onClear', () => {
    const onClear = vi.fn();
    render(<SearchField aria-label="Search scenes" onClear={onClear} />);
    const box = screen.getByRole('searchbox', { name: 'Search scenes' }) as HTMLInputElement;
    fireEvent.change(box, { target: { value: 'beach' } });
    expect(box.value).toBe('beach');
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(box.value).toBe('');
    expect(onClear).toHaveBeenCalledTimes(1);
  });
});
describe('FieldButton', () => {
  it('flips to data-state=open when used as a Radix Popover trigger', async () => {
    const user = userEvent.setup();
    render(
      <Popover>
        <PopoverTrigger asChild>
          <FieldButton caption="Scene" value="Beach day" />
        </PopoverTrigger>
        <PopoverContent>Pick a scene</PopoverContent>
      </Popover>,
    );
    const trigger = screen.getByRole('button');
    expect(trigger).not.toHaveAttribute('data-state', 'open');
    await user.click(trigger);
    expect(trigger).toHaveAttribute('data-state', 'open');
  });
});
