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

const documentTimeFormatter = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Paris",
});

// Stored timestamps only. Never invent a time for a date without one.
export function formatDocumentDateTime(value: string | null) {
  if (!value) return "Non renseignée";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return formatDate(value);
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Non renseignée" : documentTimeFormatter.format(date);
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
