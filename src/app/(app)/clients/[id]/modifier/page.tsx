import Link from "next/link";
import { notFound } from "next/navigation";
import { ClientForm } from "@/components/client-form";
import { PageHeader, Surface } from "@/components/ui";
import { getWorkspace } from "@/lib/supabase/workspace";

export default async function EditClientPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, workspace] = await Promise.all([params, getWorkspace()]);
  if (workspace.status !== "ready") return null;
  const { data: client, error } = await workspace.supabase
    .from("clients")
    .select("*")
    .eq("company_id", workspace.companyId)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("Impossible de charger ce client.");
  if (!client) notFound();

  return (
    <div>
      <Link href={`/clients/${id}`} className="mb-4 inline-flex min-h-10 items-center text-sm font-semibold text-blue-800">
        ← Retour à la fiche client
      </Link>
      <PageHeader title="Modifier le client" />
      <Surface><ClientForm client={client} /></Surface>
    </div>
  );
}
