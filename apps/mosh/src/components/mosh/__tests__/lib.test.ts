import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import './dom-polyfills';
import { triggerIntersection } from './dom-polyfills';
import { composeRefs, useControllableState, useInView } from '@/components/mosh/lib/hooks';
describe('useControllableState', () => {
  it('uncontrolled: manages its own state and calls onChange', () => {
    const onChange = vi.fn();
    const { result } = renderHook(() => useControllableState({ defaultValue: 'a', onChange }));
    expect(result.current[0]).toBe('a');
    act(() => result.current[1]('b'));
    expect(result.current[0]).toBe('b');
    expect(onChange).toHaveBeenCalledWith('b');
  });
  it('controlled: the value prop wins even after setValue is called; onChange still fires', () => {
    const onChange = vi.fn();
    const { result, rerender } = renderHook(
      ({ value }) => useControllableState({ value, defaultValue: 'a', onChange }),
      {
        initialProps: { value: 'x' },
      },
    );
    expect(result.current[0]).toBe('x');
    act(() => result.current[1]('y'));
    expect(onChange).toHaveBeenCalledWith('y');
    expect(result.current[0]).toBe('x');
    rerender({ value: 'y' });
    expect(result.current[0]).toBe('y');
  });
  it('setting the same value again does not call onChange', () => {
    const onChange = vi.fn();
    const { result } = renderHook(() => useControllableState({ defaultValue: 'a', onChange }));
    act(() => result.current[1]('a'));
    expect(onChange).not.toHaveBeenCalled();
  });
  it('accepts an updater function, like useState', () => {
    const { result } = renderHook(() => useControllableState<number>({ defaultValue: 1 }));
    act(() => result.current[1]((prev) => prev + 1));
    expect(result.current[0]).toBe(2);
  });
});
describe('useInView', () => {
  it('starts false, flips to true once the element intersects, and (once=true, the default) stays true', () => {
    const { result } = renderHook(() => useInView<HTMLDivElement>());
    const node = document.createElement('div');
    document.body.appendChild(node);
    act(() => result.current[0](node));
    expect(result.current[1]).toBe(false);
    act(() => triggerIntersection(node, true));
    expect(result.current[1]).toBe(true);
    act(() => triggerIntersection(node, false));
    expect(result.current[1]).toBe(true);
    node.remove();
  });
  it('once=false tracks intersection both ways', () => {
    const { result } = renderHook(() => useInView<HTMLDivElement>({ once: false }));
    const node = document.createElement('div');
    document.body.appendChild(node);
    act(() => result.current[0](node));
    act(() => triggerIntersection(node, true));
    expect(result.current[1]).toBe(true);
    act(() => triggerIntersection(node, false));
    expect(result.current[1]).toBe(false);
    node.remove();
  });
});
describe('composeRefs', () => {
  it('sets an object ref and calls a callback ref with the same node', () => {
    const objectRef = { current: null as HTMLDivElement | null };
    const callbackRef = vi.fn();
    const merged = composeRefs(objectRef, callbackRef);
    const node = document.createElement('div');
    merged(node);
    expect(objectRef.current).toBe(node);
    expect(callbackRef).toHaveBeenCalledWith(node);
  });
  it('tolerates undefined refs in the list', () => {
    const objectRef = { current: null as HTMLDivElement | null };
    const merged = composeRefs(objectRef, undefined);
    const node = document.createElement('div');
    expect(() => merged(node)).not.toThrow();
    expect(objectRef.current).toBe(node);
  });
});
