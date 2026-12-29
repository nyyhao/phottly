'use client';
import { Suspense } from 'react';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { WorkflowListPage } from '@/components/workflows/WorkflowListPage';
function WorkflowListBody() {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-5 md:p-8">
      <WorkflowListPage />
    </div>
  );
}
export default function WorkflowHomePage() {
  return (
    <DashboardLayout>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <Suspense fallback={null}>
          <WorkflowListBody />
        </Suspense>
      </div>
    </DashboardLayout>
  );
}
