'use client';
import { Suspense } from 'react';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { Spinner } from '@/components/mosh/spinner';
import CreateTool from './CreateTool';
export default function CreatePage() {
  return (
    <DashboardLayout>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <Suspense
          fallback={
            <div className="flex min-h-0 flex-1 items-center justify-center">
              <Spinner size="xl" label="Loading" className="text-mosh-accent-text" />
            </div>
          }
        >
          <CreateTool />
        </Suspense>
      </div>
    </DashboardLayout>
  );
}
