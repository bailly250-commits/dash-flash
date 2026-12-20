// Safety boundary: production can never open a test checkout or process a test webhook.
export function isStripeKeyForEnvironment(secret: string | null | undefined, environment: string | undefined): boolean {
  return typeof secret === "string" && (environment === "production"
    ? /^(?:sk|rk)_live_[A-Za-z0-9_-]+$/.test(secret)
    : /^(?:sk|rk)_test_[A-Za-z0-9_-]+$/.test(secret));
}

export function isExpectedStripePrice(value: unknown, id: string, environment: string | undefined): boolean {
  if (!value || typeof value !== "object") return false;
  const price = value as {
    id?: unknown; object?: unknown; active?: unknown; livemode?: unknown;
    currency?: unknown; unit_amount?: unknown; type?: unknown;
    recurring?: { interval?: unknown; interval_count?: unknown; usage_type?: unknown };
  };
  return price.id === id && price.object === "price" && price.active === true &&
    price.livemode === (environment === "production") && price.currency === "eur" &&
    price.unit_amount === 1990 && price.type === "recurring" &&
    price.recurring?.interval === "month" && price.recurring.interval_count === 1 &&
    price.recurring.usage_type === "licensed";
}
