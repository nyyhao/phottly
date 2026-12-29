import Link from 'next/link';
import { Button } from './mosh/button';
import { Logo } from './mosh/logo';
import { ArrowLeft, ArrowUpRight } from './mosh/icons';
export function SiteHeader({ back = false, home = false }: { back?: boolean; home?: boolean }) {
  return (
    <header className="relative z-10 border-b border-mosh-line">
      <nav
        aria-label="Main"
        className="mx-auto flex h-[76px] max-w-[1480px] items-center justify-between gap-5 px-5 sm:px-10 lg:h-[90px] lg:px-16"
      >
        <Link
          href="/"
          aria-label="Phottly home"
          className="mosh-focus rounded text-[38px] leading-none text-mosh-fg sm:text-[44px]"
        >
          <Logo />
        </Link>
        {back ? (
          <Button asChild size="sm" variant="outline">
            <Link href="/">
              <ArrowLeft />
              Home
            </Link>
          </Button>
        ) : (
          <div className="flex items-center gap-2 sm:gap-6">
            {home && (
              <Button asChild variant="ghost" size="sm">
                <Link href="/pricing">Pricing</Link>
              </Button>
            )}
            <Button asChild variant="outline" size="sm">
              <Link href="/sign-in">
                Sign in
                <ArrowUpRight />
              </Link>
            </Button>
          </div>
        )}
      </nav>
    </header>
  );
}
