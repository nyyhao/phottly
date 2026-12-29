'use client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Fingerprint, ScanFace, ShieldCheck } from '@/components/mosh/icons';
import { Alert, AlertDescription } from '@/components/mosh/alert';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '@/components/mosh/alert-dialog';
import { Button } from '@/components/mosh/button';
import { CheckboxRow } from '@/components/mosh/checkbox';
import { consentRecordResponse, ageVerificationResponse, meResponse } from '@/contracts/accounts';
import { apiClient, paths } from '@/features/api';
import {
  AI_DATA_PROCESSING_CONSENT_DATA_CATEGORIES,
  AI_DATA_PROCESSING_CONSENT_PROVIDERS,
  AI_DATA_PROCESSING_CONSENT_VERSION,
  AI_DATA_PROCESSING_PROVIDER_NAMES,
} from '@/features/account/consent-disclosure';
const PROVIDERS = AI_DATA_PROCESSING_PROVIDER_NAMES;
const GRANT_BODY = {
  decision: 'granted',
  kind: 'ai_data_processing',
  version: AI_DATA_PROCESSING_CONSENT_VERSION,
  providers: [...AI_DATA_PROCESSING_CONSENT_PROVIDERS],
  dataCategories: [...AI_DATA_PROCESSING_CONSENT_DATA_CATEGORIES],
  source: 'ai_consent_prompt',
} as const;
const REVOKE_BODY = { decision: 'revoked', kind: 'ai_data_processing', source: 'ai_consent_prompt' } as const;
type AiConsentContextValue = {
  ensureConsent: () => Promise<boolean>;
  consentActive: boolean;
  requestConsent: () => Promise<boolean>;
  revokeConsent: () => Promise<void>;
};
const AiConsentContext = createContext<AiConsentContextValue | null>(null);
export function useAiConsent(): AiConsentContextValue {
  const ctx = useContext(AiConsentContext);
  if (!ctx) throw new Error('useAiConsent must be used within an AiConsentProvider');
  return ctx;
}
export function AiConsentProvider({
  children,
  initialGates,
}: {
  initialGates: { age: boolean; aiConsent: boolean };
  children: ReactNode;
}) {
  const activeRef = useRef(initialGates.aiConsent && initialGates.age);
  const resolverRef = useRef<Array<(value: boolean) => void>>([]);
  const [consentActive, setConsentActive] = useState(initialGates.aiConsent);
  const [ageVerified, setAgeVerified] = useState(initialGates.age);
  const [attested, setAttested] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const markActive = useCallback((value: boolean) => {
    activeRef.current = value;
    setConsentActive(value);
  }, []);
  useEffect(
    () => () => {
      for (const pending of resolverRef.current.splice(0)) pending(false);
    },
    [],
  );
  const ensureConsent = useCallback(async (): Promise<boolean> => {
    if (activeRef.current) return true;
    return new Promise<boolean>((resolve) => {
      if (!resolverRef.current.length) {
        setAccepted(false);
        setAttested(false);
        setError(null);
        setModalOpen(true);
      }
      resolverRef.current.push(resolve);
    });
  }, []);
  const revokeConsent = useCallback(async () => {
    try {
      await apiClient.request({
        method: 'POST',
        path: paths.meConsents(),
        body: REVOKE_BODY,
        response: consentRecordResponse,
      });
      markActive(false);
    } catch (err) {
      console.error('Failed to withdraw AI/biometric consent');
      throw err;
    }
  }, [markActive]);
  const resolve = useCallback((value: boolean) => {
    setModalOpen(false);
    for (const pending of resolverRef.current.splice(0)) pending(value);
  }, []);
  const handleAllow = useCallback(async () => {
    if (!accepted || (!ageVerified && !attested) || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      if (!ageVerified) {
        await apiClient.request({
          method: 'POST',
          path: paths.meAgeVerification(),
          body: { attest: true },
          response: ageVerificationResponse,
        });
        const account = await apiClient.request({ method: 'GET', path: paths.me(), response: meResponse });
        if (!account.gates.age) {
          setError('This account does not meet the age requirement.');
          return;
        }
        setAgeVerified(true);
      }
      await apiClient.request({
        method: 'POST',
        path: paths.meConsents(),
        body: GRANT_BODY,
        response: consentRecordResponse,
      });
      markActive(true);
      resolve(true);
    } catch {
      console.error('Failed to grant AI/biometric consent');
      setError('Could not save your choice. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }, [ageVerified, attested, accepted, submitting, resolve, markActive]);
  const handleDecline = useCallback(() => {
    if (submitting) return;
    resolve(false);
  }, [submitting, resolve]);
  const value = useMemo<AiConsentContextValue>(
    () => ({
      ensureConsent,
      consentActive,
      requestConsent: ensureConsent,
      revokeConsent,
    }),
    [ensureConsent, consentActive, revokeConsent],
  );
  return (
    <AiConsentContext.Provider value={value}>
      {children}
      <AlertDialog
        open={modalOpen}
        onOpenChange={(open) => {
          if (!open) handleDecline();
        }}
        tone="neutral"
      >
        <AlertDialogContent ground="paper" icon={null}>
          <span
            aria-hidden
            className="mb-5 grid size-12 place-items-center rounded-full bg-mosh-ink text-mosh-pink"
          >
            <ScanFace className="size-5" />
          </span>
          <p className="mosh-kicker mb-2 text-mosh-accent-text">Before AI processing</p>
          <AlertDialogTitle>Facial data consent</AlertDialogTitle>
          <AlertDialogDescription>
            Your photos may include faces. We need your permission to process them before you start.
          </AlertDialogDescription>

          <div className="mt-5 flex flex-col gap-3">
            <div className="flex items-start gap-3 rounded-[16px] bg-mosh-raised px-3.5 py-3 ring-1 ring-inset ring-mosh-raised-line">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-mosh-accent-text" />
              <p className="text-[12.5px] leading-[1.55] text-mosh-muted">
                Depending on this studio’s configuration, photos, prompts and settings may be sent to AI providers
                ({PROVIDERS}) and the operator’s moderation service. You can withdraw permission in the account
                menu.
              </p>
            </div>

            <div className="flex items-start gap-3 rounded-[16px] bg-mosh-raised px-3.5 py-3 ring-1 ring-inset ring-mosh-raised-line">
              <Fingerprint className="mt-0.5 size-4 shrink-0 text-mosh-accent-text" />
              <p className="text-[12.5px] leading-[1.55] text-mosh-muted">
                Use only photos you have permission to share. Review generated content before publishing it.
              </p>
            </div>

            {!ageVerified && (
              <CheckboxRow
                label="I confirm I am at least 18 years old."
                checked={attested}
                onCheckedChange={(v) => setAttested(v === true)}
                className="-mx-2"
              />
            )}
            <CheckboxRow
              label={
                <>
                  I explicitly consent to processing of my{' '}
                  <span className="font-extrabold text-mosh-fg">facial / biometric data</span> as described above.
                </>
              }
              checked={accepted}
              onCheckedChange={(checked) => setAccepted(checked === true)}
              className="-mx-2"
            />

            {error ? (
              <Alert variant="danger">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}
          </div>

          <AlertDialogFooter>
            <Button variant="soft" disabled={submitting} onClick={handleDecline}>
              Not now
            </Button>
            <Button
              disabled={!accepted || (!ageVerified && !attested)}
              loading={submitting}
              loadingText="Saving…"
              onClick={() => void handleAllow()}
            >
              Allow AI processing
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AiConsentContext.Provider>
  );
}
