"use client";

import { useState } from "react";
import { formatMoney } from "@/lib/format";
import {
  calculateLineTotals,
  formatScaledDecimal,
  parseScaledDecimal,
} from "@/lib/document-lines";
import type { DocumentLineRow } from "@/lib/queries";
import { AmountFields, TextField } from "./form-ui";

type EditableLine = {
  description: string;
  quantity: string;
  unitPrice: string;
  vatRate: string;
};

function lineFromRow(line: DocumentLineRow): EditableLine {
  return {
    description: line.description,
    quantity: formatScaledDecimal(Math.round(line.quantity * 1000), 3),
    unitPrice: formatScaledDecimal(line.unit_price_ht_cents, 2),
    vatRate: formatScaledDecimal(line.vat_rate_basis_points, 2),
  };
}

export function DocumentLinesEditor({
  initialLines = [],
  legacyTotals,
}: {
  initialLines?: DocumentLineRow[];
  legacyTotals?: {
    amountHtCents: number;
    vatAmountCents: number;
    totalAmountCents: number;
  };
}) {
  const [lines, setLines] = useState<EditableLine[]>(() =>
    initialLines.length
      ? initialLines.map(lineFromRow)
      : [{ description: "", quantity: "", unitPrice: "", vatRate: "" }],
  );
  const [managed, setManaged] = useState(!legacyTotals || initialLines.length > 0);
  const completeLines = lines.map((line) => {
    const quantityMilli = parseScaledDecimal(line.quantity, 3, 9);
    const unitPriceHtCents = parseScaledDecimal(line.unitPrice, 2, 10);
    const vatRateBasisPoints = parseScaledDecimal(line.vatRate, 2, 3);
    if (
      !line.description.trim() ||
      quantityMilli === null ||
      quantityMilli <= 0 ||
      unitPriceHtCents === null ||
      vatRateBasisPoints === null ||
      vatRateBasisPoints > 10000
    ) return null;
    return calculateLineTotals(quantityMilli, unitPriceHtCents, vatRateBasisPoints);
  });
  const validLines = completeLines.filter(
    (line): line is NonNullable<typeof line> => line !== null,
  );
  const hasCompleteTotals =
    managed && validLines.length > 0 && validLines.length === completeLines.length;
  const calculatedTotals = hasCompleteTotals
    ? validLines.reduce(
        (sum, line) => ({
          amountHtCents: sum.amountHtCents + line.amountHtCents,
          vatAmountCents: sum.vatAmountCents + line.vatAmountCents,
          totalAmountCents: sum.totalAmountCents + line.totalAmountCents,
        }),
        { amountHtCents: 0, vatAmountCents: 0, totalAmountCents: 0 },
      )
    : null;
  const totals =
    calculatedTotals &&
    Number.isSafeInteger(calculatedTotals.amountHtCents) &&
    Number.isSafeInteger(calculatedTotals.vatAmountCents) &&
    Number.isSafeInteger(calculatedTotals.totalAmountCents)
      ? calculatedTotals
      : null;

  function updateLine(index: number, field: keyof EditableLine, value: string) {
    setLines((current) =>
      current.map((line, lineIndex) =>
        lineIndex === index ? { ...line, [field]: value } : line,
      ),
    );
    if (value.trim()) setManaged(true);
  }

  return (
    <section className="space-y-4" aria-labelledby="document-lines-title">
      <input type="hidden" name="manage_lines" value={managed ? "true" : "false"} />
      <input type="hidden" name="line_count" value={lines.length} />
      <div>
        <h2 id="document-lines-title" className="font-bold text-slate-950">
          Détail des prestations
        </h2>
        <p className="mt-1 text-sm text-slate-600">Si votre entreprise relève de la franchise en base de TVA, utilisez le bouton ci-dessous. Enregistrez ensuite le brouillon pour appliquer les taux.</p>
        <button type="button" className="mt-2 min-h-11 rounded-xl border border-blue-800 px-3 text-sm font-semibold text-blue-800"
          onClick={() => { setLines(current => current.map(line => ({ ...line, vatRate: "0" }))); setManaged(true); }}>
          TVA non applicable : mettre toutes les lignes à 0 %
        </button>
        {legacyTotals && !managed ? (
          <p className="mt-1 text-sm text-slate-600">
            Ce document existant n’a pas de lignes détaillées. Vous pouvez conserver ses montants ou ajouter des lignes.
          </p>
        ) : null}
      </div>
      {lines.map((line, index) => {
        const quantityMilli = parseScaledDecimal(line.quantity, 3, 9);
        const unitPriceHtCents = parseScaledDecimal(line.unitPrice, 2, 10);
        const vatRateBasisPoints = parseScaledDecimal(line.vatRate, 2, 3);
        const lineTotals =
          quantityMilli !== null &&
          quantityMilli > 0 &&
          unitPriceHtCents !== null &&
          vatRateBasisPoints !== null &&
          vatRateBasisPoints <= 10000
            ? calculateLineTotals(quantityMilli, unitPriceHtCents, vatRateBasisPoints)
            : null;
        return (
          <fieldset key={index} className="rounded-xl border border-slate-200 p-4">
            <legend className="px-1 text-sm font-semibold text-slate-700">
              Ligne {index + 1}
            </legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField
                label="Désignation"
                name={`line_description_${index}`}
                required={managed}
                maxLength={300}
                value={line.description}
                onChange={(event) => updateLine(index, "description", event.target.value)}
              />
              <TextField
                label="Quantité"
                name={`line_quantity_${index}`}
                type="number"
                min="0.001"
                step="0.001"
                inputMode="decimal"
                required={managed}
                value={line.quantity}
                onChange={(event) => updateLine(index, "quantity", event.target.value)}
              />
              <TextField
                label="Prix unitaire HT (€)"
                name={`line_unit_price_${index}`}
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                required={managed}
                value={line.unitPrice}
                onChange={(event) => updateLine(index, "unitPrice", event.target.value)}
              />
              <TextField
                label="Taux de TVA (%)"
                name={`line_vat_rate_${index}`}
                type="number"
                min="0"
                max="100"
                step="0.01"
                inputMode="decimal"
                required={managed}
                value={line.vatRate}
                onChange={(event) => updateLine(index, "vatRate", event.target.value)}
              />
            </div>
            {lineTotals ? (
              <p className="mt-3 text-sm text-slate-600">
                Total HT · {formatMoney(lineTotals.amountHtCents)} · Total TTC · {formatMoney(lineTotals.totalAmountCents)}
              </p>
            ) : null}
            {managed ? <button
              type="button"
              onClick={() => {
                setLines((current) => current.filter((_, lineIndex) => lineIndex !== index));
                setManaged(true);
              }}
              className="mt-3 min-h-10 rounded-lg border border-red-200 px-3 text-sm font-semibold text-red-700"
            >
              Retirer cette ligne
            </button> : null}
          </fieldset>
        );
      })}
      <button
        type="button"
        onClick={() => {
          setLines((current) => [
            ...current,
            { description: "", quantity: "", unitPrice: "", vatRate: "" },
          ]);
          setManaged(true);
        }}
        disabled={lines.length >= 100}
        className="min-h-11 rounded-xl border border-blue-800 px-4 text-sm font-semibold text-blue-800 disabled:opacity-50"
      >
        Ajouter une ligne
      </button>
      {legacyTotals && !managed ? (
        <AmountFields
          amountHtCents={legacyTotals.amountHtCents}
          vatAmountCents={legacyTotals.vatAmountCents}
          totalAmountCents={legacyTotals.totalAmountCents}
        />
      ) : null}
      {totals ? (
        <div className="rounded-xl bg-blue-50 p-4 text-sm text-slate-700">
          <p>Total HT · <strong>{formatMoney(totals.amountHtCents)}</strong></p>
          <p>TVA · <strong>{formatMoney(totals.vatAmountCents)}</strong></p>
          <p className="mt-1 text-base">Total TTC · <strong>{formatMoney(totals.totalAmountCents)}</strong></p>
        </div>
      ) : managed && hasCompleteTotals ? (
        <p role="alert" className="text-sm text-red-700">
          Les montants des lignes dépassent la limite autorisée.
        </p>
      ) : managed ? (
        <p className="text-sm text-slate-600">Complétez les lignes pour calculer automatiquement les totaux.</p>
      ) : null}
    </section>
  );
}
