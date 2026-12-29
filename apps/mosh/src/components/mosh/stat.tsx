import type { ComponentProps, ReactNode } from 'react';
import { ArrowDownRight, ArrowRight, ArrowUpRight } from './icons';
import { cn } from './lib/cn';
import { Badge } from './badge';
type StatDelta = {
  value: ReactNode;
  direction: 'up' | 'down' | 'flat';
  positive?: boolean;
  label?: string;
};
type StatProps = Omit<ComponentProps<'dl'>, 'children'> & {
  label: ReactNode;
  value: ReactNode;
  unit?: ReactNode;
  delta?: StatDelta;
  hint?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
};
const VALUE_SIZE = {
  sm: 'text-[32px] @[220px]:text-[38px]',
  md: 'text-[40px] @[220px]:text-[52px]',
  lg: 'text-[52px] @[260px]:text-[72px] @[420px]:text-[96px]',
} as const;
function Stat({ label, value, unit, delta, hint, size = 'md', className, ...props }: StatProps) {
  const positive = delta ? (delta.positive ?? delta.direction !== 'down') : true;
  const DeltaIcon =
    delta?.direction === 'up' ? ArrowUpRight : delta?.direction === 'down' ? ArrowDownRight : ArrowRight;
  return (
    <dl data-slot="stat" className={cn('@container flex min-w-0 flex-col gap-2.5', className)} {...props}>
      <dt className="mosh-kicker text-[10.5px] text-mosh-faint">{label}</dt>
      <dd className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-2">
        <span className={cn('mosh-display leading-[0.85] tabular-nums text-mosh-fg', VALUE_SIZE[size])}>
          {value}
        </span>
        {unit ? <span className="text-[14px] font-bold text-mosh-muted">{unit}</span> : null}
        {delta ? (
          <Badge
            variant={delta.direction === 'flat' ? 'soft' : positive ? 'pink' : 'danger'}
            size="sm"
            className="self-center"
          >
            <DeltaIcon strokeWidth={3} />
            {delta.value}
            {delta.label ? <span className="sr-only"> {delta.label}</span> : null}
          </Badge>
        ) : null}
      </dd>
      {hint ? <dd className="text-[13px] font-medium leading-snug text-mosh-muted">{hint}</dd> : null}
    </dl>
  );
}
type StatGroupProps = ComponentProps<'div'> & {
  columns?: 2 | 3 | 4;
};
const WIDE = {
  2: '@lg:gap-0 @lg:divide-x @lg:divide-mosh-line @lg:[&>*]:px-8 @lg:[&>*:first-child]:pl-0 @lg:[&>*:last-child]:pr-0',
  3: '@2xl:grid-cols-3 @2xl:gap-0 @2xl:divide-x @2xl:divide-mosh-line @2xl:[&>*]:px-8 @2xl:[&>*:first-child]:pl-0 @2xl:[&>*:last-child]:pr-0 @2xl:[&>*:last-child:nth-child(odd)]:col-span-1',
  4: '@3xl:grid-cols-4 @3xl:gap-0 @3xl:divide-x @3xl:divide-mosh-line @3xl:[&>*]:px-8 @3xl:[&>*:first-child]:pl-0 @3xl:[&>*:last-child]:pr-0 @3xl:[&>*:last-child:nth-child(odd)]:col-span-1',
} as const;
function StatGroup({ columns = 4, className, ...props }: StatGroupProps) {
  return (
    <div data-slot="stat-group" className="@container w-full">
      <div
        className={cn(
          'grid grid-cols-2 gap-x-6 gap-y-8 [&>*:last-child:nth-child(odd)]:col-span-2',
          WIDE[columns],
          className,
        )}
        {...props}
      />
    </div>
  );
}
export { Stat, StatGroup };
export type { StatDelta, StatGroupProps, StatProps };
