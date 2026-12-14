import Link from "next/link";
import { EmptyState, PageHeader, Surface } from "@/components/ui";
import { getWorkspace } from "@/lib/supabase/workspace";

export default async function ClientsPage() {
  const workspace = await getWorkspace();
  if (workspace.status !== "ready") return null;

  const { data: clients, error } = await workspace.supabase
    .from("clients")
    .select("id, name, email, phone")
    .eq("company_id", workspace.companyId)
    .order("name");
  if (error) throw new Error("Impossible de charger les clients.");

  return (
    <div>
      <PageHeader
        eyebrow="Votre carnet"
        title="Clients"
        description="Retrouvez les coordonnées et l’historique de chaque client."
        action={{ href: "/clients/nouveau", label: "Nouveau client" }}
      />
      {clients.length === 0 ? (
        <EmptyState
          title="Aucun client pour le moment"
          description="Ajoutez votre premier client pour pouvoir créer des devis et des factures."
          action={{ href: "/clients/nouveau", label: "Créer un client" }}
        />
      ) : (
        <div className="space-y-3">
          {clients.map((client) => (
            <Link key={client.id} href={`/clients/${client.id}`} className="block">
              <Surface className="transition hover:border-blue-300 hover:shadow-md">
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <h2 className="truncate font-semibold text-slate-950">{client.name}</h2>
                    <p className="mt-1 truncate text-sm text-slate-600">
                      {[client.email, client.phone].filter(Boolean).join(" · ") || "Aucune coordonnée"}
                    </p>
                  </div>
                  <span aria-hidden="true" className="text-xl text-blue-700">→</span>
                </div>
              </Surface>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
