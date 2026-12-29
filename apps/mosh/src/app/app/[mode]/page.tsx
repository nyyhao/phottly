'use client';
import { notFound } from 'next/navigation';
import { Suspense, use } from 'react';
import RiotStudioShell from '@/components/riot-studio/RiotStudioShell';
import { Spinner } from '@/components/mosh/spinner';
import { useIsModeVisible } from '@/modes/_kit/mode-visibility';
import { modeScreenBySlug } from '@/modes/_kit/screens';
import { MODE_SCREEN_COMPONENTS } from '@/modes/_registry/client/screens';
export default function ModePage({
  params,
}: {
  params: Promise<{
    mode: string;
  }>;
}) {
  const { mode } = use(params);
  const isModeVisible = useIsModeVisible();
  const screen = modeScreenBySlug(mode);
  const Screen = screen && isModeVisible(screen.key) ? MODE_SCREEN_COMPONENTS[screen.key] : undefined;
  if (!Screen) notFound();
  return (
    <RiotStudioShell>
      <Suspense
        fallback={
          <div className="flex min-h-0 flex-1 items-center justify-center">
            <Spinner size="xl" label="Loading" className="text-mosh-accent-text" />
          </div>
        }
      >
        <Screen />
      </Suspense>
    </RiotStudioShell>
  );
}
