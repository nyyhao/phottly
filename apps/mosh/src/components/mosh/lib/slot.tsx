import { Children, cloneElement, isValidElement, type ReactNode } from 'react';
export function slotted(
  asChild: boolean | undefined,
  children: ReactNode,
  render: (label: ReactNode) => ReactNode,
): {
  asChild: boolean;
  children: ReactNode;
} {
  if (!asChild) return { asChild: false, children: render(children) };
  const nodes = Children.toArray(children);
  const child = nodes[0];
  if (
    nodes.length === 1 &&
    isValidElement<{
      children?: ReactNode;
    }>(child)
  ) {
    return { asChild: true, children: cloneElement(child, undefined, render(child.props.children)) };
  }
  if (typeof process !== 'undefined' && process.env.NODE_ENV !== 'production') {
    console.warn(
      '[mosh] asChild needs exactly one element child, e.g. <Link>. Rendering the default element instead.',
    );
  }
  return { asChild: false, children: render(children) };
}
