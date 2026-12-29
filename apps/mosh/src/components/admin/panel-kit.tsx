'use client';
import { Alert, AlertDescription, AlertIcon } from '@/components/mosh/alert';
import { Badge } from '@/components/mosh/badge';
import { Spinner } from '@/components/mosh/spinner';
import { cn } from '@/lib/utils';
export type Feedback = {
  type: 'error' | 'success';
  message: string;
} | null;
export function FeedbackBanner({ feedback }: { feedback: Feedback }) {
  if (!feedback) return null;
  return (
    <Alert variant={feedback.type === 'error' ? 'danger' : 'success'}>
      <AlertIcon />
      <AlertDescription>{feedback.message}</AlertDescription>
    </Alert>
  );
}
export function LoadingRow({ label, className }: { label: string; className?: string }) {
  return (
    <div
      className={cn(
        'flex items-center justify-center gap-2 text-[13.5px] font-semibold text-mosh-muted',
        className,
      )}
    >
      <Spinner size="sm" />
      {label}
    </div>
  );
}
const JOB_STATUS_TONE: Record<string, 'success' | 'pending' | 'danger'> = {
  success: 'success',
  done: 'success',
  ready: 'success',
  processing: 'pending',
  pending: 'pending',
  failed: 'danger',
  error: 'danger',
};
export function JobStatusBadge({ status }: { status: string }) {
  const tone = JOB_STATUS_TONE[status] ?? 'pending';
  if (tone === 'success') return <Badge>{status}</Badge>;
  if (tone === 'danger') return <Badge variant="danger">{status}</Badge>;
  return (
    <Badge variant="pink" dot="live">
      {status}
    </Badge>
  );
}
