'use client';
import { useCallback, useEffect, useMemo } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { VALID_TABS } from './studio.constants';
export function useStudioTab(isAdmin: boolean) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const tabParam = searchParams.get('tab');
  const activeTab = useMemo(() => {
    const tab = tabParam && VALID_TABS.has(tabParam) ? tabParam : 'conversation';
    if (tab === 'provider-stats' && !isAdmin) return 'conversation';
    return tab;
  }, [tabParam, isAdmin]);
  const navigateTab = useCallback(
    (tab: string) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set('tab', tab);
      router.push(`${pathname}?${params.toString()}`);
    },
    [searchParams, router, pathname],
  );
  useEffect(() => {
    if (tabParam === 'provider-stats' && !isAdmin) {
      navigateTab('conversation');
    }
  }, [tabParam, isAdmin, navigateTab]);
  return { activeTab, navigateTab };
}
