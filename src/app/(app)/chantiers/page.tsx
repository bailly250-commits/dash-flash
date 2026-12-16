import Link from "next/link";
import { EmptyState, PageHeader, StatusBadge, Surface } from "@/components/ui";
import { formatDate, formatMoney } from "@/lib/format";
import { getWorkspace } from "@/lib/supabase/workspace";

const labels: Record<string, string> = { planned: "À venir", in_progress: "En cours", paused: "En pause", completed: "Terminé", cancelled: "Annulé" };
const tones: Record<string, "neutral" | "blue" | "orange" | "green" | "red"> = { planned: "blue", in_progress: "orange", paused: "neutral", completed: "green", cancelled: "red" };

export default async function ChantiersPage() {
  const workspace = await getWorkspace();
  if (workspace.status !== "ready") return null;
  const [{ data, error }, { data: clients, error: clientsError }] = await Promise.all([
    workspace.supabase.from("chantiers").select("id,name,client_id,status,progress,start_date,end_date,estimated_budget_cents").eq("company_id", workspace.companyId).order("created_at", { ascending: false }),
    workspace.supabase.from("clients").select("id,name").eq("company_id", workspace.companyId),
  ]);
  if (error || clientsError) throw new Error("Impossible de charger les chantiers.");
  const clientNames = new Map(clients.map(client => [client.id, client.name]));
  return <div>
    <PageHeader title="Chantier Flash" description="Planifiez les travaux, suivez l’avancement et gardez les étapes au même endroit." action={{ href: "/chantiers/nouveau", label: "+ Nouveau chantier" }} />
    <div className="mb-5 grid gap-3 sm:grid-cols-3">
      {[{ label: "Chantiers actifs", value: data.filter(x => ["planned", "in_progress", "paused"].includes(x.status)).length }, { label: "En cours", value: data.filter(x => x.status === "in_progress").length }, { label: "Terminés", value: data.filter(x => x.status === "completed").length }].map(item => <Surface key={item.label}><p className="text-sm text-slate-500">{item.label}</p><p className="mt-1 text-2xl font-bold">{item.value}</p></Surface>)}
    </div>
    {data.length === 0 ? <EmptyState title="Aucun chantier pour le moment" description="Créez votre premier chantier pour suivre son client, ses dates, son budget et ses tâches." action={{ href: "/chantiers/nouveau", label: "Créer un chantier" }} /> : <div className="grid gap-3">{data.map((chantier) => {
      return <Link key={chantier.id} href={`/chantiers/${chantier.id}`} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-300">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-bold text-slate-950">{chantier.name}</h2><p className="mt-1 text-sm text-slate-600">{clientNames.get(chantier.client_id) ?? "Client"}</p></div><StatusBadge tone={tones[chantier.status] ?? "neutral"}>{labels[chantier.status] ?? chantier.status}</StatusBadge></div>
        <div className="mt-4 flex flex-wrap justify-between gap-2 text-sm text-slate-600"><span>{chantier.start_date ? formatDate(chantier.start_date) : "Date à définir"}{chantier.end_date ? ` → ${formatDate(chantier.end_date)}` : ""}</span><span>{chantier.estimated_budget_cents === null ? "Budget non défini" : formatMoney(chantier.estimated_budget_cents)}</span></div>
        <div className="mt-3"><div className="mb-1 flex justify-between text-xs font-semibold text-slate-600"><span>Avancement</span><span>{chantier.progress}%</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-700" style={{ width: `${chantier.progress}%` }} /></div></div>
      </Link>;
    })}</div>}
  </div>;
}
