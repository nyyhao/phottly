import AuthPageLayout from '@/components/auth/AuthPageLayout';
import LogoutCard from '@/components/auth/LogoutCard';
import { signOutAction } from '@/app/(auth)/actions';
import { getApp } from '@/server/composition/app';
import { composeMeSummary } from '@/server/composition/http/me';
import { getServerActor } from '@/server/composition/server-actor';
import { redirect } from 'next/navigation';
export default async function LogoutPage() {
  const actor = await getServerActor();
  if (!actor) {
    redirect('/sign-in');
  }
  const me = await composeMeSummary(getApp(), actor);
  return (
    <AuthPageLayout title="Sign Out" description="End your current session on this device." showBackButton={false}>
      <LogoutCard email={me.email ?? undefined} action={signOutAction} />
    </AuthPageLayout>
  );
}
