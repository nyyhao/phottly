'use client';
import type { ComponentProps, ReactNode } from 'react';
import * as RadioGroupPrimitive from '@radix-ui/react-radio-group';
import { Check } from './icons';
import { cn } from './lib/cn';
import { useFieldControl } from './field';
type ChoiceCardsProps = ComponentProps<typeof RadioGroupPrimitive.Root> & {
  layout?: 'list' | 'grid';
};
function ChoiceCards({
  layout = 'list',
  className,
  disabled: disabledProp,
  required: requiredProp,
  'aria-label': ariaLabel,
  'aria-labelledby': labelledBy,
  'aria-describedby': describedBy,
  ...props
}: ChoiceCardsProps) {
  const { disabled, required, groupProps } = useFieldControl({
    disabled: disabledProp,
    required: requiredProp,
    'aria-label': ariaLabel,
    'aria-labelledby': labelledBy,
    'aria-describedby': describedBy,
  });
  return (
    <div className="@container w-full">
      <RadioGroupPrimitive.Root
        data-slot="choice-cards"
        data-layout={layout}
        disabled={disabled}
        required={required}
        aria-label={ariaLabel}
        {...groupProps}
        className={cn(
          layout === 'grid' ? 'grid grid-cols-1 gap-2 @md:grid-cols-2 @2xl:grid-cols-3' : 'flex flex-col gap-1.5',
          className,
        )}
        {...props}
      />
    </div>
  );
}
type ChoiceCardProps = Omit<ComponentProps<typeof RadioGroupPrimitive.Item>, 'title' | 'children'> & {
  title: ReactNode;
  description?: ReactNode;
  meta?: ReactNode;
  media?: ReactNode;
  badge?: ReactNode;
};
function ChoiceCard({ title, description, meta, media, badge, className, ...props }: ChoiceCardProps) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="choice-card"
      className={cn(
        'group/card relative flex w-full cursor-pointer items-start gap-3 rounded-[18px] p-3 text-left text-mosh-fg',
        'bg-mosh-fg/4 ring-1 ring-inset ring-mosh-line',
        'transition-[background-color,color,box-shadow,scale] duration-160 ease-mosh-pop hover:bg-mosh-fg/8 active:scale-[0.985]',
        'mosh-focus',
        'data-[state=checked]:bg-mosh-invert data-[state=checked]:text-mosh-invert-fg data-[state=checked]:ring-transparent data-[state=checked]:shadow-[0_10px_24px_-14px_rgb(0_0_0/0.55)]',
        'disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100',
        className,
      )}
      {...props}
    >
      {media != null ? (
        <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-[12px] bg-mosh-fg/8 group-data-[state=checked]/card:mosh-on-invert [&>img]:size-full [&>img]:object-cover [&_svg]:size-5">
          {media}
        </span>
      ) : null}

      <span className="min-w-0 flex-1 py-0.5 group-data-[state=checked]/card:mosh-on-invert">
        <span className="flex items-baseline justify-between gap-3">
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-[14.5px] font-extrabold leading-tight">{title}</span>
            {badge}
          </span>
          {meta != null ? (
            <span className="shrink-0 text-[12.5px] font-bold tabular-nums opacity-70">{meta}</span>
          ) : null}
        </span>
        {description ? (
          <span className="mt-1 block text-[13px] leading-snug opacity-70">{description}</span>
        ) : null}
      </span>
      <span
        aria-hidden
        className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ring-2 ring-inset ring-mosh-line-strong transition-[background-color,box-shadow] duration-160 group-data-[state=checked]/card:bg-mosh-pink group-data-[state=checked]/card:text-mosh-ink group-data-[state=checked]/card:ring-transparent"
      >
        <Check className="size-3 scale-0 transition-[scale] duration-220 ease-mosh-pop group-data-[state=checked]/card:scale-100" />
      </span>
    </RadioGroupPrimitive.Item>
  );
}
export { ChoiceCard, ChoiceCards };
export type { ChoiceCardProps, ChoiceCardsProps };
