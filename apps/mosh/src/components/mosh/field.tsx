'use client';
import { createContext, useContext, useId, useMemo, type ComponentProps, type ReactNode } from 'react';
import * as LabelPrimitive from '@radix-ui/react-label';
import { CircleAlert } from './icons';
import { cn } from './lib/cn';
type FieldContextValue = {
  controlId: string;
  labelId: string;
  hintId?: string;
  errorId?: string;
  invalid: boolean;
  required: boolean;
  disabled: boolean;
};
const FieldContext = createContext<FieldContextValue | null>(null);
type ControlA11yProps = {
  id?: string;
  disabled?: boolean;
  required?: boolean;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean | 'true' | 'false' | 'grammar' | 'spelling';
  'aria-label'?: string;
  'aria-labelledby'?: string;
};
function useFieldControl(props: ControlA11yProps) {
  const field = useContext(FieldContext);
  const describedBy =
    [field?.hintId, field?.errorId, props['aria-describedby']].filter(Boolean).join(' ') || undefined;
  const invalid = props['aria-invalid'] === true || props['aria-invalid'] === 'true' || Boolean(field?.invalid);
  const disabled = props.disabled ?? field?.disabled ?? false;
  const required = props.required ?? field?.required ?? false;
  return {
    invalid,
    disabled,
    required,
    controlProps: {
      id: props.id ?? field?.controlId,
      'aria-describedby': describedBy,
      'aria-invalid': invalid || undefined,
    },
    groupProps: {
      'aria-labelledby': props['aria-labelledby'] ?? (props['aria-label'] ? undefined : field?.labelId),
      'aria-describedby': describedBy,
    },
  };
}
type LabelProps = ComponentProps<typeof LabelPrimitive.Root> & {
  required?: boolean;
  optional?: boolean;
};
function Label({ className, required, optional, children, ...props }: LabelProps) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      className={cn(
        'inline-flex select-none items-baseline gap-1.5 text-[13px] font-bold leading-tight text-mosh-fg peer-disabled:cursor-not-allowed peer-disabled:opacity-45',
        className,
      )}
      {...props}
    >
      {children}
      {required ? (
        <span aria-hidden className="text-mosh-accent-text">
          *
        </span>
      ) : null}
      {optional ? <span className="text-[12px] font-semibold text-mosh-faint">Optional</span> : null}
    </LabelPrimitive.Root>
  );
}
function FieldHint({ className, ...props }: ComponentProps<'p'>) {
  return (
    <p data-slot="field-hint" className={cn('text-[12.5px] leading-snug text-mosh-faint', className)} {...props} />
  );
}
function FieldError({ className, children, ...props }: ComponentProps<'p'>) {
  return (
    <p
      data-slot="field-error"
      className={cn(
        'flex items-start gap-1.5 text-[12.5px] font-bold leading-snug text-mosh-danger-text',
        className,
      )}
      {...props}
    >
      <CircleAlert aria-hidden className="mt-px size-3.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
type FieldProps = Omit<ComponentProps<'div'>, 'children'> & {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  optional?: boolean;
  disabled?: boolean;
  aside?: ReactNode;
  orientation?: 'vertical' | 'horizontal';
  controlId?: string;
  children: ReactNode;
};
function Field({
  label,
  hint,
  error,
  required = false,
  optional = false,
  disabled = false,
  aside,
  orientation = 'vertical',
  controlId,
  className,
  children,
  ...props
}: FieldProps) {
  const autoId = useId();
  const id = controlId ?? `${autoId}-control`;
  const invalid = Boolean(error);
  const showHint = Boolean(hint) && !invalid;
  const context = useMemo<FieldContextValue>(
    () => ({
      controlId: id,
      labelId: `${autoId}-label`,
      hintId: showHint ? `${autoId}-hint` : undefined,
      errorId: invalid ? `${autoId}-error` : undefined,
      invalid,
      required,
      disabled,
    }),
    [id, autoId, showHint, invalid, required, disabled],
  );
  const labelRow =
    label || aside ? (
      <div className="flex min-w-0 items-baseline justify-between gap-3">
        {label ? (
          <Label
            id={context.labelId}
            htmlFor={id}
            required={required}
            optional={optional}
            className={cn(disabled && 'opacity-45')}
          >
            {label}
          </Label>
        ) : (
          <span />
        )}
        {aside ? (
          <span className="shrink-0 text-[12px] font-semibold tabular-nums text-mosh-faint">{aside}</span>
        ) : null}
      </div>
    ) : null;
  const messages = (
    <>
      {showHint ? <FieldHint id={context.hintId}>{hint}</FieldHint> : null}
      {invalid ? (
        <FieldError id={context.errorId} role="alert">
          {error}
        </FieldError>
      ) : null}
    </>
  );
  return (
    <FieldContext.Provider value={context}>
      {orientation === 'horizontal' ? (
        <div
          data-slot="field"
          data-orientation="horizontal"
          data-invalid={invalid || undefined}
          className={cn('grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5', className)}
          {...props}
        >
          <div className="flex min-w-0 flex-col gap-1">
            {labelRow}
            {showHint ? <FieldHint id={context.hintId}>{hint}</FieldHint> : null}
          </div>
          <div data-slot="field-control" className={cn('justify-self-end', invalid && 'animate-mosh-shake')}>
            {children}
          </div>
          {invalid ? (
            <FieldError id={context.errorId} role="alert" className="col-span-2">
              {error}
            </FieldError>
          ) : null}
        </div>
      ) : (
        <div
          data-slot="field"
          data-orientation="vertical"
          data-invalid={invalid || undefined}
          className={cn('flex min-w-0 flex-col gap-2', className)}
          {...props}
        >
          {labelRow}
          <div data-slot="field-control" className={cn('min-w-0', invalid && 'animate-mosh-shake')}>
            {children}
          </div>
          {messages}
        </div>
      )}
    </FieldContext.Provider>
  );
}
export { Field, FieldError, FieldHint, Label, useFieldControl };
export type { FieldProps, LabelProps };
