import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader, Surface } from "@/components/ui";
import { QuoteForm } from "@/components/quote-form";
import { getWorkspace } from "@/lib/supabase/workspace";

export default async function NewQuotePage({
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
        <PageHeader title="Nouveau devis" />
        <Surface>
          <p className="text-sm text-slate-700">Créez d’abord un client pour enregistrer son devis.</p>
          <Link href="/clients/nouveau" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-blue-800 px-4 font-semibold text-white">
            Créer un client
          </Link>
        </Surface>
      </div>
    );
  }
  if (params.client && !clients.some((client) => client.id === params.client)) notFound();

  return (
    <div>
      <Link href="/devis" className="mb-4 inline-flex min-h-10 items-center text-sm font-semibold text-blue-800">
        ← Retour aux devis
      </Link>
      <PageHeader title="Nouveau devis" description="Saisissez les montants réels du devis." />
      <Surface>
        <QuoteForm clients={clients} initialClientId={params.client} />
      </Surface>
    </div>
  );
}
