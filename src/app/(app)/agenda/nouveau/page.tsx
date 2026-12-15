import Link from "next/link";
import { AppointmentForm } from "@/components/appointment-form";
import { PageHeader, Surface } from "@/components/ui";
import { todayInParis } from "@/lib/format";
import { isValidDate } from "@/lib/validation";
import { getWorkspace } from "@/lib/supabase/workspace";

export default async function NewAppointmentPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const workspace = await getWorkspace();
  if (workspace.status !== "ready") return null;
  const params = await searchParams;
  const defaultDate =
    params.date && isValidDate(params.date) ? params.date : todayInParis();
  const { data: clients, error } = await workspace.supabase
    .from("clients")
    .select("id, name")
    .eq("company_id", workspace.companyId)
    .order("name");
  if (error) throw new Error("Impossible de charger les clients.");

  return (
    <div>
      <Link href="/agenda" className="mb-4 inline-flex min-h-10 items-center text-sm font-semibold text-blue-800">
        ← Retour à l’agenda
      </Link>
      <PageHeader title="Nouveau rendez-vous" description="Choisissez un client et les détails du rendez-vous." />
      {clients.length === 0 ? (
        <Surface>
          <p className="font-semibold text-slate-950">Aucun client disponible</p>
          <p className="mt-2 text-sm text-slate-600">Créez d’abord un client pour pouvoir l’associer à un rendez-vous.</p>
          <Link href="/clients/nouveau" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-blue-800 px-4 text-sm font-semibold text-white hover:bg-blue-900">
            Créer un client
          </Link>
        </Surface>
      ) : (
        <Surface>
          <AppointmentForm clients={clients} defaultDate={defaultDate} />
        </Surface>
      )}
    </div>
  );
}
