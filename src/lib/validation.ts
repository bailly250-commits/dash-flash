export function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

export function documentAmounts(formData: FormData) {
  const parse = (name: string) => {
    const raw = formData.get(name);
    if (typeof raw !== "string" || !/^\d{1,10}(?:[.,]\d{1,2})?$/.test(raw.trim())) {
      return null;
    }
    const cents = Math.round(Number(raw.trim().replace(",", ".")) * 100);
    return Number.isSafeInteger(cents) ? cents : null;
  };
  const amountHt = parse("amount_ht");
  const vatAmount = parse("vat_amount");
  const totalAmount = parse("total_amount");
  if (amountHt === null || vatAmount === null || totalAmount === null) return null;
  if (amountHt + vatAmount !== totalAmount) return null;
  return {
    amount_ht_cents: amountHt,
    vat_amount_cents: vatAmount,
    total_amount_cents: totalAmount,
  };
}

export function euroField(cents: number) {
  return (cents / 100).toFixed(2);
}
