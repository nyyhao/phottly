import Link from 'next/link';
import { CameraArt } from '@/components/CameraArt';
import { SiteHeader } from '@/components/SiteHeader';
import { Button } from '@/components/mosh/button';
import { Checker } from '@/components/mosh/checker';
import { ArrowRight } from '@/components/mosh/icons';
import { Ground } from '@/components/mosh/ground';
import { Marquee } from '@/components/mosh/marquee';

const tools = ['Free mode', 'Selfies', 'Photoshoot', 'Video', 'Edit', 'Remix'];
export default function Welcome() {
  return (
    <Ground className="relative flex min-h-dvh flex-col overflow-x-clip">
      <SiteHeader home />
      <main className="mx-auto grid w-full max-w-[1480px] flex-1 items-center px-5 py-10 sm:px-10 md:grid-cols-[1fr_1.04fr] md:py-14 lg:px-16">
        <div className="relative z-[1] md:pb-3">
          <div className="mb-6 flex items-center gap-3 text-[11px] font-black uppercase tracking-[0.16em] sm:text-xs">
            <Checker size={6} rows={2} className="w-12" /> AI photo &amp; video studio
          </div>
          <h1 className="font-mosh-display text-[clamp(4.2rem,14vw,7.3rem)] leading-[0.91] font-extrabold tracking-[-0.045em] md:text-[clamp(4.2rem,7.85vw,7.3rem)]">
            Your studio.
            <br />
            <span className="text-mosh-pink">Your shot.</span>
          </h1>
          <p className="mt-6 max-w-[27rem] pr-3 text-base leading-snug text-mosh-muted sm:text-lg lg:text-xl">
            Start with a prompt or your own photo. Direct a shoot, remix a favorite frame, or bring it to life with
            video.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button size="lg" asChild>
              <Link href="/sign-up">
                Open studio
                <ArrowRight data-icon="trailing" />
              </Link>
            </Button>
          </div>
        </div>
        <div className="mx-auto mt-5 w-full max-w-[620px] md:mt-0">
          <CameraArt />
        </div>
      </main>
      <footer aria-label="Studio tools" className="bg-mosh-pink py-4 text-mosh-ink sm:py-5">
        <Marquee speed={32} gap={32}>
          {tools.map((tool) => (
            <span
              className="flex items-center gap-8 font-mosh-display text-2xl leading-none font-extrabold tracking-[-0.032em] uppercase sm:text-4xl"
              key={tool}
            >
              {tool}
              <span aria-hidden>✳</span>
            </span>
          ))}
        </Marquee>
      </footer>
    </Ground>
  );
}
