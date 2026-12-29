'use client';
import { useEffect, useState } from 'react';
import { WinbackOfferModal } from '@/components/billing/WinbackOfferModal';
import { useAppUser } from '@/providers/AppUserContext';
import {
  clearWinbackOffer,
  hasWinbackShownThisSession,
  markWinbackShownThisSession,
  rearmWinbackOfferIfExpired,
  useWinbackOfferUnlocked,
  WINBACK_OFFER_OPEN_EVENT,
} from './winback-offer';
import { isWithinWinbackWindow } from './winback-offer-constants';
const AUTO_SHOW_DELAY_MS = 1500;
export function WinbackOfferController() {
  const { hasActiveSubscription, registeredAt } = useAppUser();
  const unlocked = useWinbackOfferUnlocked();
  const [isOpen, setIsOpen] = useState(false);
  const withinWindow = isWithinWinbackWindow(registeredAt);
  const eligible = !hasActiveSubscription && unlocked && withinWindow;
  useEffect(() => {
    if (hasActiveSubscription) {
      clearWinbackOffer();
    }
  }, [hasActiveSubscription]);
  useEffect(() => {
    if (!eligible || hasWinbackShownThisSession()) return;
    const timeout = window.setTimeout(() => {
      rearmWinbackOfferIfExpired();
      markWinbackShownThisSession();
      setIsOpen(true);
    }, AUTO_SHOW_DELAY_MS);
    return () => window.clearTimeout(timeout);
  }, [eligible]);
  useEffect(() => {
    const onOpen = () => {
      rearmWinbackOfferIfExpired();
      setIsOpen(true);
    };
    window.addEventListener(WINBACK_OFFER_OPEN_EVENT, onOpen);
    return () => window.removeEventListener(WINBACK_OFFER_OPEN_EVENT, onOpen);
  }, []);
  if (!eligible) return null;
  return <WinbackOfferModal isOpen={isOpen} onClose={() => setIsOpen(false)} />;
}
