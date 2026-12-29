'use client';
import { useQuery } from '@tanstack/react-query';
import { meResponse, type MeResponse } from '@/contracts/accounts';
import { apiClient, paths } from '@/features/api';
import { accountTypeFor } from './account-type';
import { meKeys } from './keys';
export function useMe() {
  return useQuery({
    queryKey: meKeys.me,
    queryFn: ({ signal }) => apiClient.request({ method: 'GET', path: paths.me(), response: meResponse, signal }),
  });
}
export function useGenerationGates() {
  const { data } = useMe();
  return data?.gates;
}
export function accountTypeLabel(me: MeResponse): string {
  return accountTypeFor(me);
}
