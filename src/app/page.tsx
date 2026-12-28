import { connection } from 'next/server';
import { Studio } from '@/components/studio';

export default async function Page() {
  await connection();
  return <Studio />;
}
