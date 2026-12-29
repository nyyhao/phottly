'use client';
import { useEffect, useMemo } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
export default function UrlCleaner() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const checkoutFlag = useMemo(() => searchParams.get('checkout'), [searchParams]);
  useEffect(() => {
    if (checkoutFlag !== 'success' && checkoutFlag !== 'cancel') {
      return;
    }
    const fallbackPath = '/app/ai-studio';
    const targetPath = pathname ?? fallbackPath;
    router.replace(targetPath);
  }, [checkoutFlag, pathname, router]);
  return null;
}
