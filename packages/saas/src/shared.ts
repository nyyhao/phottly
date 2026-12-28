export type Rates = { image: number; videoSecond: number; models: Record<string, number> };
type Selection = { model: string; seconds: number; provider: string; resolution: string };

export function unitCost({ image, videoSecond, models }: Rates, s: Selection) {
  const full = s.provider + '/' + s.model;
  const override = [full + ':' + s.resolution, full, s.model + ':' + s.resolution, s.model].find((id) =>
    Object.hasOwn(models, id),
  );
  const rate = override ? models[override]! : s.seconds ? videoSecond : image;
  return rate * (s.seconds || 1);
}

export type Member = {
  id: string;
  email: string;
  balance: number;
  admin: boolean;
  suspended: boolean;
  customer: boolean;
};
export type Offer = {
  id: string;
  name: string;
  kind: 'pack' | 'monthly';
  credits: number;
  amount: number;
  currency: string;
};
export type Entry = {
  id: number;
  delta: number;
  balance: number;
  label: string;
  time: number;
};
export type Subscription = { name: string; status: string; ends: boolean; periodEnd: number | null };
export type Statement = {
  balance: number;
  offers: Offer[];
  unavailable: boolean;
  portal: boolean;
  subscription: Subscription | null;
  pending: boolean;
  entries: Entry[];
  next: number | null;
};
export type UserRow = Member & {
  joined: number;
  outputs: number;
  plan: string | null;
  status: string | null;
};
export type Activity = {
  id: number;
  time: number;
  actor: string;
  target: string;
  reason: string;
  delta: number;
  action: string;
};
export type Payment = {
  id: string;
  email: string;
  offer: string;
  amount: number;
  currency: string;
  credits: number;
  reversed: number;
  time: number;
};
export type AdminReport = {
  totals: { accounts: number; active: number; outstanding: number; spent: number; suspended: number };
  week: { date: string; credits: number; outputs: number }[];
  gross: { currency: string; amount: number }[];
  users: UserRow[];
  matches: number;
  payments: Payment[];
  audit: Activity[];
  billing: 'live' | 'test' | 'off';
  signup: 'open' | 'closed';
};
export type AdminAction = {
  id: string;
  user: string;
  reason: string;
} & ({ action: 'adjust'; delta: number } | { action: 'suspend' | 'restore' });
