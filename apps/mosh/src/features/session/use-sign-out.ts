'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { toast } from '@/components/mosh/toast';
import { signOut } from '@/server/composition/http/auth-actions';
export function useSignOut() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: () => signOut(),
    onSettled: (result) => {
      queryClient.clear();
      if (result && !result.ok) toast.error('Signed out, but the server could not revoke the session.');
      router.push('/sign-in');
    },
  });
}
