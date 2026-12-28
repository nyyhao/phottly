import { connection } from 'next/server';
import { Studio } from '@/components/studio';
import { ThemeProvider } from '@/components/theme';

export default async function Page() {
  await connection();
  return (
    <ThemeProvider>
      <Studio />
    </ThemeProvider>
  );
}
