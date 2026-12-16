import Link from "next/link";
import { notFound } from "next/navigation";
import { createChantierTaskAction, updateChantierAction, updateChantierTaskAction } from "@/app/actions/chantiers";
import { PageHeader, StatusBadge, Surface } from "@/components/ui";
import { formatDate, formatMoney } from "@/lib/format";
import { getWorkspace } from "@/lib/supabase/workspace";

const statusLabels: Record<string, string> = { planned: "À venir", in_progress: "En cours", paused: "En pause", completed: "Terminé", cancelled: "Annulé" };
const taskLabels: Record<string, string> = { todo: "À faire", in_progress: "En cours", completed: "Terminée", cancelled: "Annulée" };

export default async function ChantierDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const workspace = await getWorkspace();
  if (workspace.status !== "ready") return null;
  const [{ data: chantier, error }, { data: tasks, error: taskError }] = await Promise.all([
    workspace.supabase.from("chantiers").select("*").eq("company_id", workspace.companyId).eq("id", id).maybeSingle(),
    workspace.supabase.from("chantier_tasks").select("id,title,description,planned_date,status").eq("company_id", workspace.companyId).eq("chantier_id", id).order("planned_date", { ascending: true }),
  ]);
  if (error || taskError) throw new Error("Impossible de charger ce chantier.");
  if (!chantier) notFound();
  const { data: client } = await workspace.supabase.from("clients").select("name").eq("company_id", workspace.companyId).eq("id", chantier.client_id).maybeSingle();
  return <div><PageHeader title={chantier.name} description={`Client : ${client?.name ?? "—"}`} action={{ href: "/chantiers", label: "← Tous les chantiers" }} />
    <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
      <Surface><div className="flex items-center justify-between gap-3"><h2 className="text-lg font-bold">Avancement du chantier</h2><StatusBadge>{statusLabels[chantier.status]}</StatusBadge></div>
        <p className="mt-3 text-3xl font-extrabold">{chantier.progress}%</p><div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-blue-700" style={{ width: `${chantier.progress}%` }} /></div>
        <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2"><div><dt className="text-slate-500">Début</dt><dd className="font-semibold">{chantier.start_date ? formatDate(chantier.start_date) : "Non défini"}</dd></div><div><dt className="text-slate-500">Fin prévue</dt><dd className="font-semibold">{chantier.end_date ? formatDate(chantier.end_date) : "Non définie"}</dd></div><div><dt className="text-slate-500">Adresse</dt><dd className="font-semibold">{chantier.address || "Non renseignée"}</dd></div><div><dt className="text-slate-500">Budget estimé</dt><dd className="font-semibold">{chantier.estimated_budget_cents === null ? "Non défini" : formatMoney(chantier.estimated_budget_cents)}</dd></div></dl>
        {chantier.description ? <p className="mt-5 whitespace-pre-wrap text-sm text-slate-600">{chantier.description}</p> : null}
      </Surface>
      <Surface><h2 className="text-lg font-bold">Mettre à jour</h2><form action={updateChantierAction} className="mt-4 space-y-3"><input type="hidden" name="id" value={id} /><label className="block text-sm font-semibold">Statut<select name="status" defaultValue={chantier.status} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 font-normal">{Object.entries(statusLabels).map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select></label><label className="block text-sm font-semibold">Avancement (%)<input name="progress" type="number" min="0" max="100" defaultValue={chantier.progress} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 font-normal" /></label><label className="block text-sm font-semibold">Notes<textarea name="notes" rows={4} maxLength={4000} defaultValue={chantier.notes ?? ""} className="mt-1 w-full rounded-xl border border-slate-300 p-3 font-normal" /></label><button className="min-h-11 w-full rounded-xl bg-blue-800 px-4 font-semibold text-white">Enregistrer</button></form></Surface>
    </div>
    <section className="mt-6"><div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-bold">Étapes et tâches</h2><span className="text-sm text-slate-500">{tasks.length} tâche(s)</span></div>
      <div className="grid gap-3 lg:grid-cols-[1fr_0.8fr]">
        <div className="space-y-2">{tasks.length === 0 ? <Surface><p className="text-sm text-slate-600">Aucune tâche. Ajoutez les étapes à réaliser pour organiser le chantier.</p></Surface> : tasks.map(task => <Surface key={task.id}><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold">{task.title}</h3>{task.description ? <p className="mt-1 text-sm text-slate-600">{task.description}</p> : null}<p className="mt-2 text-xs text-slate-500">{task.planned_date ? formatDate(task.planned_date) : "Date non définie"}</p></div><form action={updateChantierTaskAction} className="flex items-center gap-2"><input type="hidden" name="chantier_id" value={id} /><input type="hidden" name="task_id" value={task.id} /><select aria-label={`Statut de ${task.title}`} name="status" defaultValue={task.status} className="min-h-10 rounded-lg border border-slate-300 px-2 text-sm">{Object.entries(taskLabels).map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select><button className="min-h-10 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white">OK</button></form></div></Surface>)}</div>
        <Surface><h3 className="font-bold">Ajouter une tâche</h3><form action={createChantierTaskAction} className="mt-3 space-y-3"><input type="hidden" name="chantier_id" value={id} /><label className="block text-sm font-semibold">Intitulé<input required name="title" maxLength={180} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 font-normal" /></label><label className="block text-sm font-semibold">Détail<textarea name="description" maxLength={2000} rows={3} className="mt-1 w-full rounded-xl border border-slate-300 p-3 font-normal" /></label><label className="block text-sm font-semibold">Date prévue<input name="planned_date" type="date" className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 font-normal" /></label><button className="min-h-11 w-full rounded-xl bg-blue-800 px-4 font-semibold text-white">Ajouter la tâche</button></form></Surface>
      </div>
    </section>
  </div>;
}
