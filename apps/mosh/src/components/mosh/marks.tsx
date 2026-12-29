'use client';
import type { ComponentProps, CSSProperties, ReactNode } from 'react';
import { cn } from './lib/cn';
import { Doodle, type DoodleKind } from './doodle';
import { useInView } from './lib/hooks';
type MarkBaseProps = {
  children: ReactNode;
  color?: string;
  draw?: boolean;
  drawDuration?: number;
  className?: string;
};
function useDrawState(draw: boolean) {
  const [ref, inView] = useInView<HTMLSpanElement>({ threshold: 0.6 });
  return [ref, draw ? (inView ? 'on' : 'armed') : undefined] as const;
}
function markStyle(color: string | undefined, drawDuration: number | undefined, style?: CSSProperties) {
  return {
    ...(color ? { '--mosh-mark-color': color } : null),
    ...(drawDuration ? { '--mosh-draw-duration': `${drawDuration}ms` } : null),
    ...style,
  } as CSSProperties;
}
function Highlight({ children, color, draw = false, drawDuration, className }: MarkBaseProps) {
  const [ref, state] = useDrawState(draw);
  return (
    <span
      ref={ref}
      data-slot="highlight"
      data-draw={state}
      className={cn('mosh-hl', className)}
      style={markStyle(color, drawDuration)}
    >
      {children}
    </span>
  );
}
function Strike({ children, color, draw = false, drawDuration, className }: MarkBaseProps) {
  const [ref, state] = useDrawState(draw);
  return (
    <span
      ref={ref}
      data-slot="strike"
      data-draw={state}
      className={cn('mosh-strike', className)}
      style={markStyle(color, drawDuration)}
    >
      {children}
    </span>
  );
}
type ShapeMarkProps = MarkBaseProps & {
  stroke?: number;
};
function DoodleAround({
  kind,
  children,
  color,
  draw = false,
  drawDuration,
  stroke = 4,
  className,
  doodleClassName,
}: ShapeMarkProps & {
  kind: DoodleKind;
  doodleClassName: string;
}) {
  return (
    <span data-slot={`mark-${kind}`} className={cn('relative inline-block whitespace-nowrap', className)}>
      {children}
      <Doodle
        kind={kind}
        stroke={stroke}
        draw={draw}
        drawDuration={drawDuration}
        className={cn('pointer-events-none absolute text-mosh-doodle', doodleClassName)}
        style={color ? { color } : undefined}
      />
    </span>
  );
}
function Circled(props: ShapeMarkProps) {
  return (
    <DoodleAround
      {...props}
      kind="circle"
      doodleClassName="-inset-x-[0.22em] -inset-y-[0.16em] h-[calc(100%+0.32em)] w-[calc(100%+0.44em)]"
    />
  );
}
function Scribbled(props: ShapeMarkProps) {
  return <DoodleAround {...props} kind="scribble" doodleClassName="-bottom-[0.16em] left-0 h-[0.3em] w-full" />;
}
function Underlined(props: ShapeMarkProps) {
  return <DoodleAround {...props} kind="underline" doodleClassName="-bottom-[0.12em] left-0 h-[0.2em] w-full" />;
}
type NoteProps = ComponentProps<'span'> & {
  rotate?: number;
  color?: string;
};
function Note({ rotate = -4, color, className, style, ...props }: NoteProps) {
  return (
    <span
      data-slot="note"
      className={cn(
        'mosh-pen inline-block rotate-(--mosh-rot) whitespace-pre-line text-balance text-mosh-pen',
        className,
      )}
      style={{ '--mosh-rot': `${rotate}deg`, ...(color ? { color } : null), ...style } as CSSProperties}
      {...props}
    />
  );
}
export { Circled, Highlight, Note, Scribbled, Strike, Underlined };
