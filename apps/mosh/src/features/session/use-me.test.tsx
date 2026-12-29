import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { MeResponse } from '@/contracts/accounts';
import { ApiError } from '@/features/api';
import { stubApiClient, createQueryWrapper } from '@/features/api/testing';
import { meKeys } from './keys';
import { useGenerationGates, useMe } from './use-me';
const meFixture: MeResponse = {
  userId: '11111111-1111-4111-8111-111111111111',
  audience: 'woman',
  audienceSetAt: '2026-01-01T00:00:00.000Z',
  onboarded: true,
  onboardedAt: '2026-01-01T00:00:00.000Z',
  consents: {
    terms: {
      decision: 'granted',
      version: '1.0',
      providers: [],
      dataCategories: [],
      decidedAt: '2026-01-01T00:00:00.000Z',
    },
    ai_data_processing: {
      decision: 'granted',
      version: '1.0',
      providers: ['openai'],
      dataCategories: ['images'],
      decidedAt: '2026-01-01T00:00:00.000Z',
    },
  },
  age: {
    method: 'birth_date',
    birthDateOnFile: true,
    verifiedAt: '2026-01-01T00:00:00.000Z',
    meetsMinimumAge: true,
  },
  preferences: {
    emailGenerationComplete: true,
    productUpdates: false,
    saveUploadedSelfies: true,
    defaultAspectRatio: '3:4',
    haptics: true,
    reduceMotion: false,
    hideFailedGenerations: false,
    studioTourSeenAt: null,
  },
  teaser: { claimed: false, claimedAt: null, runId: null },
  email: 'member@example.com',
  displayName: 'Member',
  registeredAt: '2025-12-01T00:00:00.000Z',
  role: 'member',
  gates: { aiConsent: true, age: true },
  subscription: { hasActiveSubscription: false },
  creditsBalance: 250,
};
describe('useMe', () => {
  it('requests GET /api/v1/me and returns the parsed account', async () => {
    const request = stubApiClient(() => meFixture);
    const { result } = renderHook(() => useMe(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(request).toHaveBeenCalledWith(expect.objectContaining({ method: 'GET', path: '/api/v1/me' }));
    expect(result.current.data?.userId).toBe(meFixture.userId);
    expect(result.current.data?.creditsBalance).toBe(250);
  });
  it('surfaces the query error when /me fails', async () => {
    stubApiClient(() => Promise.reject(new ApiError({ status: 500, code: 'x', message: 'boom' })));
    const { result } = renderHook(() => useMe(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect((result.current.error as ApiError).status).toBe(500);
  });
});
describe('useGenerationGates', () => {
  it('exposes the server-evaluated account gates', async () => {
    stubApiClient(() => ({ ...meFixture, gates: { aiConsent: false, age: true } }));
    const { result } = renderHook(() => useGenerationGates(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current).toEqual({ aiConsent: false, age: true }));
  });
});
describe('meKeys', () => {
  it('is the single key the layout hydrates and mutations invalidate', () => {
    expect(meKeys.me).toEqual(['me']);
  });
});
