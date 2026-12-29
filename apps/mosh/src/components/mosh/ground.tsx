import type { ComponentProps } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cn } from './lib/cn';
import type { Ground as GroundTone } from './lib/tokens';
export type { GroundTone };
type GroundProps = ComponentProps<'div'> & {
  tone?: GroundTone;
  paint?: boolean;
  asChild?: boolean;
};
function Ground({ tone = 'ink', paint = true, asChild = false, className, ...props }: GroundProps) {
  const Comp = asChild ? Slot : 'div';
  return (
    <Comp data-slot="ground" data-ground={tone} className={cn(paint && 'mosh-ground', className)} {...props} />
  );
}
export { Ground };
