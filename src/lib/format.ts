const euroFormatter = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
});

const dateFormatter = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "medium",
  timeZone: "Europe/Paris",
});

export function formatMoney(cents: number) {
  return euroFormatter.format(cents / 100);
}

export function formatDate(date: string | null) {
  if (!date) return "Non renseignée";
  return dateFormatter.format(new Date(`${date.slice(0, 10)}T12:00:00`));
}

export function todayInParis() {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function daysSince(date: string, today = todayInParis()) {
  const start = Date.parse(`${date.slice(0, 10)}T00:00:00Z`);
  const end = Date.parse(`${today}T00:00:00Z`);
  return Math.max(0, Math.floor((end - start) / 86_400_000));
}

export function parseEuroAmount(value: FormDataEntryValue | null) {
  const raw = typeof value === "string" ? value.trim().replace(",", ".") : "";
  if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(raw)) return null;

  const cents = Math.round(Number(raw) * 100);
  return Number.isSafeInteger(cents) ? cents : null;
}

export function textField(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}
