'use client';
import { Suspense } from 'react';
import RiotStudioShell from '@/components/riot-studio/RiotStudioShell';
import StudioTool from '@/components/studio/StudioTool';
import { Spinner } from '@/components/mosh/spinner';
export default function AIStudioPage() {
  return (
    <RiotStudioShell>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <Suspense
          fallback={
            <div className="flex min-h-0 flex-1 items-center justify-center">
              <Spinner size="xl" label="Loading" className="text-mosh-accent-text" />
            </div>
          }
        >
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <StudioTool />
          </div>
        </Suspense>
      </div>
    </RiotStudioShell>
  );
}
