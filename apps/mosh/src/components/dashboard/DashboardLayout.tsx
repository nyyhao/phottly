'use client';
import type { ReactNode } from 'react';
import UrlCleaner from '@/components/UrlCleaner';
import { DailyBonusModal } from '@/components/dashboard/DailyBonusModal';
import { FeedbackGiftModal } from '@/components/dashboard/FeedbackGiftModal';
import { StudioMobileBar } from '@/components/riot-studio/StudioMobileBar';
import { StudioSidebar } from '@/components/riot-studio/StudioSidebar';
import { DailyBonusProvider } from '@/providers/DailyBonusContext';
import { FeedbackGiftProvider } from '@/providers/FeedbackGiftContext';
type DashboardLayoutProps = {
  children: ReactNode;
  showSidebar?: boolean;
};
export default function DashboardLayout({ children, showSidebar = true }: DashboardLayoutProps) {
  return (
    <DailyBonusProvider>
      <FeedbackGiftProvider>
        <div data-ground="ink" className="relative flex min-h-0 flex-1 overflow-hidden">
          <UrlCleaner />
          {showSidebar && <StudioSidebar />}

          <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            <StudioMobileBar />
            <main
              className="relative z-[1] flex min-h-0 flex-1 flex-col overflow-hidden"
              style={{ backgroundColor: 'var(--app-bg)', color: 'var(--app-text)' }}
            >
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
