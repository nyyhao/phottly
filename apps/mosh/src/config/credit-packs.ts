import type { WebCreditPackId } from '@/types/credits';
type CreditPackUiOption = {
  id: WebCreditPackId;
  credits: number;
  price: number;
  highlight?: boolean;
  title: string;
  subtitle: string;
  perks: string[];
};
export const CREDIT_PACK_UI_OPTIONS: CreditPackUiOption[] = [
  {
    id: 'credits-1000',
    credits: 1000,
    price: 4.99,
    title: 'Tiny Pack',
    subtitle: 'Try a few generations',
    perks: ['1,000 credits', 'One-time purchase'],
  },
  {
    id: 'credits-5000',
    credits: 5000,
    price: 19.99,
    title: 'Starter Pack',
    subtitle: 'Most popular for regulars',
    perks: ['5,000 credits', 'One-time purchase'],
  },
  {
    id: 'credits-10000',
    credits: 10000,
    price: 39.99,
    highlight: true,
    title: 'Pro Pack',
    subtitle: 'Best credits-per-dollar',
    perks: ['10,000 credits', 'One-time purchase'],
  },
  {
    id: 'credits-15000',
    credits: 15000,
    price: 59.99,
    title: 'Studio Pack',
    subtitle: 'For heavy workflows',
    perks: ['15,000 credits', 'One-time purchase'],
  },
];
