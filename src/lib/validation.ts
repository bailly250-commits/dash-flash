import { textField } from "@/lib/format";
import {
  calculateLineTotals,
  parseScaledDecimal,
  type DocumentLineInput,
} from "@/lib/document-lines";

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

export function documentLines(formData: FormData) {
  const managed = textField(formData, "manage_lines") === "true";
  const rawCount = textField(formData, "line_count");
  if (!/^\d{1,3}$/.test(rawCount)) {
    return { managed, lines: null, error: "Le nombre de lignes est invalide." };
  }
  const count = Number(rawCount);
  if (count > 100) {
    return { managed, lines: null, error: "Un document ne peut pas dépasser 100 lignes." };
  }
  if (!managed) return { managed, lines: [] as DocumentLineInput[], error: null };
  const lines: DocumentLineInput[] = [];
  let amountHtCents = 0;
  let vatAmountCents = 0;
  for (let index = 0; index < count; index += 1) {
    const description = textField(formData, `line_description_${index}`);
    const quantity = textField(formData, `line_quantity_${index}`);
    const unitPrice = textField(formData, `line_unit_price_${index}`);
    const vatRate = textField(formData, `line_vat_rate_${index}`);
    if (!description && !quantity && !unitPrice && !vatRate) continue;

    const quantityMilli = parseScaledDecimal(quantity, 3, 9);
    const unitPriceHtCents = parseScaledDecimal(unitPrice, 2, 10);
    const vatRateBasisPoints = parseScaledDecimal(vatRate, 2, 3);
    if (
      description.length > 300 ||
      quantityMilli === null ||
      quantityMilli <= 0 ||
      unitPriceHtCents === null ||
      vatRateBasisPoints === null ||
      vatRateBasisPoints > 10000
    ) {
      return {
        managed,
        lines: null,
        error: `Vérifiez la désignation, la quantité, le prix HT et la TVA de la ligne ${index + 1}.`,
      };
    }

    const totals = calculateLineTotals(
      quantityMilli,
      unitPriceHtCents,
      vatRateBasisPoints,
    );
    if (!totals) {
      return { managed, lines: null, error: "Le prix et la quantité dépassent la limite autorisée." };
    }
    if (
      !Number.isSafeInteger(totals.amountHtCents) ||
      !Number.isSafeInteger(totals.vatAmountCents) ||
      amountHtCents + totals.amountHtCents > Number.MAX_SAFE_INTEGER ||
      vatAmountCents + totals.vatAmountCents > Number.MAX_SAFE_INTEGER
    ) {
      return { managed, lines: null, error: "Les montants des lignes dépassent la limite autorisée." };
    }
    amountHtCents += totals.amountHtCents;
    vatAmountCents += totals.vatAmountCents;
    lines.push({
      description,
      quantity: (quantityMilli / 1000).toFixed(3),
      unit_price_ht_cents: unitPriceHtCents,
      vat_rate_basis_points: vatRateBasisPoints,
    });
  }

  if (lines.length === 0 && count > 0) {
    return { managed, lines: null, error: "Ajoutez au moins une ligne détaillée." };
  }
  if (amountHtCents + vatAmountCents > Number.MAX_SAFE_INTEGER) {
    return { managed, lines: null, error: "Le total du document dépasse la limite autorisée." };
  }
  return { managed, lines, error: null };
}
