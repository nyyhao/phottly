'use client';
import { createContext, useContext, useState, useEffect, useCallback, useRef, type ReactNode } from 'react';
import OnboardingModal from '@/components/onboarding/OnboardingModal';
import { meResponse, profileResponse } from '@/contracts/accounts';
import { apiClient, paths } from '@/features/api';
type OnboardingContextType = {
  isOnboarded: boolean;
  isLoading: boolean;
  checkOnboarding: () => Promise<void>;
  replayOnboarding: () => void;
};
const OnboardingContext = createContext<OnboardingContextType | undefined>(undefined);
export function useOnboarding() {
  const context = useContext(OnboardingContext);
  if (!context) {
    throw new Error('useOnboarding must be used within an OnboardingProvider');
  }
  return context;
}
type OnboardingPhase = 'none' | 'guidelines';
type OnboardingProviderProps = {
  children: ReactNode;
};
export function OnboardingProvider({ children }: OnboardingProviderProps) {
  const [isOnboarded, setIsOnboarded] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [phase, setPhase] = useState<OnboardingPhase>('none');
  const [sessionKey, setSessionKey] = useState(0);
  const completingRef = useRef(false);
  const devReplayRef = useRef(false);
  const checkOnboarding = useCallback(async () => {
    try {
      const data = await apiClient.request({
        method: 'GET',
        path: paths.me(),
        response: meResponse,
      });
      const onboarded = data.onboarded;
      setIsOnboarded(onboarded);
      setPhase(onboarded ? 'none' : 'guidelines');
    } catch {
      console.error('Failed to check onboarding');
      setIsOnboarded(true);
    } finally {
      setIsLoading(false);
    }
  }, []);
  useEffect(() => {
    checkOnboarding();
  }, [checkOnboarding]);
  const replayOnboarding = useCallback(() => {
    if (process.env.NODE_ENV !== 'development') return;
    completingRef.current = false;
    devReplayRef.current = true;
    setSessionKey((k) => k + 1);
    setIsOnboarded(false);
    setPhase('guidelines');
  }, []);
  const markOnboardingComplete = useCallback(async () => {
    if (devReplayRef.current) return;
    if (completingRef.current) return;
    completingRef.current = true;
    try {
      await apiClient.request({
        method: 'PATCH',
        path: paths.meProfile(),
        body: { completeOnboarding: true },
        response: profileResponse,
      });
    } catch {
      console.error('Failed to mark onboarding complete');
    }
  }, []);
  const closeOnboarding = useCallback(() => {
    const wasDevReplay = devReplayRef.current;
    devReplayRef.current = false;
    setIsOnboarded(true);
    setPhase('none');
    if (!wasDevReplay) {
      void markOnboardingComplete();
    }
    return wasDevReplay;
  }, [markOnboardingComplete]);
  return (
    <OnboardingContext.Provider value={{ isOnboarded, isLoading, checkOnboarding, replayOnboarding }}>
      {children}
      <OnboardingModal
        key={`onboarding-guidelines-${sessionKey}`}
        isOpen={phase === 'guidelines'}
        onComplete={closeOnboarding}
      />
    </OnboardingContext.Provider>
  );
}
