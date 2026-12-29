'use client';
import { useState } from 'react';
import { Button } from '@/components/mosh/button';
import { checkoutSessionResponse } from '@/contracts/billing';
import { apiClient, newIdempotencyKey, paths } from '@/features/api';
import type { CreditPackId } from '@/types/credits';
type BuyCreditsButtonProps = {
  creditPackId: CreditPackId;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
};
export function BuyCreditsButton({ creditPackId, children, className, style }: BuyCreditsButtonProps) {
  const [isLoading, setIsLoading] = useState(false);
  const handleClick = async () => {
    if (isLoading) return;
    setIsLoading(true);
    try {
      const data = await apiClient.request({
        method: 'POST',
        path: paths.billingCheckoutSessions(),
        body: {
          kind: 'credit_pack',
          packId: creditPackId,
          successPath: '/app?checkout=success&product=credits',
          cancelPath: '/app?checkout=cancel&product=credits',
        },
        response: checkoutSessionResponse,
        idempotencyKey: newIdempotencyKey(),
      });
      window.location.href = data.redirectUrl;
    } catch {
      console.error('[purchase] credit checkout failed');
      setIsLoading(false);
    }
  };
  return (
    <Button
      block
      onClick={handleClick}
      loading={isLoading}
      loadingText="Redirecting…"
      className={className}
      style={style}
    >
      {children}
    </Button>
  );
}
