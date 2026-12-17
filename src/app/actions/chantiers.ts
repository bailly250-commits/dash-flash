"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { textField } from "@/lib/format";
import { getWorkspaceForAction } from "@/lib/supabase/workspace";

const chantierStatuses = ["planned", "in_progress", "paused", "completed", "cancelled"] as const;
const taskStatuses = ["todo", "in_progress", "completed", "cancelled"] as const;

export async function createChantierAction(formData: FormData) {
  const workspace = await getWorkspaceForAction();
  if ("error" in workspace) redirect("/connexion?erreur=auth");
  const name = textField(formData, "name");
  const clientId = textField(formData, "client_id");
  const description = textField(formData, "description");
  const address = textField(formData, "address");
  const startDate = textField(formData, "start_date");
  const endDate = textField(formData, "end_date");
  const budget = textField(formData, "estimated_budget_euros");
  const notes = textField(formData, "notes");
  if (name.length < 1 || name.length > 180 || !clientId) redirect("/chantiers/nouveau?erreur=champs");
  if (description.length > 3000 || address.length > 300 || notes.length > 4000) redirect("/chantiers/nouveau?erreur=longueur");
  if (startDate && !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) redirect("/chantiers/nouveau?erreur=date");
  if (endDate && (!/^\d{4}-\d{2}-\d{2}$/.test(endDate) || (startDate && endDate < startDate))) redirect("/chantiers/nouveau?erreur=date");
  const budgetNumber = budget ? Number(budget.replace(",", ".")) : null;
  if (budgetNumber !== null && (!Number.isFinite(budgetNumber) || budgetNumber < 0 || budgetNumber > 100000000)) redirect("/chantiers/nouveau?erreur=budget");
  const { data, error } = await workspace.supabase.from("chantiers").insert({
    company_id: workspace.companyId,
    client_id: clientId,
    name,
    description: description || null,
    address: address || null,
    start_date: startDate || null,
    end_date: endDate || null,
    estimated_budget_cents: budgetNumber === null ? null : Math.round(budgetNumber * 100),
    notes: notes || null,
  }).select("id").maybeSingle();
  if (error || !data) redirect("/chantiers/nouveau?erreur=enregistrement");
  revalidatePath("/chantiers");
  redirect(`/chantiers/${data.id}`);
}

export async function updateChantierAction(formData: FormData) {
  const workspace = await getWorkspaceForAction();
  if ("error" in workspace) redirect("/connexion?erreur=auth");
  const id = textField(formData, "id");
  const status = textField(formData, "status");
  const progress = Number(textField(formData, "progress"));
  const notes = textField(formData, "notes");
  if (!id || !chantierStatuses.includes(status as typeof chantierStatuses[number]) || !Number.isInteger(progress) || progress < 0 || progress > 100 || notes.length > 4000) redirect("/chantiers?erreur=champs");
  const { error } = await workspace.supabase.from("chantiers").update({ status: status as typeof chantierStatuses[number], progress, notes: notes || null, updated_at: new Date().toISOString() }).eq("company_id", workspace.companyId).eq("id", id);
  if (error) redirect(`/chantiers/${id}?erreur=enregistrement`);
  revalidatePath("/chantiers");
  revalidatePath(`/chantiers/${id}`);
  redirect(`/chantiers/${id}`);
}

export async function createChantierTaskAction(formData: FormData) {
  const workspace = await getWorkspaceForAction();
  if ("error" in workspace) redirect("/connexion?erreur=auth");
  const chantierId = textField(formData, "chantier_id");
  const title = textField(formData, "title");
  const description = textField(formData, "description");
  const plannedDate = textField(formData, "planned_date");
  if (!chantierId || title.length < 1 || title.length > 180 || description.length > 2000 || (plannedDate && !/^\d{4}-\d{2}-\d{2}$/.test(plannedDate))) redirect(`/chantiers/${chantierId}?erreur=tache`);
  const { error } = await workspace.supabase.from("chantier_tasks").insert({ company_id: workspace.companyId, chantier_id: chantierId, title, description: description || null, planned_date: plannedDate || null });
  if (error) redirect(`/chantiers/${chantierId}?erreur=tache`);
  revalidatePath(`/chantiers/${chantierId}`);
  redirect(`/chantiers/${chantierId}`);
}

export async function updateChantierTaskAction(formData: FormData) {
  const workspace = await getWorkspaceForAction();
  if ("error" in workspace) redirect("/connexion?erreur=auth");
  const chantierId = textField(formData, "chantier_id");
  const taskId = textField(formData, "task_id");
  const status = textField(formData, "status");
  if (!chantierId || !taskId || !taskStatuses.includes(status as typeof taskStatuses[number])) redirect("/chantiers");
  const { error } = await workspace.supabase.from("chantier_tasks").update({ status: status as typeof taskStatuses[number] }).eq("company_id", workspace.companyId).eq("id", taskId).eq("chantier_id", chantierId);
  if (error) redirect(`/chantiers/${chantierId}?erreur=tache`);
  revalidatePath(`/chantiers/${chantierId}`);
  redirect(`/chantiers/${chantierId}`);
}
