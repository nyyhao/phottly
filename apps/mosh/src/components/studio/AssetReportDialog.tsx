'use client';
import { errorMessage } from '@/lib/errors';
import { useEffect, useState } from 'react';
import { Button } from '@/components/mosh/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/mosh/dialog';
import { Field, FieldError } from '@/components/mosh/field';
import { Textarea } from '@/components/mosh/textarea';
import { reportResponse } from '@/contracts/moderation';
import { apiClient, paths } from '@/features/api';
export type AssetReportTarget = {
  generationId: string | null;
  assetId: string | null;
  url: string;
  index: number;
  assetType: 'image' | 'video';
  mode: string;
};
export function AssetReportDialog({ target, onClose }: { target: AssetReportTarget | null; onClose: () => void }) {
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!target) return;
    setDetails('');
    setSubmitting(false);
    setSubmitted(false);
    setError(null);
  }, [target]);
  const canSubmit = details.trim().length >= 8 && !submitting;
  const submitReport = async () => {
    if (!target) return;
    if (!canSubmit) {
      setError('Add a short note about what went wrong.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await apiClient.request({
        method: 'POST',
        path: paths.reports(),
        body: {
          runId: target.generationId,
          slotIndex: target.generationId !== null ? target.index : null,
          assetId: target.assetId,
          reason: 'other',
          details: details.trim(),
        },
        response: reportResponse,
      });
      setSubmitted(true);
    } catch (reportError) {
      setError(errorMessage(reportError, 'Unable to submit report.'));
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <Dialog
      open={Boolean(target)}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent size="sm">
        <DialogHeader kicker={submitted ? 'report received' : 'report asset'}>
          <DialogTitle>{submitted ? 'Thank you for reporting this' : 'What exactly is wrong?'}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          {submitted ? (
            <p className="text-[14px] leading-relaxed text-mosh-muted">
              Sent to review. We may refund your credits.
            </p>
          ) : (
            <div className="space-y-4">
              <Field label="Details">
                <Textarea
                  value={details}
                  onChange={(event) => setDetails(event.target.value)}
                  minRows={4}
                  maxLength={2000}
                  placeholder="The arm is bent backwards…"
                />
              </Field>
              <p className="text-[12.5px] leading-relaxed text-mosh-muted">
                After review, we may refund your credits.
              </p>
              {error ? <FieldError role="alert">{error}</FieldError> : null}
            </div>
          )}
        </DialogBody>
        <DialogFooter>
          {submitted ? (
            <Button block onClick={onClose}>
              Done
            </Button>
          ) : (
            <Button
              block
              onClick={() => void submitReport()}
              disabled={!canSubmit}
              loading={submitting}
              loadingText="Sending report"
            >
              Send report
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
