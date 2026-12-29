import RiotAuthShell from '@/components/riot-auth/RiotAuthShell';
import { AuthCard } from '@/features/auth';
import { isSignInPaused } from '@/lib/maintenance';
type SignInPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
export default async function SignInPage({ searchParams }: SignInPageProps) {
  const params = await searchParams;
  const redirectParam = params?.redirectTo;
  const redirectTo = Array.isArray(redirectParam) ? redirectParam[0] : redirectParam;
  return (
    <RiotAuthShell>
      <AuthCard initialMode="sign-in" redirectTo={redirectTo} maintenance={isSignInPaused()} />
    </RiotAuthShell>
  );
}
