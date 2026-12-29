import RiotAuthShell from '@/components/riot-auth/RiotAuthShell';
import { AuthCard } from '@/features/auth';
type SignUpPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
export default async function SignUpPage({ searchParams }: SignUpPageProps) {
  const params = await searchParams;
  const redirectParam = params?.redirectTo;
  const redirectTo = Array.isArray(redirectParam) ? redirectParam[0] : redirectParam;
  return (
    <RiotAuthShell>
      <AuthCard initialMode="sign-up" redirectTo={redirectTo} />
    </RiotAuthShell>
  );
}
