import Link from "next/link";
import { DailyActions } from "@/components/daily-actions";
import { MetricCard, PageHeader } from "@/components/ui";
import { daysSince, formatMoney, formatDate, todayInParis } from "@/lib/format";
import { selectTopDailyActions, type DailyAction } from "@/lib/daily-actions";
import { getClientDetails, getPaymentsByInvoice } from "@/lib/queries";
import { getWorkspace } from "@/lib/supabase/workspace";

export default async function TodayPage() {
  const workspace = await getWorkspace();
  if (workspace.status !== "ready") return null;

  const today = todayInParis();
  const [invoiceResult, quoteResult, appointmentResult] = await Promise.all([
    workspace.supabase
      .from("invoices")
      .select(
        "id, invoice_number, client_id, total_amount_cents, due_date",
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
      .gte("appointment_date", today)
      .eq("status", "scheduled")
      .order("appointment_date", { ascending: true })
      .order("appointment_time", { ascending: true }),
  ]);
  if (invoiceResult.error || quoteResult.error || appointmentResult.error) {
    throw new Error("Impossible de charger les alertes du jour.");
  }

  const invoices = invoiceResult.data;
  const overdueInvoiceIds = invoices.map((invoice) => invoice.id);
  const [paymentsByInvoice, clientDetails] = await Promise.all([
    getPaymentsByInvoice(workspace.supabase, overdueInvoiceIds),
    getClientDetails(
      workspace.supabase,
      [
        ...invoices.map((invoice) => invoice.client_id),
        ...quoteResult.data.map((quote) => quote.client_id),
        ...appointmentResult.data.map((appointment) => appointment.client_id),
      ],
      workspace.companyId,
    ),
  ]);

  const parisTime = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Paris",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date());
  const clientFor = (clientId: string) => {
    const client = clientDetails.get(clientId);
    if (!client) throw new Error("Impossible de charger un client associé à une action.");
    return client;
  };
  const actions: DailyAction[] = [
    ...invoices.flatMap((invoice): DailyAction[] => {
      const balance =
        invoice.total_amount_cents -
        (paymentsByInvoice.get(invoice.id) ?? 0);
      if (balance <= 0) return [];
      const client = clientFor(invoice.client_id);
      const age = daysSince(invoice.due_date, today);
      return [{
        type: "invoice",
        id: invoice.id,
        clientName: client.name,
        clientEmail: client.email,
        reference: invoice.invoice_number,
        amountCents: balance,
        dueDate: invoice.due_date,
        daysOverdue: age,
        reason: `Échue depuis ${age} ${age === 1 ? "jour" : "jours"} · les factures impayées passent en premier.`,
      }];
    }),
    ...quoteResult.data.flatMap((quote): DailyAction[] => {
      if (!quote.follow_up_date) return [];
      const client = clientFor(quote.client_id);
      const age = daysSince(quote.follow_up_date, today);
      return [{
        type: "quote",
        id: quote.id,
        clientName: client.name,
        clientEmail: client.email,
        reference: quote.quote_number,
        amountCents: quote.total_amount_cents,
        followUpDate: quote.follow_up_date,
        daysOverdue: age,
        reason: `Relance prévue le ${formatDate(quote.follow_up_date)}, dépassée depuis ${age} ${age === 1 ? "jour" : "jours"} · après les factures en retard.`,
      }];
    }),
    ...appointmentResult.data.flatMap((appointment): DailyAction[] => {
      const time = appointment.appointment_time.slice(0, 5);
      if (appointment.appointment_date === today && time < parisTime) return [];
      const client = clientFor(appointment.client_id);
      const isToday = appointment.appointment_date === today;
      return [{
        type: "appointment",
        id: appointment.id,
        clientName: client.name,
        clientEmail: client.email,
        appointmentDate: appointment.appointment_date,
        appointmentTime: appointment.appointment_time,
        address: appointment.address,
        notes: appointment.notes,
        reason: isToday
          ? "Prévu aujourd’hui · après les relances urgentes."
          : "Prochain rendez-vous planifié · après les relances urgentes.",
      }];
    }),
  ];
  const topActions = selectTopDailyActions(actions);
  const overdueTotal = actions
    .filter((action) => action.type === "invoice")
    .reduce((sum, action) => sum + action.amountCents, 0);
  const quoteTotal = actions
    .filter((action) => action.type === "quote")
    .reduce((sum, action) => sum + action.amountCents, 0);

  return (
    <div>
      <PageHeader
        eyebrow={formatDate(today)}
        title="Flash Pilote"
        description="Vos trois priorités du jour, calculées à partir de vos données."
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
          tone={quoteTotal > 0 ? "orange" : "blue"}
          href="/devis?statut=relance"
        />
        <MetricCard
          label="Actions prioritaires"
          value={String(topActions.length)}
          tone={topActions.length > 0 ? "orange" : "green"}
          href="#actions"
        />
      </div>

      <section id="actions" className="mt-8">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-950">Les 3 actions prioritaires</h2>
            <p className="text-sm text-slate-600">
              Factures en retard, devis à relancer, puis rendez-vous à venir.
            </p>
          </div>
          <span className="rounded-full bg-slate-200 px-3 py-1 text-sm font-bold text-slate-700">
            {topActions.length}
          </span>
        </div>
        <DailyActions actions={topActions} />
        <div className="mt-4 flex flex-wrap gap-3 text-sm">
          <Link href="/agenda" className="font-semibold text-blue-800 hover:underline">
            Voir l’agenda
          </Link>
          <Link href="/devis" className="font-semibold text-blue-800 hover:underline">
            Voir les devis
          </Link>
          <Link href="/argent" className="font-semibold text-blue-800 hover:underline">
            Voir les factures
          </Link>
        </div>
      </section>
    </div>
  );
}
