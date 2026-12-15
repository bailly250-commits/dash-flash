import Link from "next/link";
import { EmptyState, MetricCard, PageHeader, Surface } from "@/components/ui";
import { daysSince, formatMoney, formatDate, todayInParis } from "@/lib/format";
import { getClientNames, getPaymentsByInvoice } from "@/lib/queries";
import { getWorkspace } from "@/lib/supabase/workspace";

export default async function TodayPage() {
  const workspace = await getWorkspace();
  if (workspace.status !== "ready") return null;

  const today = todayInParis();
  const [invoiceResult, quoteResult, appointmentResult] = await Promise.all([
    workspace.supabase
      .from("invoices")
      .select(
        "id, invoice_number, client_id, total_amount_cents, due_date, created_at",
      )
      .eq("company_id", workspace.companyId)
      .eq("status", "issued")
      .lt("due_date", today)
      .order("due_date", { ascending: true }),
    workspace.supabase
      .from("quotes")
      .select(
        "id, quote_number, client_id, total_amount_cents, follow_up_date, created_at",
      )
      .eq("company_id", workspace.companyId)
      .eq("status", "sent")
      .lte("follow_up_date", today)
      .order("follow_up_date", { ascending: true }),
    workspace.supabase
      .from("appointments")
      .select("id, client_id, appointment_date, appointment_time, address, notes")
      .eq("company_id", workspace.companyId)
      .eq("appointment_date", today)
      .eq("status", "scheduled")
      .order("appointment_time", { ascending: true }),
  ]);
  if (invoiceResult.error || quoteResult.error || appointmentResult.error) {
    throw new Error("Impossible de charger les alertes du jour.");
  }

  const invoices = invoiceResult.data;
  const overdueInvoiceIds = invoices.map((invoice) => invoice.id);
  const [paymentsByInvoice, clientNames] = await Promise.all([
    getPaymentsByInvoice(workspace.supabase, overdueInvoiceIds),
    getClientNames(
      workspace.supabase,
      [
        ...invoices.map((invoice) => invoice.client_id),
        ...quoteResult.data.map((quote) => quote.client_id),
        ...appointmentResult.data.map((appointment) => appointment.client_id),
      ],
    ),
  ]);

  const overdueInvoices = invoices.flatMap((invoice) => {
    const balance =
      invoice.total_amount_cents -
      (paymentsByInvoice.get(invoice.id) ?? 0);
    if (balance <= 0) return [];
    return [{
      type: "invoice" as const,
      id: invoice.id,
      client: clientNames.get(invoice.client_id) ?? "Client",
      reference: invoice.invoice_number,
      amount: balance,
      date: invoice.due_date,
      age: daysSince(invoice.due_date, today),
    }];
  });
  const quotesToFollowUp = quoteResult.data.flatMap((quote) => {
    if (!quote.follow_up_date) return [];
    return [{
      type: "quote" as const,
      id: quote.id,
      client: clientNames.get(quote.client_id) ?? "Client",
      reference: quote.quote_number,
      amount: quote.total_amount_cents,
      date: quote.follow_up_date,
      age: daysSince(quote.follow_up_date, today),
    }];
  });
  const alerts = [...overdueInvoices, ...quotesToFollowUp].sort(
    (left, right) =>
      (left.type === "invoice" ? 0 : 1) -
        (right.type === "invoice" ? 0 : 1) ||
      right.age - left.age,
  );
  const overdueTotal = overdueInvoices.reduce((sum, item) => sum + item.amount, 0);
  const quoteTotal = quotesToFollowUp.reduce((sum, item) => sum + item.amount, 0);

  return (
    <div>
      <PageHeader
        eyebrow={formatDate(today)}
        title="Le flash du jour"
        description="Les actions qui méritent votre attention maintenant."
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <MetricCard
          label="Argent à récupérer"
          value={formatMoney(overdueTotal)}
          tone={overdueTotal > 0 ? "red" : "green"}
          href="/argent?vue=retard"
        />
        <MetricCard
          label="Devis à relancer"
          value={formatMoney(quoteTotal)}
          tone={quotesToFollowUp.length > 0 ? "orange" : "blue"}
          href="/devis?statut=relance"
        />
        <MetricCard
          label="Actions du jour"
          value={String(alerts.length)}
          tone={alerts.length > 0 ? "orange" : "green"}
          href="#actions"
        />
      </div>

      <section className="mt-8">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-950">Rendez-vous du jour</h2>
            <p className="text-sm text-slate-600">Votre agenda, sans quitter le Flash.</p>
          </div>
          <Link
            href="/agenda"
            className="min-h-10 rounded-xl px-3 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-50"
          >
            Voir l’agenda
          </Link>
        </div>
        {appointmentResult.data.length === 0 ? (
          <EmptyState
            title="Aucun rendez-vous aujourd’hui"
            description="Les rendez-vous planifiés pour aujourd’hui apparaîtront ici."
            action={{ href: `/agenda/nouveau?date=${today}`, label: "Ajouter un rendez-vous" }}
          />
        ) : (
          <div className="space-y-3">
            {appointmentResult.data.map((appointment) => (
              <Surface
                key={appointment.id}
                className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-blue-800">
                    {appointment.appointment_time.slice(0, 5)}
                  </p>
                  <p className="mt-1 truncate font-semibold text-slate-950">
                    {clientNames.get(appointment.client_id) ?? "Client"}
                  </p>
                  {appointment.address ? (
                    <p className="mt-1 truncate text-sm text-slate-600">{appointment.address}</p>
                  ) : null}
                  {appointment.notes ? (
                    <p className="mt-1 line-clamp-2 text-sm text-slate-600">{appointment.notes}</p>
                  ) : null}
                </div>
                <Link
                  href={`/agenda/${appointment.id}/modifier`}
                  className="flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Modifier
                </Link>
              </Surface>
            ))}
          </div>
        )}
      </section>

      <section id="actions" className="mt-8">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-950">À traiter</h2>
            <p className="text-sm text-slate-600">
              Factures en retard et devis arrivés à leur date de relance.
            </p>
          </div>
          <span className="rounded-full bg-slate-200 px-3 py-1 text-sm font-bold text-slate-700">
            {alerts.length}
          </span>
        </div>
        {alerts.length === 0 ? (
          <EmptyState
            title="Rien à traiter aujourd’hui"
            description="Les alertes apparaîtront ici à partir des factures et devis enregistrés."
            action={{ href: "/devis/nouveau", label: "Créer un devis" }}
          />
        ) : (
          <div className="space-y-3">
            {alerts.map((alert) => {
              const isInvoice = alert.type === "invoice";
              const href = isInvoice ? `/argent/${alert.id}` : `/devis/${alert.id}`;
              return (
                <Surface
                  key={`${alert.type}-${alert.id}`}
                  className={`flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between ${
                    isInvoice ? "border-l-4 border-l-red-500" : "border-l-4 border-l-orange-400"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
                      {isInvoice ? "Facture en retard" : "Devis à relancer"} · {alert.reference}
                    </p>
                    <p className="mt-1 truncate text-base font-semibold text-slate-950">
                      {alert.client}
                    </p>
                    <p className={`mt-1 text-sm ${isInvoice ? "text-red-700" : "text-orange-800"}`}>
                      {isInvoice ? "Échéance dépassée" : "Date de relance dépassée"} depuis{" "}
                      {alert.age} {alert.age === 1 ? "jour" : "jours"} · {formatDate(alert.date)}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <p className="text-xl font-bold tabular-nums text-slate-950">
                      {formatMoney(alert.amount)}
                    </p>
                    <Link
                      href={href}
                      className="flex min-h-11 shrink-0 items-center rounded-xl bg-blue-800 px-4 text-sm font-semibold text-white hover:bg-blue-900"
                    >
                      {isInvoice ? "Voir facture" : "Voir devis"}
                    </Link>
                  </div>
                </Surface>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
