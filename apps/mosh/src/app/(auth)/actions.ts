'use server';
import { redirect } from 'next/navigation';
import type { AuthFormState } from '@/components/auth/LogoutCard';
import { signOut } from '@/server/composition/http/auth-actions';
export async function signOutAction(_prevState: AuthFormState, _formData: FormData): Promise<AuthFormState> {
  void _prevState;
  void _formData;
  const result = await signOut();
  if (!result.ok) {
    console.error('[auth] signOut revocation failed');
  }
  redirect('/sign-in');
}
