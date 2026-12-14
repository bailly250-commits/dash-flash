import Link from "next/link";
import { PageHeader, Surface } from "@/components/ui";
import { InvoiceForm } from "@/components/invoice-form";
import { todayInParis } from "@/lib/format";
import { getWorkspace } from "@/lib/supabase/workspace";

export default async function NewInvoicePage({
  searchParams,
}: {
  searchParams: Promise<{ client?: string }>;
}) {
  const [params, workspace] = await Promise.all([searchParams, getWorkspace()]);
  if (workspace.status !== "ready") return null;
  const { data: clients, error } = await workspace.supabase
    .from("clients")
    .select("id, name")
    .eq("company_id", workspace.companyId)
    .order("name");
  if (error) throw new Error("Impossible de charger la liste des clients.");
  if (!clients.length) {
    return (
      <div>
        <PageHeader title="Nouvelle facture" />
        <Surface>
          <p className="text-sm text-slate-700">Créez d’abord un client pour lui attribuer cette facture.</p>
          <Link href="/clients/nouveau" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-blue-800 px-4 font-semibold text-white">
            Créer un client
          </Link>
        </Surface>
      </div>
    );
  }
  if (params.client && !clients.some((client) => client.id === params.client)) {
    return (
      <div>
        <PageHeader title="Nouvelle facture" />
        <Surface><p className="text-sm text-red-700">Ce client n’est pas disponible dans votre espace.</p></Surface>
      </div>
    );
  }

  return (
    <div>
      <Link href="/argent" className="mb-4 inline-flex min-h-10 items-center text-sm font-semibold text-blue-800">
        ← Retour au Radar Argent
      </Link>
      <PageHeader title="Nouvelle facture" description="Saisissez les montants et l’échéance réels." />
      <Surface>
        <InvoiceForm clients={clients} today={todayInParis()} />
      </Surface>
    </div>
  );
}
