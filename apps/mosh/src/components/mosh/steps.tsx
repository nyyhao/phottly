'use client';
import { Children, createContext, useContext, type ComponentProps, type ReactNode } from 'react';
import { cn } from './lib/cn';
import { Doodle } from './doodle';
type StepStatus = 'complete' | 'current' | 'upcoming';
type StepsOrientation = 'auto' | 'horizontal' | 'vertical';
const LAYOUT = {
  list: {
    vertical: 'flex-col',
    horizontal: 'flex-row items-start',
    auto: 'flex-col @xl/steps:flex-row @xl/steps:items-start',
  },
  item: {
    vertical: 'flex-row gap-4',
    horizontal: 'flex-col',
    auto: 'flex-row gap-4 @xl/steps:flex-col @xl/steps:gap-0',
  },
  itemGrow: {
    vertical: '',
    horizontal: 'flex-1',
    auto: '@xl/steps:flex-1',
  },
  rail: {
    vertical: 'flex-col self-stretch',
    horizontal: 'flex-row',
    auto: 'flex-col self-stretch @xl/steps:flex-row @xl/steps:self-auto',
  },
  connector: {
    vertical: 'my-2 min-h-4 w-0.5 flex-1',
    horizontal: 'mx-3 h-0.5 flex-1',
    auto: 'my-2 min-h-4 w-0.5 flex-1 @xl/steps:mx-3 @xl/steps:my-0 @xl/steps:h-0.5 @xl/steps:min-h-0 @xl/steps:w-auto',
  },
  fillOrigin: {
    vertical: 'origin-top',
    horizontal: 'origin-left',
    auto: 'origin-top @xl/steps:origin-left',
  },
  fillEmpty: {
    vertical: 'scale-y-0',
    horizontal: 'scale-x-0',
    auto: 'scale-y-0 @xl/steps:scale-x-0 @xl/steps:scale-y-100',
  },
  text: {
    vertical: 'pt-2',
    horizontal: 'pr-4 pt-3',
    auto: 'pt-2 @xl/steps:pr-4 @xl/steps:pt-3',
  },
  textGap: {
    vertical: 'pb-7',
    horizontal: '',
    auto: 'pb-7 @xl/steps:pb-0',
  },
} as const;
type StepContextValue = {
  index: number;
  status: StepStatus;
  last: boolean;
  orientation: StepsOrientation;
};
const StepContext = createContext<StepContextValue | null>(null);
type StepsProps = Omit<ComponentProps<'ol'>, 'children'> & {
  current: number;
  orientation?: StepsOrientation;
  children: ReactNode;
};
function Steps({
  current,
  orientation = 'auto',
  className,
  children,
  'aria-label': ariaLabel = 'Progress',
  ...props
}: StepsProps) {
  const items = Children.toArray(children);
  return (
    <div data-slot="steps" className="@container/steps w-full min-w-0">
      <ol aria-label={ariaLabel} className={cn('flex', LAYOUT.list[orientation], className)} {...props}>
        {items.map((child, index) => (
          <StepContext.Provider
            key={index}
            value={{
              index,
              status: index < current ? 'complete' : index === current ? 'current' : 'upcoming',
              last: index === items.length - 1,
              orientation,
            }}
          >
            {child}
          </StepContext.Provider>
        ))}
      </ol>
    </div>
  );
}
const STATUS_LABEL: Record<StepStatus, string> = {
  complete: 'done',
  current: 'in progress',
  upcoming: 'not started',
};
type StepProps = Omit<ComponentProps<'li'>, 'title'> & {
  title: ReactNode;
  description?: ReactNode;
};
function Step({ title, description, className, ...props }: StepProps) {
  const context = useContext(StepContext);
  if (!context) throw new Error('Step must be used inside <Steps>');
  const { index, status, last, orientation } = context;
  return (
    <li
      data-slot="step"
      data-status={status}
      aria-current={status === 'current' ? 'step' : undefined}
      className={cn(
        'relative flex min-w-0',
        LAYOUT.item[orientation],
        !last && LAYOUT.itemGrow[orientation],
        className,
      )}
      {...props}
    >
      <div className={cn('flex shrink-0 items-center', LAYOUT.rail[orientation])}>
        <span
          data-slot="step-marker"
          className={cn(
            'relative grid size-10 shrink-0 place-items-center rounded-full transition-[background-color,color,box-shadow] duration-320 ease-mosh-out',
            status === 'complete' && 'bg-mosh-primary text-mosh-primary-fg',
            status === 'current' &&
              'bg-mosh-invert text-mosh-invert-fg shadow-[0_0_0_5px_var(--mosh-accent-soft)]',
            status === 'upcoming' && 'text-mosh-faint ring-2 ring-inset ring-mosh-line-strong',
          )}
        >
          {status === 'complete' ? (
            <Doodle kind="check" draw="mount" drawDuration={420} stroke={3.5} className="size-[18px]" />
          ) : (
            <span className="mosh-display text-[17px] leading-none tabular-nums">{index + 1}</span>
          )}
        </span>
        {!last ? (
          <span
            aria-hidden
            data-slot="step-connector"
            className={cn(
              'relative overflow-hidden rounded-full bg-mosh-line-strong',
              LAYOUT.connector[orientation],
            )}
          >
            <span
              className={cn(
                'absolute inset-0 rounded-full bg-mosh-primary transition-[scale] duration-500 ease-mosh-out motion-reduce:transition-none',
                LAYOUT.fillOrigin[orientation],
                status === 'complete' ? 'scale-100' : LAYOUT.fillEmpty[orientation],
              )}
            />
          </span>
        ) : null}
      </div>
      <div className={cn('min-w-0', LAYOUT.text[orientation], !last && LAYOUT.textGap[orientation])}>
        <p
          className={cn(
            'text-[14.5px] font-bold leading-snug',
            status === 'upcoming' ? 'text-mosh-muted' : 'text-mosh-fg',
          )}
        >
          {title}
          <span className="sr-only">, {STATUS_LABEL[status]}</span>
        </p>
        {description ? (
          <p className="mt-1 max-w-[34ch] text-[13px] leading-snug text-mosh-muted">{description}</p>
        ) : null}
      </div>
    </li>
  );
}
export { Step, Steps };
export type { StepProps, StepsProps };
