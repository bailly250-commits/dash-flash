export type DocumentLineInput = {
  description: string;
  quantity: string;
  unit_price_ht_cents: number;
  vat_rate_basis_points: number;
};

export function parseScaledDecimal(
  value: string,
  decimalPlaces: number,
  maxIntegerDigits: number,
) {
  const raw = value.trim().replace(",", ".");
  const pattern = new RegExp(`^\\d{1,${maxIntegerDigits}}(?:\\.\\d{1,${decimalPlaces}})?$`);
  if (!pattern.test(raw)) return null;

  const [whole, fraction = ""] = raw.split(".");
  const scaled =
    Number(whole) * 10 ** decimalPlaces +
    Number(fraction.padEnd(decimalPlaces, "0") || "0");
  return Number.isSafeInteger(scaled) ? scaled : null;
}

export function calculateLineTotals(
  quantityMilli: number,
  unitPriceHtCents: number,
  vatRateBasisPoints: number,
):
  | { amountHtCents: number; vatAmountCents: number; totalAmountCents: number }
  | null {
  const product = quantityMilli * unitPriceHtCents;
  if (!Number.isSafeInteger(product)) return null;
  const amountHtCents =
    Math.floor(product / 1000) + (product % 1000 >= 500 ? 1 : 0);
  const vatAmountCents =
    Math.floor(amountHtCents / 10000) * vatRateBasisPoints +
    Math.floor(((amountHtCents % 10000) * vatRateBasisPoints + 5000) / 10000);
  return {
    amountHtCents,
    vatAmountCents,
    totalAmountCents: amountHtCents + vatAmountCents,
  };
}

export function formatScaledDecimal(value: number, decimalPlaces: number) {
  const whole = Math.floor(value / 10 ** decimalPlaces);
  const fraction = String(value % 10 ** decimalPlaces)
    .padStart(decimalPlaces, "0")
    .replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : String(whole);
}
