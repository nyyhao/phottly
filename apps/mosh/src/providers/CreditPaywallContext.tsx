'use client';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogHeader,
  DialogFooter,
  DialogClose,
} from '@/components/mosh/dialog';
import { Button } from '@/components/mosh/button';
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { CreditPaywallModal } from '@/components/billing/CreditPaywallModal';
import { useAppUser } from '@/providers/AppUserContext';
import { unlockWinbackOffer } from '@/components/billing/winback-offer';
import type { SubscriptionPlanId } from '@/config/subscription-plans';
type CreditPaywallPayload = {
  requiredCredits: number;
  currentCredits?: number | null;
  initialPlanId?: SubscriptionPlanId;
};
type CreditPaywallContextValue = {
  openCreditPaywall: (payload: CreditPaywallPayload) => void;
  closeCreditPaywall: () => void;
  paywallState: {
    isOpen: boolean;
    payload: CreditPaywallPayload | null;
  };
};
const CreditPaywallContext = createContext<CreditPaywallContextValue | null>(null);
export function CreditPaywallProvider({ children }: { children: React.ReactNode }) {
  const { hasActiveSubscription, preview, checkoutEnabled, credits } = useAppUser();
  const [paywallState, setPaywallState] = useState<{
    isOpen: boolean;
    payload: CreditPaywallPayload | null;
  }>({
    isOpen: false,
    payload: null,
  });
  const openCreditPaywall = useCallback((payload: CreditPaywallPayload) => {
    setPaywallState({
      isOpen: true,
      payload,
    });
  }, []);
  const closeCreditPaywall = useCallback(() => {
    if (checkoutEnabled && !hasActiveSubscription) {
      unlockWinbackOffer();
    }
    setPaywallState((current) => ({
      ...current,
      isOpen: false,
    }));
  }, [checkoutEnabled, hasActiveSubscription]);
  const contextValue = useMemo(
    () => ({
      openCreditPaywall,
      closeCreditPaywall,
      paywallState,
    }),
    [openCreditPaywall, closeCreditPaywall, paywallState],
  );
  return (
    <CreditPaywallContext.Provider value={contextValue}>
      {children}
      {checkoutEnabled ? (
        <CreditPaywallModal
          isOpen={paywallState.isOpen}
          onClose={closeCreditPaywall}
          initialPlanId={paywallState.payload?.initialPlanId}
        />
      ) : (
        <Dialog
          open={paywallState.isOpen}
          onOpenChange={(open) => {
            if (!open) closeCreditPaywall();
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{preview ? 'Local preview' : 'Studio credits'}</DialogTitle>
              <DialogDescription>
                {preview
                  ? 'Images and videos are simulated locally. The displayed costs use your preview balance.'
                  : 'Online purchases are disabled. Contact your studio administrator for more credits.'}
              </DialogDescription>
            </DialogHeader>
            <p className="px-7 text-xl font-bold">{credits.toLocaleString('en-US')} credits available</p>
            <DialogFooter>
              <DialogClose asChild>
                <Button>Got it</Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </CreditPaywallContext.Provider>
  );
}
export function useCreditPaywall() {
  const context = useContext(CreditPaywallContext);
  if (!context) {
    throw new Error('useCreditPaywall must be used within a CreditPaywallProvider');
  }
  return context;
}
