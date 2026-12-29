import type { ReactNode } from 'react';
import { Ground } from '@/components/mosh/ground';
import { CameraArt } from '@/components/CameraArt';
import { SiteHeader } from '@/components/SiteHeader';
export default function RiotAuthShell({ children }: { children: ReactNode }) {
  return (
    <Ground tone="ink" className="relative flex min-h-dvh flex-col overflow-x-clip">
      <SiteHeader back />
      <main
        id="main"
        className="relative mx-auto grid w-full max-w-[1392px] flex-1 items-center px-5 py-10 sm:px-10 lg:grid-cols-2 lg:gap-16"
      >
        <aside aria-hidden className="relative hidden lg:block">
          <CameraArt />
        </aside>
        <section className="mx-auto w-full max-w-[450px]">{children}</section>
      </main>
    </Ground>
  );
}
