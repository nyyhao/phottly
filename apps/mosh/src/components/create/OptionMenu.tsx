'use client';
import { useState, type ComponentType, type CSSProperties } from 'react';
import { ChoiceCard, ChoiceCards } from '@/components/mosh/choice-cards';
import { FieldButton } from '@/components/mosh/field-button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/mosh/popover';
type OptionMenuItem<T extends string> = {
  value: T;
  label: string;
  description?: string;
  icon?: ComponentType<{
    className?: string;
    strokeWidth?: number;
  }>;
};
export function OptionMenu<T extends string>({
  label,
  value,
  options,
  onChange,
  size = 'md',
  placement = 'up',
  menuWidth = 264,
  className,
  disabled = false,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<OptionMenuItem<T>>;
  onChange: (value: T) => void;
  size?: 'md' | 'sm';
  placement?: 'up' | 'down';
  menuWidth?: number;
  className?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const active = options.find((option) => option.value === value) ?? options[0];
  const ActiveIcon = active?.icon;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <FieldButton
          caption={label}
          value={active?.label ?? ''}
          thumb={ActiveIcon ? <ActiveIcon /> : undefined}
          size={size === 'sm' ? 'md' : 'lg'}
          disabled={disabled}
          className={className}
        />
      </PopoverTrigger>
      <PopoverContent
        side={placement === 'up' ? 'top' : 'bottom'}
        align="start"
        sideOffset={10}
        style={{ width: menuWidth, maxWidth: 'calc(100vw - 24px)' } as CSSProperties}
        className="max-h-[min(420px,var(--radix-popover-content-available-height))] overflow-y-auto overscroll-contain p-2"
      >
        <ChoiceCards
          aria-label={label}
          value={value}
          onValueChange={(next) => {
            onChange(next as T);
            setOpen(false);
          }}
        >
          {options.map((option) => {
            const Icon = option.icon;
            return (
              <ChoiceCard
                key={option.value}
                value={option.value}
                title={option.label}
                description={option.description}
                media={Icon ? <Icon /> : undefined}
              />
            );
          })}
        </ChoiceCards>
      </PopoverContent>
    </Popover>
  );
}
