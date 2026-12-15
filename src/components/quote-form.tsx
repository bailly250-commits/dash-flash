"use client";

import { useActionState } from "react";
import type { DocumentLineRow, QuoteRow } from "@/lib/queries";
import { saveQuoteAction } from "@/app/actions/quotes";
import { DocumentLinesEditor } from "./document-lines-editor";
import { FormError, SelectField, SubmitButton, TextAreaField, TextField } from "./form-ui";

export function QuoteForm({
  clients,
  quote,
  initialLines = [],
  initialClientId,
}: {
  clients: { id: string; name: string }[];
  quote?: QuoteRow;
  initialLines?: DocumentLineRow[];
  initialClientId?: string;
}) {
  const [state, action] = useActionState(saveQuoteAction, {});
  return (
    <form action={action} className="space-y-5">
      {quote ? <input type="hidden" name="id" value={quote.id} /> : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          label="Numéro du devis"
          name="quote_number"
          required
          maxLength={80}
          defaultValue={quote?.quote_number ?? ""}
        />
        <SelectField
          label="Client"
          name="client_id"
          required
          defaultValue={quote?.client_id ?? initialClientId ?? ""}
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
          quote && initialLines.length === 0
            ? {
                amountHtCents: quote.amount_ht_cents,
                vatAmountCents: quote.vat_amount_cents,
                totalAmountCents: quote.total_amount_cents,
              }
            : undefined
        }
      />
      <div className="grid gap-5 sm:grid-cols-3">
        <SelectField label="Statut" name="status" defaultValue={quote?.status ?? "draft"}>
          <option value="draft">Brouillon</option>
          <option value="sent">Envoyé</option>
          <option value="accepted">Accepté</option>
          <option value="rejected">Refusé</option>
        </SelectField>
        <TextField
          label="Date d’envoi"
          name="sent_at"
          type="date"
          defaultValue={quote?.sent_at?.slice(0, 10) ?? ""}
        />
        <TextField
          label="Prochaine relance"
          name="follow_up_date"
          type="date"
          defaultValue={quote?.follow_up_date ?? ""}
        />
      </div>
      <TextAreaField label="Notes" name="notes" maxLength={4000} defaultValue={quote?.notes ?? ""} />
      <FormError message={state.error} />
      <SubmitButton>{quote ? "Enregistrer le devis" : "Créer le devis"}</SubmitButton>
    </form>
  );
}
