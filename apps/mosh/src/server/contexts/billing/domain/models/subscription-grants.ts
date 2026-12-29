import { isCurrentlyActive, type Subscription } from './subscription';
export type DueSubscriptionGrant = {
  readonly grantKey: string;
  readonly credits: number;
  readonly periodStart: Date;
  readonly periodEnd: Date;
};
export function dueSubscriptionGrants(subscription: Subscription, now: Date): readonly DueSubscriptionGrant[] {
  if (!isCurrentlyActive(subscription, now)) return [];
  const externalId = subscription.providerSubscriptionId ?? subscription.id;
  const periodStart = subscription.currentPeriodStart;
  const periodEnd = subscription.currentPeriodEnd;
  const safeNow = now.getTime() < periodStart.getTime() ? periodStart : now;
  const elapsedMonths = wholeUtcMonthsBetween(periodStart, minDate(safeNow, periodEnd));
  const grants: DueSubscriptionGrant[] = [];
  for (let monthIndex = 0; monthIndex <= elapsedMonths; monthIndex += 1) {
    const grantStart = addUtcMonths(periodStart, monthIndex);
    if (grantStart.getTime() >= periodEnd.getTime()) break;
    const grantEnd = minDate(addUtcMonths(periodStart, monthIndex + 1), periodEnd);
    grants.push({
      grantKey: `subscription:${subscription.provider}:${externalId}:${grantStart.toISOString()}`,
      credits: subscription.monthlyCredits,
      periodStart: grantStart,
      periodEnd: grantEnd,
    });
  }
  return grants;
}
function daysInUtcMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}
function addUtcMonths(date: Date, months: number): Date {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + months;
  const day = date.getUTCDate();
  const result = new Date(
    Date.UTC(
      year,
      month,
      1,
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds(),
      date.getUTCMilliseconds(),
    ),
  );
  result.setUTCDate(Math.min(day, daysInUtcMonth(result.getUTCFullYear(), result.getUTCMonth())));
  return result;
}
function wholeUtcMonthsBetween(start: Date, end: Date): number {
  let diff = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + (end.getUTCMonth() - start.getUTCMonth());
  if (addUtcMonths(start, diff).getTime() > end.getTime()) diff -= 1;
  return Math.max(0, diff);
}
function minDate(left: Date, right: Date): Date {
  return left.getTime() <= right.getTime() ? left : right;
}
