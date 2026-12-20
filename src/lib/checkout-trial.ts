// Stripe Checkout requires a trial_end at least 48 hours in the future.
// Allow a small network/time rounding margin; never end a local trial early.
const minCheckoutTrialMs = 48 * 60 * 60 * 1000 + 60 * 1000;

export function getCheckoutTrialDecision(
  subscription: { status?: string | null; trial_ends_at?: string | null; stripe_subscription_id?: string | null },
  now: number,
): { kind: "immediate" | "deferred" | "wait" | "invalid"; trialEnd?: number } {
  if (subscription.status !== "trialing" || subscription.stripe_subscription_id) {
    return { kind: "immediate" };
  }
  if (!subscription.trial_ends_at) return { kind: "invalid" };
  const end = Date.parse(subscription.trial_ends_at);
  if (!Number.isFinite(end)) return { kind: "invalid" };
  if (end <= now) return { kind: "immediate" };
  if (end - now < minCheckoutTrialMs) return { kind: "wait" };
  return { kind: "deferred", trialEnd: Math.floor(end / 1000) };
}

// Used only after request-time workspace resolution in the protected page.
export function getCurrentCheckoutTrialDecision(subscription: Parameters<typeof getCheckoutTrialDecision>[0]) {
  return getCheckoutTrialDecision(subscription, Date.now());
}
