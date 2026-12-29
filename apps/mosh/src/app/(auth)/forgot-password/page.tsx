import AuthPageLayout from '@/components/auth/AuthPageLayout';
import { ForgotPasswordCard } from '@/features/auth';
export default function ForgotPasswordPage() {
  return (
    <AuthPageLayout
      title="Reset Password"
      description="Enter your email and we'll send you a reset link."
      showBackButton={true}
    >
      <ForgotPasswordCard />
    </AuthPageLayout>
  );
}
