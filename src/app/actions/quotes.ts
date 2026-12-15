"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { textField, todayInParis } from "@/lib/format";
import { getWorkspaceForAction } from "@/lib/supabase/workspace";
import { documentAmounts, isValidDate } from "@/lib/validation";
import type { FormState } from "@/types/forms";

export async function saveQuoteAction(
  _previousState: FormState,
  formData: FormData,
): Promise<FormState> {
  const workspace = await getWorkspaceForAction();
  if ("error" in workspace) return { error: workspace.error };

  const id = textField(formData, "id");
  const quoteNumber = textField(formData, "quote_number");
  const clientId = textField(formData, "client_id");
  const status = textField(formData, "status");
  const sentAt = textField(formData, "sent_at");
  const followUpDate = textField(formData, "follow_up_date");
  const notes = textField(formData, "notes");
  const amounts = documentAmounts(formData);
  if (!quoteNumber || quoteNumber.length > 80 || !clientId) {
    return { error: "Le numéro du devis et le client sont obligatoires." };
  }
  if (notes.length > 4000) return { error: "Les notes sont trop longues (4 000 caractères maximum)." };
  if (!amounts) {
    return { error: "Vérifiez les montants HT, TVA et TTC (TTC = HT + TVA)." };
  }
  if (!["draft", "sent", "accepted", "rejected"].includes(status)) {
    return { error: "Le statut du devis est invalide." };
  }
  if (sentAt && !isValidDate(sentAt)) {
    return { error: "La date d’envoi n’est pas valide." };
  }
  if (status === "sent" && followUpDate && !isValidDate(followUpDate)) {
    return { error: "La relance doit être une date valide pour un devis envoyé." };
  }

  const values = {
    quote_number: quoteNumber,
    client_id: clientId,
    ...amounts,
    status: status as "draft" | "sent" | "accepted" | "rejected",
    sent_at:
      status === "draft"
        ? null
        : status === "sent"
          ? new Date(`${sentAt || todayInParis()}T12:00:00`).toISOString()
          : sentAt
            ? new Date(`${sentAt}T12:00:00`).toISOString()
            : null,
    follow_up_date: status === "sent" ? followUpDate || null : null,
    notes: notes || null,
  };
  const query = id
    ? workspace.supabase
        .from("quotes")
        .update(values)
        .eq("company_id", workspace.companyId)
        .eq("id", id)
        .select("id")
        .maybeSingle()
    : workspace.supabase
        .from("quotes")
        .insert({ ...values, company_id: workspace.companyId })
        .select("id")
        .single();
  const { data, error } = await query;
  if (error || !data) {
    return {
      error:
        error?.code === "23505"
          ? "Ce numéro de devis existe déjà."
          : "Impossible d’enregistrer le devis. Vérifiez les informations puis réessayez.",
    };
  }
  revalidatePath("/devis");
  revalidatePath("/");
  redirect(`/devis/${data.id}`);
}

export async function deleteQuoteAction(formData: FormData) {
  const workspace = await getWorkspaceForAction();
  if ("error" in workspace) redirect("/connexion?erreur=auth");

  const id = textField(formData, "id");
  if (!id) redirect("/devis?erreur=suppression");

  const { data: quote, error: quoteError } = await workspace.supabase
    .from("quotes")
    .select("id, client_id")
    .eq("company_id", workspace.companyId)
    .eq("id", id)
    .maybeSingle();
  if (quoteError) redirect(`/devis/${id}?erreur=suppression`);
  if (!quote) redirect("/devis");

  const { data, error } = await workspace.supabase
    .from("quotes")
    .delete()
    .eq("company_id", workspace.companyId)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error || !data) redirect(`/devis/${id}?erreur=suppression`);

  revalidatePath("/devis");
  revalidatePath("/");
  revalidatePath(`/clients/${quote.client_id}`);
  redirect("/devis");
}

export async function changeQuoteStatusAction(formData: FormData) {
  const workspace = await getWorkspaceForAction();
  if ("error" in workspace) redirect("/connexion?erreur=auth");

  const id = textField(formData, "id");
  const status = textField(formData, "status");
  const followUpDate = textField(formData, "follow_up_date");
  if (!id || !["sent", "accepted", "rejected"].includes(status)) {
    redirect("/devis?erreur=action-invalide");
  }
  if (status === "sent" && followUpDate && !isValidDate(followUpDate)) {
    redirect(`/devis/${id}?erreur=date`);
  }

  const { data, error } = await workspace.supabase
    .from("quotes")
    .update({
      status: status as "sent" | "accepted" | "rejected",
      ...(status === "sent"
        ? { sent_at: new Date(`${todayInParis()}T12:00:00`).toISOString() }
        : {}),
      follow_up_date: status === "sent" ? followUpDate || null : null,
    })
    .eq("company_id", workspace.companyId)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error || !data) redirect("/devis?erreur=enregistrement");

  revalidatePath("/devis");
  revalidatePath("/");
  redirect(`/devis/${id}`);
}
