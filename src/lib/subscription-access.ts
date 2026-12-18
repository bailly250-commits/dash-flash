// One rule for every page and server action. Mirror in the SQL migration.
// Never trust a client-supplied status or date.
export type SubscriptionAccess = {
  status: string;
  trial_ends_at: string | null;
  current_period_end: string | null;
};

function isFuture(value: string | null, now: number): boolean {
  if (!value) return false;
  const end = Date.parse(value);
  return Number.isFinite(end) && end > now;
}

export function hasSubscriptionAccess(
  subscription: SubscriptionAccess | null | undefined,
  now: number,
): boolean {
  if (!subscription || !Number.isFinite(now)) return false;
  if (subscription.status === "trialing") {
    return isFuture(subscription.trial_ends_at, now);
  }
  if (subscription.status === "active") {
    return isFuture(subscription.current_period_end, now);
  }
  return false;
}

// Called at request time, not during prerender (getBillingWorkspace awaits connection).
export function hasCurrentSubscriptionAccess(subscription: SubscriptionAccess | null | undefined) {
  return hasSubscriptionAccess(subscription, Date.now());
}
