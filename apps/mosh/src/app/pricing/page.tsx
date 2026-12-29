import { studioOptions } from '@/server/composition/studio-options';
export const dynamic = 'force-dynamic';
import PricingClient from './PricingClient';
export const metadata = { title: 'Pricing', description: 'Compare plans and one-time credit packs.' };
export default function PricingPage() {
  return <PricingClient checkoutEnabled={studioOptions().checkoutEnabled} />;
}
