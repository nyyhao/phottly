'use client';
import { useState, type ComponentProps, type ReactNode } from 'react';
import * as SliderPrimitive from '@radix-ui/react-slider';
import { cn } from './lib/cn';
import { useFieldControl } from './field';
type SliderMark = {
  value: number;
  label?: ReactNode;
};
type SliderProps = Omit<ComponentProps<typeof SliderPrimitive.Root>, 'children'> & {
  format?: (value: number) => ReactNode;
  formatValueText?: (value: number) => string;
  showValue?: 'auto' | 'always' | 'never';
  marks?: SliderMark[];
  thumbLabels?: string[];
};
const THUMB = 22;
function Slider({
  className,
  format = (value) => value,
  formatValueText,
  showValue = 'auto',
  marks,
  thumbLabels,
  min = 0,
  max = 100,
  value,
  defaultValue,
  onValueChange,
  onValueCommit,
  onPointerDown,
  onPointerUp,
  onLostPointerCapture,
  disabled: disabledProp,
  'aria-label': ariaLabel,
  'aria-labelledby': labelledBy,
  'aria-describedby': describedBy,
  ...props
}: SliderProps) {
  const { disabled, groupProps } = useFieldControl({
    disabled: disabledProp,
    'aria-label': ariaLabel,
    'aria-labelledby': labelledBy,
    'aria-describedby': describedBy,
  });
  const [uncontrolled, setUncontrolled] = useState<number[]>(defaultValue ?? [min]);
  const current = value ?? uncontrolled;
  const [dragging, setDragging] = useState(false);
  const span = max - min || 1;
  const valueText = (v: number) => {
    if (formatValueText) return formatValueText(v);
    const formatted = format(v);
    return typeof formatted === 'string' || typeof formatted === 'number' ? String(formatted) : String(v);
  };
  return (
    <div data-slot="slider" className={cn('w-full', className)}>
      <SliderPrimitive.Root
        data-dragging={dragging || undefined}
        min={min}
        max={max}
        value={current}
        disabled={disabled}
        onValueChange={(next) => {
          if (value === undefined) setUncontrolled(next);
          onValueChange?.(next);
        }}
        onValueCommit={onValueCommit}
        onPointerDown={(event) => {
          if (!disabled) setDragging(true);
          onPointerDown?.(event);
        }}
        onPointerUp={(event) => {
          setDragging(false);
          onPointerUp?.(event);
        }}
        onLostPointerCapture={(event) => {
          setDragging(false);
          onLostPointerCapture?.(event);
        }}
        className="group/slider relative flex h-11 w-full cursor-pointer touch-none select-none items-center data-[disabled]:cursor-not-allowed data-[disabled]:opacity-45"
        {...props}
      >
        <SliderPrimitive.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-mosh-track">
          <SliderPrimitive.Range className="absolute h-full rounded-full bg-mosh-primary" />
        </SliderPrimitive.Track>
        {marks?.length ? (
          <span
            aria-hidden
            className="pointer-events-none absolute top-1/2 h-0"
            style={{ left: THUMB / 2, right: THUMB / 2 }}
          >
            {marks.map((mark) => (
              <span
                key={mark.value}
                className="absolute size-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-mosh-fg/35"
                style={{ left: `${((mark.value - min) / span) * 100}%` }}
              />
            ))}
          </span>
        ) : null}
        {current.map((thumbValue, index) => (
          <SliderPrimitive.Thumb
            key={index}
            aria-label={thumbLabels?.[index] ?? (current.length === 1 ? ariaLabel : undefined)}
            aria-labelledby={current.length === 1 && !ariaLabel ? groupProps['aria-labelledby'] : undefined}
            aria-describedby={groupProps['aria-describedby']}
            aria-valuetext={valueText(thumbValue)}
            className={cn(
              'group/thumb relative block size-[22px] cursor-grab rounded-full bg-white shadow-[0_2px_8px_rgb(0_0_0/0.35),0_0_0_0.5px_rgb(0_0_0/0.12)]',
              'transition-[scale] duration-160 ease-mosh-pop group-data-[dragging=true]/slider:scale-[1.15] group-data-[dragging=true]/slider:cursor-grabbing',
              'mosh-focus data-[disabled]:cursor-not-allowed',
            )}
          >
            {showValue !== 'never' ? (
              <span
                aria-hidden
                className={cn(
                  'pointer-events-none absolute bottom-[calc(100%+10px)] left-1/2 origin-bottom -translate-x-1/2 whitespace-nowrap rounded-full bg-mosh-invert px-2.5 py-1 text-[12px] font-extrabold leading-none tabular-nums text-mosh-invert-fg shadow-mosh-pop',
                  'transition-[opacity,scale] duration-160 ease-mosh-pop',
                  showValue === 'always'
                    ? 'scale-100 opacity-100'
                    : 'scale-75 opacity-0 group-focus-visible/thumb:scale-100 group-focus-visible/thumb:opacity-100 group-data-[dragging=true]/slider:scale-100 group-data-[dragging=true]/slider:opacity-100',
                )}
              >
                {format(thumbValue)}
              </span>
            ) : null}
          </SliderPrimitive.Thumb>
        ))}
      </SliderPrimitive.Root>
      {marks?.length ? (
        <div aria-hidden className="relative -mt-1 h-4" style={{ marginInline: THUMB / 2 }}>
          {marks.map((mark) => (
            <span
              key={mark.value}
              className="absolute top-0 -translate-x-1/2 whitespace-nowrap text-[11px] font-bold tabular-nums text-mosh-faint"
              style={{ left: `${((mark.value - min) / span) * 100}%` }}
            >
              {mark.label ?? format(mark.value)}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
export { Slider };
export type { SliderMark, SliderProps };
