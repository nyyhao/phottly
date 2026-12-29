'use client';
import type { ReactNode } from 'react';
import UrlCleaner from '@/components/UrlCleaner';
import { DailyBonusModal } from '@/components/dashboard/DailyBonusModal';
import { FeedbackGiftModal } from '@/components/dashboard/FeedbackGiftModal';
import { DailyBonusProvider } from '@/providers/DailyBonusContext';
import { FeedbackGiftProvider } from '@/providers/FeedbackGiftContext';
import { StudioMobileBar } from './StudioMobileBar';
import { StudioSidebar } from './StudioSidebar';
export default function RiotStudioShell({ children }: { children: ReactNode }) {
  return (
    <DailyBonusProvider>
      <FeedbackGiftProvider>
        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          <UrlCleaner />
          <StudioSidebar />

          <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            <StudioMobileBar />
            <main className="relative z-[1] flex min-h-0 flex-1 flex-col overflow-hidden bg-mosh-bg text-mosh-fg">
              <div className="h-14 w-full shrink-0 lg:hidden" />
              {children}
            </main>
          </div>

          <DailyBonusModal />
          <FeedbackGiftModal />
        </div>
      </FeedbackGiftProvider>
    </DailyBonusProvider>
  );
}
