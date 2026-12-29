'use client';
import { useCallback } from 'react';
import { useSyncExternalStore } from 'react';
import { preferencesResponse } from '@/contracts/accounts';
import { apiClient, paths } from '@/features/api';
import { type AppPreferences, DEFAULT_APP_PREFERENCES, sanitizeAppPreferences } from './app-preferences';
const CACHE_KEY = 'app_preferences_cache_v1';
let state: AppPreferences = DEFAULT_APP_PREFERENCES;
let initStarted = false;
const listeners = new Set<() => void>();
function emit() {
  for (const listener of listeners) listener();
}
function readCache(): AppPreferences {
  if (typeof window === 'undefined') return DEFAULT_APP_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (raw) return sanitizeAppPreferences(JSON.parse(raw));
  } catch {}
  return DEFAULT_APP_PREFERENCES;
}
function writeCache(prefs: AppPreferences) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(prefs));
  } catch {}
}
function setState(next: AppPreferences) {
  if (JSON.stringify(next) === JSON.stringify(state)) return;
  state = next;
  writeCache(state);
  emit();
}
async function hydrateFromServer() {
  try {
    const data = await apiClient.request({
      method: 'GET',
      path: paths.mePreferences(),
      response: preferencesResponse,
    });
    setState(sanitizeAppPreferences(data));
  } catch {}
}
function ensureInit() {
  if (initStarted) return;
  initStarted = true;
  setState(readCache());
  void hydrateFromServer();
}
function subscribe(callback: () => void) {
  listeners.add(callback);
  ensureInit();
  return () => {
    listeners.delete(callback);
  };
}
function getSnapshot(): AppPreferences {
  return state;
}
function getServerSnapshot(): AppPreferences {
  return DEFAULT_APP_PREFERENCES;
}
function patchAppPreferences(patch: Partial<AppPreferences>) {
  setState(sanitizeAppPreferences({ ...state, ...patch }));
  void apiClient
    .request({
      method: 'PATCH',
      path: paths.mePreferences(),
      body: patch,
      response: preferencesResponse,
    })
    .catch(() => {});
}
export function useAppPreferences(): AppPreferences {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
export function useAppPreferenceToggle(key: keyof AppPreferences): [boolean, (value: boolean) => void] {
  const prefs = useAppPreferences();
  const set = useCallback(
    (value: boolean) => patchAppPreferences({ [key]: value } as Partial<AppPreferences>),
    [key],
  );
  return [Boolean(prefs[key]), set];
}
