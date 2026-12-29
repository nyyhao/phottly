import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { IconProvider } from '@/components/mosh/lib/icon-provider';
import '@/styles/fonts.css';
import './globals.css';
import '@/styles/typography.css';

export const metadata: Metadata = {
  title: { default: 'Phottly · AI photo and video studio', template: '%s · Phottly' },
  description: 'Create photos, edit a series and turn a frame into video in one studio.',
};
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark" data-ground="ink" data-scroll-behavior="smooth">
      <body className="mosh-ground min-h-dvh bg-mosh-ink font-mosh-body antialiased">
        <IconProvider>{children}</IconProvider>
      </body>
    </html>
  );
}
