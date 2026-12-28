import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/manrope';
import '@fontsource-variable/rethink-sans';
import '@fontsource/pirata-one/latin-400.css';
import { themeScript } from '@/lib/theme';
import './globals.css';

export const metadata: Metadata = {
  title: 'Phottly Studio',
  description: 'A private workspace for making photos and videos with AI.',
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get('x-nonce');
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>{nonce && <script nonce={nonce}>{themeScript}</script>}</head>
      <body>{children}</body>
    </html>
  );
}
