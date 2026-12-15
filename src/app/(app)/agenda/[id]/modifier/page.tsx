import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { cancelAppointmentAction } from "@/app/actions/appointments";
import { AppointmentForm } from "@/components/appointment-form";
import { PageHeader, Surface } from "@/components/ui";
import { todayInParis } from "@/lib/format";
import { getWorkspace } from "@/lib/supabase/workspace";

export default async function EditAppointmentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const workspace = await getWorkspace();
  if (workspace.status !== "ready") return null;
  const { id } = await params;
  const [appointmentResult, clientsResult] = await Promise.all([
    workspace.supabase
      .from("appointments")
      .select(
        "id, client_id, appointment_date, appointment_time, address, notes, status",
      )
      .eq("company_id", workspace.companyId)
      .eq("id", id)
      .maybeSingle(),
    workspace.supabase
      .from("clients")
      .select("id, name")
      .eq("company_id", workspace.companyId)
      .order("name"),
  ]);
  if (appointmentResult.error || clientsResult.error) {
    throw new Error("Impossible de charger ce rendez-vous.");
  }
  if (!appointmentResult.data) notFound();
  if (appointmentResult.data.status === "cancelled") {
    redirect(`/agenda?mois=${appointmentResult.data.appointment_date.slice(0, 7)}&jour=${appointmentResult.data.appointment_date}`);
  }

  return (
    <div>
      <Link
        href={`/agenda?mois=${appointmentResult.data.appointment_date.slice(0, 7)}&jour=${appointmentResult.data.appointment_date}`}
        className="mb-4 inline-flex min-h-10 items-center text-sm font-semibold text-blue-800"
      >
        ← Retour à l’agenda
      </Link>
      <PageHeader title="Modifier le rendez-vous" description="Mettez à jour les informations du rendez-vous." />
      <Surface>
        <AppointmentForm
          appointment={appointmentResult.data}
          clients={clientsResult.data}
          defaultDate={todayInParis()}
        />
        <form action={cancelAppointmentAction} className="mt-5 border-t border-slate-200 pt-5">
          <input type="hidden" name="id" value={appointmentResult.data.id} />
          <button type="submit" className="min-h-11 rounded-xl px-3 text-sm font-semibold text-red-700 hover:bg-red-50">
            Annuler ce rendez-vous
          </button>
        </form>
      </Surface>
    </div>
  );
}
