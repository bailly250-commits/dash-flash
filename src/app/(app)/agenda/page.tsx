import { AgendaCalendar } from "@/components/agenda-calendar";
import { PageHeader } from "@/components/ui";
import { getClientNames } from "@/lib/queries";
import { todayInParis } from "@/lib/format";
import { isValidDate } from "@/lib/validation";
import { getWorkspace } from "@/lib/supabase/workspace";

function validMonth(value: string | undefined) {
  return value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : null;
}

export default async function AgendaPage({
  searchParams,
}: {
  searchParams: Promise<{ mois?: string; jour?: string; erreur?: string }>;
}) {
  const workspace = await getWorkspace();
  if (workspace.status !== "ready") return null;

  const params = await searchParams;
  const today = todayInParis();
  const month = validMonth(params.mois) ?? today.slice(0, 7);
  const start = `${month}-01`;
  const [year, monthNumber] = month.split("-").map(Number);
  const endDate = new Date(Date.UTC(year, monthNumber, 1));
  const end = `${endDate.getUTCFullYear()}-${String(endDate.getUTCMonth() + 1).padStart(2, "0")}-01`;
  const { data, error } = await workspace.supabase
    .from("appointments")
    .select(
      "id, client_id, appointment_date, appointment_time, address, notes, status",
    )
    .eq("company_id", workspace.companyId)
    .gte("appointment_date", start)
    .lt("appointment_date", end)
    .order("appointment_date")
    .order("appointment_time");
  if (error) throw new Error("Impossible de charger les rendez-vous.");

  const clientNames = await getClientNames(
    workspace.supabase,
    data.map((appointment) => appointment.client_id),
  );
  const appointments = data.map((appointment) => ({
    ...appointment,
    client_name: clientNames.get(appointment.client_id) ?? "Client",
  }));
  const requestedDay =
    params.jour && isValidDate(params.jour) && params.jour.startsWith(month)
      ? params.jour
      : today.startsWith(month)
        ? today
        : start;

  return (
    <div>
      <PageHeader
        eyebrow="Votre planning"
        title="Agenda"
        description="Planifiez vos rendez-vous et retrouvez-les par client."
        action={{ href: `/agenda/nouveau?date=${requestedDay}`, label: "Nouveau rendez-vous" }}
      />
      {params.erreur === "annulation" ? (
        <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
          Impossible d’annuler ce rendez-vous. Il a peut-être déjà été modifié.
        </p>
      ) : null}
      <AgendaCalendar
        appointments={appointments}
        month={month}
        selectedDay={requestedDay}
      />
    </div>
  );
}
