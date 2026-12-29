import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, useCallback, useState } from 'react';
import { describe, expect, it } from 'vitest';
import './dom-polyfills';
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '@/components/mosh/popover';
function rect(width: number, height: number, x = 100, y = 400): DOMRect {
  return {
    x,
    y,
    width,
    height,
    top: y,
    left: x,
    right: x + width,
    bottom: y + height,
    toJSON: () => ({}),
  } as DOMRect;
}
function Composer({ anchorFirst }: { anchorFirst: boolean }) {
  const [card, setCard] = useState<HTMLDivElement | null>(null);
  const [showField, setShowField] = useState(false);
  const cardRef = useCallback((node: HTMLDivElement | null) => {
    if (node) node.getBoundingClientRect = () => rect(640, 120);
    setCard(node);
  }, []);
  const anchor = <PopoverAnchor virtualRef={{ current: card }} />;
  return (
    <div data-testid="card" ref={cardRef}>
      <button type="button" onClick={() => setShowField(true)}>
        Selfies
      </button>
      {showField ? (
        <Popover>
          {anchorFirst ? anchor : null}
          <PopoverTrigger>Scene</PopoverTrigger>
          {anchorFirst ? null : anchor}
          <PopoverContent>Scenes</PopoverContent>
        </Popover>
      ) : null}
    </div>
  );
}
describe('PopoverAnchor', () => {
  it.each([
    ['before the trigger', true, false],
    ['after the trigger', false, false],
    ['before the trigger, in StrictMode', true, true],
    ['after the trigger, in StrictMode', false, true],
  ])('anchors to a virtual element rendered %s', async (_label, anchorFirst, strict) => {
    const user = userEvent.setup();
    render(
      strict ? (
        <StrictMode>
          <Composer anchorFirst={anchorFirst} />
        </StrictMode>
      ) : (
        <Composer anchorFirst={anchorFirst} />
      ),
    );
    await user.click(screen.getByRole('button', { name: 'Selfies' }));
    await user.click(await screen.findByRole('button', { name: 'Scene' }));
    await screen.findByText('Scenes');
    await waitFor(() => {
      const wrapper = document.querySelector<HTMLElement>('[data-radix-popper-content-wrapper]');
      expect(wrapper?.style.getPropertyValue('--radix-popper-anchor-width')).toBe('640px');
    });
  });
  it('anchors to the element it wraps with asChild, in StrictMode, without remounting it', async () => {
    const user = userEvent.setup();
    const nodes = new Set<HTMLDivElement>();
    function Field() {
      const [open, setOpen] = useState(false);
      return (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverAnchor asChild>
            <div
              ref={(node) => {
                if (!node) return;
                nodes.add(node);
                node.getBoundingClientRect = () => rect(420, 52);
              }}
            >
              <PopoverTrigger>Model</PopoverTrigger>
            </div>
          </PopoverAnchor>
          <PopoverContent>Models</PopoverContent>
        </Popover>
      );
    }
    render(
      <StrictMode>
        <Field />
      </StrictMode>,
    );
    await user.click(screen.getByRole('button', { name: 'Model' }));
    await screen.findByText('Models');
    await waitFor(() => {
      const wrapper = document.querySelector<HTMLElement>('[data-radix-popper-content-wrapper]');
      expect(wrapper?.style.getPropertyValue('--radix-popper-anchor-width')).toBe('420px');
    });
    expect(nodes.size).toBe(1);
  });
});
