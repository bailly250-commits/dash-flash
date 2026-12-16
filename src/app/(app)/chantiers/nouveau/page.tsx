import Link from "next/link";
import { createChantierAction } from "@/app/actions/chantiers";
import { PageHeader, Surface } from "@/components/ui";
import { getWorkspace } from "@/lib/supabase/workspace";

export default async function NouveauChantierPage() {
  const workspace = await getWorkspace();
  if (workspace.status !== "ready") return null;
  const { data: clients, error } = await workspace.supabase.from("clients").select("id,name").eq("company_id", workspace.companyId).order("name");
  if (error) throw new Error("Impossible de charger les clients.");
  return <div><PageHeader title="Nouveau chantier" description="Renseignez les informations principales du chantier." />
    <Surface><form action={createChantierAction} className="grid gap-4 sm:grid-cols-2">
      <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Nom du chantier<input required name="name" maxLength={180} className="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 px-3 font-normal" placeholder="Ex. Rénovation appartement" /></label>
      <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Client<select required name="client_id" defaultValue="" className="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 px-3 font-normal"><option value="" disabled>Choisir un client</option>{clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>{clients.length === 0 ? <span className="mt-1 block text-xs text-amber-700">Créez d’abord un client pour pouvoir créer un chantier.</span> : null}</label>
      <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Description<textarea name="description" maxLength={3000} rows={3} className="mt-1 block w-full rounded-xl border border-slate-300 p-3 font-normal" /></label>
      <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Adresse du chantier<input name="address" maxLength={300} className="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 px-3 font-normal" /></label>
      <label className="text-sm font-semibold text-slate-700">Date de début<input name="start_date" type="date" className="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 px-3 font-normal" /></label>
      <label className="text-sm font-semibold text-slate-700">Date de fin prévue<input name="end_date" type="date" className="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 px-3 font-normal" /></label>
      <label className="text-sm font-semibold text-slate-700">Budget estimé TTC (€)<input name="estimated_budget_euros" type="number" min="0" step="0.01" className="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 px-3 font-normal" /></label>
      <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Notes<textarea name="notes" maxLength={4000} rows={3} className="mt-1 block w-full rounded-xl border border-slate-300 p-3 font-normal" /></label>
      <div className="flex flex-wrap gap-3 sm:col-span-2"><button disabled={clients.length === 0} className="min-h-11 rounded-xl bg-blue-800 px-5 font-semibold text-white disabled:opacity-50">Créer le chantier</button><Link href="/chantiers" className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-5 font-semibold">Annuler</Link></div>
    </form></Surface>
  </div>;
}
