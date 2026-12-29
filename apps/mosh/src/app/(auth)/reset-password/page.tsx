import AuthPageLayout from '@/components/auth/AuthPageLayout';
import { ResetPasswordCard } from '@/features/auth';
type ResetPasswordPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
export default async function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  const params = await searchParams;
  const tokenParam = params?.token_hash;
  const tokenHash = Array.isArray(tokenParam) ? tokenParam[0] : (tokenParam ?? null);
  return (
    <AuthPageLayout title="Set New Password" description="Choose a new password." showBackButton={false}>
      <ResetPasswordCard tokenHash={tokenHash} />
    </AuthPageLayout>
  );
}
