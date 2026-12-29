import { TabsList, TabsTrigger } from '@/components/mosh/tabs';
export function CreditPaywallModalTabs() {
  return (
    <TabsList aria-label="Paywall section">
      <TabsTrigger value="subscription">Subscribe</TabsTrigger>
      <TabsTrigger value="credits">Credit packs</TabsTrigger>
    </TabsList>
  );
}
