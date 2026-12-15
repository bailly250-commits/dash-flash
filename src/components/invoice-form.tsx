"use client";

import { useActionState } from "react";
import type { DocumentLineRow, InvoiceRow } from "@/lib/queries";
import { saveInvoiceAction } from "@/app/actions/invoices";
import { DocumentLinesEditor } from "./document-lines-editor";
import { FormError, SelectField, SubmitButton, TextAreaField, TextField } from "./form-ui";

export function InvoiceForm({
  clients,
  invoice,
  initialLines = [],
  today,
}: {
  clients: { id: string; name: string }[];
  invoice?: InvoiceRow;
  initialLines?: DocumentLineRow[];
  today: string;
}) {
  const [state, action] = useActionState(saveInvoiceAction, {});
  return (
    <form action={action} className="space-y-5">
      {invoice ? <input type="hidden" name="id" value={invoice.id} /> : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          label="Numéro de facture"
          name="invoice_number"
          required
          maxLength={80}
          defaultValue={invoice?.invoice_number ?? ""}
        />
        <SelectField
          label="Client"
          name="client_id"
          required
          defaultValue={invoice?.client_id ?? ""}
        >
          <option value="" disabled>Choisir un client</option>
          {clients.map((client) => (
            <option key={client.id} value={client.id}>{client.name}</option>
          ))}
        </SelectField>
      </div>
      <DocumentLinesEditor
        initialLines={initialLines}
        legacyTotals={
          invoice && initialLines.length === 0
            ? {
                amountHtCents: invoice.amount_ht_cents,
                vatAmountCents: invoice.vat_amount_cents,
                totalAmountCents: invoice.total_amount_cents,
              }
            : undefined
        }
      />
      <div className="grid gap-5 sm:grid-cols-3">
        <TextField
          label="Date d’émission"
          name="invoice_date"
          type="date"
          required
          defaultValue={invoice?.invoice_date ?? today}
        />
        <TextField
          label="Date d’échéance"
          name="due_date"
          type="date"
          required
          defaultValue={invoice?.due_date ?? ""}
        />
        <SelectField label="Statut" name="status" defaultValue={invoice?.status ?? "issued"}>
          <option value="draft">Brouillon</option>
          <option value="issued">Émise</option>
          {invoice?.status === "cancelled" ? <option value="cancelled">Annulée</option> : null}
        </SelectField>
      </div>
      <TextAreaField label="Notes" name="notes" maxLength={4000} defaultValue={invoice?.notes ?? ""} />
      <FormError message={state.error} />
      <SubmitButton>{invoice ? "Enregistrer la facture" : "Créer la facture"}</SubmitButton>
    </form>
  );
}
