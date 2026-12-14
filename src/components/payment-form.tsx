"use client";

import { useActionState } from "react";
import { addPaymentAction } from "@/app/actions/invoices";
import { euroField } from "@/lib/validation";
import { FormError, SubmitButton, TextAreaField, TextField } from "./form-ui";

export function PaymentForm({
  invoiceId,
  balanceCents,
  today,
}: {
  invoiceId: string;
  balanceCents: number;
  today: string;
}) {
  const [state, action] = useActionState(addPaymentAction, {});
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="invoice_id" value={invoiceId} />
      <TextField
        label="Montant reçu (€)"
        name="amount"
        type="number"
        min="0.01"
        max={euroField(balanceCents)}
        step="0.01"
        inputMode="decimal"
        required
      />
      <TextField
        label="Date du règlement"
        name="paid_at"
        type="date"
        defaultValue={today}
        required
      />
      <TextAreaField label="Notes" name="notes" maxLength={2000} />
      <FormError message={state.error} />
      <SubmitButton>Enregistrer le règlement</SubmitButton>
    </form>
  );
}
