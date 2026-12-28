export const number = (value: number) => value.toLocaleString();
export const credits = (value: number) => number(value) + (value === 1 ? ' credit' : ' credits');
export const signed = (value: number) => (value > 0 ? '+' : '') + number(value);
export const date = (time: number) =>
  new Date(time).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
export const timestamp = (time: number) =>
  new Date(time).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

export function money(amount: number, currency: string) {
  const format = new Intl.NumberFormat(undefined, { style: 'currency', currency, currencyDisplay: 'symbol' });
  const digits = ['isk', 'ugx'].includes(currency.toLowerCase())
    ? 2
    : (format.resolvedOptions().maximumFractionDigits ?? 2);
  return format.format(amount / 10 ** digits);
}
