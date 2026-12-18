import { getWorkspace } from "@/lib/supabase/workspace";
import Link from "next/link";
import { ClientForm } from "@/components/client-form";
import { PageHeader, Surface } from "@/components/ui";

export default async function NewClientPage() {
  const workspace = await getWorkspace();
  if (workspace.status !== "ready") return null;
  return (
    <div>
      <Link href="/clients" className="mb-4 inline-flex min-h-10 items-center text-sm font-semibold text-blue-800">
        ← Retour aux clients
      </Link>
      <PageHeader title="Nouveau client" description="Enregistrez les coordonnées utiles." />
      <Surface>
        <ClientForm />
      </Surface>
    </div>
  );
}
