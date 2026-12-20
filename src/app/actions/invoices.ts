"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { parseEuroAmount, textField } from "@/lib/format";
import { getWorkspaceForAction } from "@/lib/supabase/workspace";
import { documentAmounts, documentLines, isValidDate } from "@/lib/validation";
import type { FormState } from "@/types/forms";

export async function saveInvoiceAction(
  _previousState: FormState,
  formData: FormData,
): Promise<FormState> {
  const workspace = await getWorkspaceForAction();
  if ("error" in workspace) return { error: workspace.error };

  const id = textField(formData, "id");
  const invoiceNumber = textField(formData, "invoice_number");
  const clientId = textField(formData, "client_id");
  const invoiceDate = textField(formData, "invoice_date");
  const dueDate = textField(formData, "due_date");
  const status = textField(formData, "status");
  const notes = textField(formData, "notes");
  const parsedLines = documentLines(formData);
  const amounts = parsedLines.managed ? null : documentAmounts(formData);
  if (!invoiceNumber || invoiceNumber.length > 80 || !clientId) {
    return { error: "Le numéro de facture et le client sont obligatoires." };
  }
  if (!isValidDate(invoiceDate) || !isValidDate(dueDate)) {
    return { error: "Les dates d’émission et d’échéance sont obligatoires." };
  }
  if (dueDate < invoiceDate) {
    return { error: "L’échéance ne peut pas précéder la date d’émission." };
  }
  if (notes.length > 4000) return { error: "Les notes sont trop longues (4 000 caractères maximum)." };
  if (parsedLines.error) return { error: parsedLines.error };
  if (parsedLines.managed && parsedLines.lines?.length === 0 && !id) {
    return { error: "Ajoutez au moins une ligne détaillée à la facture." };
  }
  if (!parsedLines.managed && !amounts) {
    return { error: "Vérifiez les montants HT, TVA et TTC (TTC = HT + TVA)." };
  }
  if (
    status !== "draft"
  ) {
    return { error: "Enregistrez un brouillon, puis utilisez l’émission définitive." };
  }

  const values = {
    ...(id ? { id } : {}),
    invoice_number: invoiceNumber,
    client_id: clientId,
    invoice_date: invoiceDate,
    due_date: dueDate,
    status: "draft" as const,
    ...(amounts ?? {}),
    notes: notes || null,
  };
  const { data, error } = await workspace.supabase.rpc("save_document_with_lines", {
    p_kind: "invoice",
    p_document: values,
    p_manage_lines: parsedLines.managed,
    p_lines: parsedLines.lines,
  });
  if (error || !data) {
    return {
      error:
        error?.code === "23505"
          ? "Ce numéro de facture existe déjà."
          : "Impossible d’enregistrer la facture. Vérifiez les informations puis réessayez.",
    };
  }
  revalidatePath("/argent");
  revalidatePath("/");
  redirect(`/argent/${data}?enregistre=1#brouillon`);
}

export async function deleteInvoiceAction(formData: FormData) {
  const workspace = await getWorkspaceForAction();
  if ("error" in workspace) redirect("/connexion?erreur=auth");

  const id = textField(formData, "id");
  if (!id) redirect("/argent?erreur=suppression");

  const { data: invoice, error: invoiceError } = await workspace.supabase
    .from("invoices")
    .select("id, client_id, status")
    .eq("company_id", workspace.companyId)
    .eq("id", id)
    .maybeSingle();
  if (invoiceError) redirect(`/argent/${id}?erreur=suppression`);
  if (!invoice) redirect("/argent");
  if (invoice.status !== "draft") redirect(`/argent/${id}?erreur=definitive`);

  const { data: payments, error: paymentError } = await workspace.supabase
    .from("payments")
    .select("id")
    .eq("company_id", workspace.companyId)
    .eq("invoice_id", id)
    .limit(1);
  if (paymentError) redirect(`/argent/${id}?erreur=suppression`);
  if (payments.length > 0) redirect(`/argent/${id}?erreur=reglements`);

  const { data, error } = await workspace.supabase
    .from("invoices")
    .delete()
    .eq("company_id", workspace.companyId)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) {
    redirect(`/argent/${id}?erreur=${error.code === "23503" ? "reglements" : "suppression"}`);
  }
  if (!data) redirect("/argent");

  revalidatePath("/argent");
  revalidatePath("/");
  revalidatePath(`/clients/${invoice.client_id}`);
  redirect("/argent");
}

export async function addPaymentAction(
  _previousState: FormState,
  formData: FormData,
): Promise<FormState> {
  const workspace = await getWorkspaceForAction();
  if ("error" in workspace) return { error: workspace.error };

  const invoiceId = textField(formData, "invoice_id");
  const amount = parseEuroAmount(formData.get("amount"));
  const paidAt = textField(formData, "paid_at");
  const notes = textField(formData, "notes");
  if (!invoiceId || !amount || amount <= 0 || !isValidDate(paidAt)) {
    return { error: "Saisissez un montant positif et une date de règlement valide." };
  }
  if (notes.length > 2000) {
    return { error: "Les notes sont trop longues (2 000 caractères maximum)." };
  }

  const { data: invoice, error: invoiceError } = await workspace.supabase
    .from("invoices")
    .select("id, total_amount_cents, status")
    .eq("company_id", workspace.companyId)
    .eq("id", invoiceId)
    .maybeSingle();
  if (invoiceError || !invoice || invoice.status !== "issued") {
    return { error: "Cette facture n’est pas disponible pour un règlement." };
  }

  const { data: payments, error: paymentError } = await workspace.supabase
    .from("payments")
    .select("amount_cents")
    .eq("company_id", workspace.companyId)
    .eq("invoice_id", invoiceId);
  if (paymentError) {
    return { error: "Impossible de vérifier les règlements existants." };
  }
  const paid = payments.reduce((sum, payment) => sum + payment.amount_cents, 0);
  if (amount > invoice.total_amount_cents - paid) {
    return { error: "Le règlement dépasse le restant dû de cette facture." };
  }

  const { error } = await workspace.supabase.from("payments").insert({
    company_id: workspace.companyId,
    invoice_id: invoiceId,
    amount_cents: amount,
    paid_at: new Date(`${paidAt}T12:00:00`).toISOString(),
    notes: notes || null,
  });
  if (error) return { error: "Impossible d’enregistrer le règlement." };

  revalidatePath("/argent");
  revalidatePath(`/argent/${invoiceId}`);
  revalidatePath("/");
  redirect(`/argent/${invoiceId}`);
}
