"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { textField } from "@/lib/format";
import { getWorkspaceForAction } from "@/lib/supabase/workspace";
import type { FormState } from "@/types/forms";

export async function saveClientAction(
  _previousState: FormState,
  formData: FormData,
): Promise<FormState> {
  const workspace = await getWorkspaceForAction();
  if ("error" in workspace) return { error: workspace.error };

  const id = textField(formData, "id");
  const name = textField(formData, "name");
  const email = textField(formData, "email");
  const phone = textField(formData, "phone");
  const address = textField(formData, "address");
  const notes = textField(formData, "notes");
  if (name.length < 1 || name.length > 180) {
    return { error: "Le nom du client est obligatoire (180 caractères maximum)." };
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Vérifiez le format de l’adresse e-mail." };
  }
  if (email.length > 320 || phone.length > 50 || address.length > 1000 || notes.length > 2000) {
    return { error: "Certaines informations dépassent la longueur autorisée." };
  }

  const values = {
    name,
    email: email || null,
    phone: phone || null,
    address: address || null,
    notes: notes || null,
    updated_at: new Date().toISOString(),
  };
  const query = id
    ? workspace.supabase
        .from("clients")
        .update(values)
        .eq("company_id", workspace.companyId)
        .eq("id", id)
        .select("id")
        .maybeSingle()
    : workspace.supabase
        .from("clients")
        .insert({ ...values, company_id: workspace.companyId })
        .select("id")
        .single();

  const { data, error } = await query;
  if (error || !data) {
    return {
      error:
        error?.code === "23505"
          ? "Un client avec cette adresse e-mail existe déjà."
          : "Impossible d’enregistrer ce client. Vérifiez les informations puis réessayez.",
    };
  }

  revalidatePath("/clients");
  redirect(`/clients/${data.id}`);
}

export async function deleteClientAction(formData: FormData) {
  const workspace = await getWorkspaceForAction();
  if ("error" in workspace) redirect("/connexion?erreur=auth");

  const id = textField(formData, "id");
  if (!id) redirect("/clients?erreur=suppression");

  const { data: client, error: clientError } = await workspace.supabase
    .from("clients")
    .select("id")
    .eq("company_id", workspace.companyId)
    .eq("id", id)
    .maybeSingle();
  if (clientError) redirect(`/clients/${id}?erreur=suppression`);
  if (!client) redirect("/clients");

  const [quotes, invoices] = await Promise.all([
    workspace.supabase
      .from("quotes")
      .select("id")
      .eq("company_id", workspace.companyId)
      .eq("client_id", id)
      .limit(1),
    workspace.supabase
      .from("invoices")
      .select("id")
      .eq("company_id", workspace.companyId)
      .eq("client_id", id)
      .limit(1),
  ]);
  if (quotes.error || invoices.error) {
    redirect(`/clients/${id}?erreur=suppression`);
  }
  if (quotes.data.length > 0 || invoices.data.length > 0) {
    redirect(`/clients/${id}?erreur=documents`);
  }

  const { data, error } = await workspace.supabase
    .from("clients")
    .delete()
    .eq("company_id", workspace.companyId)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error || !data) redirect(`/clients/${id}?erreur=suppression`);

  revalidatePath("/clients");
  revalidatePath("/");
  redirect("/clients");
}
