"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { textField } from "@/lib/format";
import { isValidDate } from "@/lib/validation";
import { getWorkspaceForAction } from "@/lib/supabase/workspace";
import type { FormState } from "@/types/forms";

const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export async function saveAppointmentAction(
  _previousState: FormState,
  formData: FormData,
): Promise<FormState> {
  const workspace = await getWorkspaceForAction();
  if ("error" in workspace) return { error: workspace.error };

  const id = textField(formData, "id");
  const clientId = textField(formData, "client_id");
  const date = textField(formData, "appointment_date");
  const time = textField(formData, "appointment_time");
  const address = textField(formData, "address");
  const notes = textField(formData, "notes");
  if (!clientId) return { error: "Sélectionnez un client." };
  if (!isValidDate(date)) return { error: "Choisissez une date valide." };
  if (!timePattern.test(time)) return { error: "Choisissez une heure valide." };
  if (address.length > 1000 || notes.length > 2000) {
    return { error: "L’adresse ou les notes dépassent la longueur autorisée." };
  }

  const { data: client, error: clientError } = await workspace.supabase
    .from("clients")
    .select("id")
    .eq("company_id", workspace.companyId)
    .eq("id", clientId)
    .maybeSingle();
  if (clientError) return { error: "Impossible de vérifier le client sélectionné." };
  if (!client) return { error: "Ce client n’appartient pas à votre entreprise." };

  const values = {
    client_id: clientId,
    appointment_date: date,
    appointment_time: time,
    address: address || null,
    notes: notes || null,
    updated_at: new Date().toISOString(),
  };

  if (id) {
    const { data: existing, error: existingError } = await workspace.supabase
      .from("appointments")
      .select("status")
      .eq("company_id", workspace.companyId)
      .eq("id", id)
      .maybeSingle();
    if (existingError) return { error: "Impossible de vérifier ce rendez-vous." };
    if (!existing) return { error: "Ce rendez-vous est introuvable." };
    if (existing.status === "cancelled") {
      return { error: "Un rendez-vous annulé ne peut plus être modifié." };
    }

    const { data, error } = await workspace.supabase
      .from("appointments")
      .update(values)
      .eq("company_id", workspace.companyId)
      .eq("id", id)
      .eq("status", "scheduled")
      .select("id")
      .maybeSingle();
    if (error || !data) {
      return { error: "Impossible d’enregistrer les modifications du rendez-vous." };
    }
  } else {
    const { data, error } = await workspace.supabase
      .from("appointments")
      .insert({ ...values, company_id: workspace.companyId })
      .select("id")
      .single();
    if (error || !data) {
      return { error: "Impossible de créer ce rendez-vous. Réessayez." };
    }
  }

  revalidatePath("/");
  revalidatePath("/agenda");
  redirect(`/agenda?mois=${date.slice(0, 7)}&jour=${date}`);
}

export async function cancelAppointmentAction(formData: FormData) {
  const workspace = await getWorkspaceForAction();
  if ("error" in workspace) redirect("/connexion?erreur=auth");

  const id = textField(formData, "id");
  const { data, error } = await workspace.supabase
    .from("appointments")
    .update({ status: "cancelled", updated_at: new Date().toISOString() })
    .eq("company_id", workspace.companyId)
    .eq("id", id)
    .eq("status", "scheduled")
    .select("appointment_date")
    .maybeSingle();
  if (error || !data) redirect("/agenda?erreur=annulation");

  revalidatePath("/");
  revalidatePath("/agenda");
  redirect(
    `/agenda?mois=${data.appointment_date.slice(0, 7)}&jour=${data.appointment_date}`,
  );
}
