'use client';
import { Suspense } from 'react';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { AssetsBrowser } from '@/components/assets/AssetsBrowser';
export default function AssetsPage() {
  return (
    <DashboardLayout>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <Suspense fallback={null}>
          <AssetsBrowser />
        </Suspense>
      </div>
    </DashboardLayout>
  );
}
