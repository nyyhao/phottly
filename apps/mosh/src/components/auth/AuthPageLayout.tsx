'use client';
import { ReactNode, useEffect } from 'react';
import { ArrowLeft } from '@/components/mosh/icons';
import Link from 'next/link';
import { Button } from '@/components/mosh/button';
import { Ground } from '@/components/mosh/ground';
import { Logo } from '@/components/mosh/logo';
interface AuthPageLayoutProps {
  children: ReactNode;
  title?: string;
  description?: string;
  showBackButton?: boolean;
}
export default function AuthPageLayout({
  children,
  title,
  description,
  showBackButton = true,
}: AuthPageLayoutProps) {
  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);
  return (
    <Ground tone="ink" className="relative flex min-h-[100dvh] flex-col antialiased">
      <header className="border-b border-mosh-line">
        <nav className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-10">
          <Link href="/" aria-label="Phottly home" className="mosh-focus rounded-md text-[34px] text-mosh-fg">
            <Logo />
          </Link>
          {showBackButton && (
            <Button asChild variant="outline" size="sm">
              <Link href="/">
                <ArrowLeft />
                Back
              </Link>
            </Button>
          )}
        </nav>
      </header>

      <div className="relative z-10 mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center gap-6 px-4 py-12 sm:px-6">
        {(title || description) && (
          <div className="text-center">
            {title && (
              <h1 className="mosh-display text-[40px] leading-[0.9] text-mosh-fg sm:text-[52px]">{title}</h1>
            )}
            {description && (
              <p className="mx-auto mt-3 max-w-[340px] text-[14.5px] leading-[1.5] text-mosh-muted">
                {description}
              </p>
            )}
          </div>
        )}

        <div>{children}</div>

        <p className="text-center text-[12px] font-semibold text-mosh-faint">18+ only</p>
      </div>
    </Ground>
  );
}
