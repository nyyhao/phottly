import { Coins } from '@/components/mosh/icons';
import { ChoiceCard } from '@/components/mosh/choice-cards';
interface Pack {
  id: string;
  credits: number;
  price: number;
}
interface CreditPaywallPackCardProps {
  pack: Pack;
  canAccessCreditPacks: boolean;
}
export function CreditPaywallPackCard({ pack, canAccessCreditPacks }: CreditPaywallPackCardProps) {
  return (
    <ChoiceCard
      value={pack.id}
      disabled={!canAccessCreditPacks}
      title={
        <span className="inline-flex items-center gap-1.5">
          <Coins className="size-4 opacity-70" />
          {pack.credits.toLocaleString()}
          <span className="text-[12px] font-semibold opacity-70">credits</span>
        </span>
      }
      meta={`$${pack.price.toFixed(2)}`}
    />
  );
}
