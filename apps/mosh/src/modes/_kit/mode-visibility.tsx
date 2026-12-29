'use client';
import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import type { StartableModeKey } from '../_registry/keys';
type VisibleModes = {
  modes: readonly StartableModeKey[];
  models: Partial<Record<StartableModeKey, readonly string[]>>;
};
const VisibleModesContext = createContext<VisibleModes | null>(null);

export function VisibleModesProvider({ modes, models, children }: VisibleModes & { children: ReactNode }) {
  const value = useMemo(() => ({ modes, models }), [modes, models]);
  return <VisibleModesContext.Provider value={value}>{children}</VisibleModesContext.Provider>;
}
export type IsModeVisible = (key: StartableModeKey) => boolean;
export function useIsModeVisible(): IsModeVisible {
  const visible = useContext(VisibleModesContext);
  return useCallback((key) => visible === null || visible.modes.includes(key), [visible]);
}
export type IsModelVisible = (key: StartableModeKey, model: string) => boolean;
export function useIsModelVisible(): IsModelVisible {
  const visible = useContext(VisibleModesContext);
  return useCallback((key, model) => visible === null || !!visible.models[key]?.includes(model), [visible]);
}
