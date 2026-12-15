import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteClientAction } from "@/app/actions/clients";
import { DeleteButton } from "@/components/delete-button";
import { EmptyState, MetricCard, PageHeader, StatusBadge, Surface } from "@/components/ui";
import { formatDate, formatMoney, todayInParis } from "@/lib/format";
import { getPaymentsByInvoice } from "@/lib/queries";
import { getWorkspace } from "@/lib/supabase/workspace";

type ClientDetailProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ erreur?: string }>;
};

const quoteStatusNames = {
  draft: "Brouillon",
  sent: "Envoyé",
  accepted: "Accepté",
  rejected: "Refusé",
} as const;

export default async function ClientDetailPage({ params, searchParams }: ClientDetailProps) {
  const [[{ id }, query], workspace] = await Promise.all([
    Promise.all([params, searchParams]),
    getWorkspace(),
  ]);
  if (workspace.status !== "ready") return null;

  const { data: client, error: clientError } = await workspace.supabase
    .from("clients")
    .select("*")
    .eq("company_id", workspace.companyId)
    .eq("id", id)
    .maybeSingle();
  if (clientError) throw new Error("Impossible de charger cette fiche client.");
  if (!client) notFound();

  const [quoteResult, invoiceResult] = await Promise.all([
    workspace.supabase
      .from("quotes")
      .select("id, quote_number, total_amount_cents, status, follow_up_date, created_at")
      .eq("company_id", workspace.companyId)
      .eq("client_id", id)
      .order("created_at", { ascending: false }),
    workspace.supabase
      .from("invoices")
      .select("id, invoice_number, total_amount_cents, status, due_date, invoice_date")
      .eq("company_id", workspace.companyId)
      .eq("client_id", id)
      .order("invoice_date", { ascending: false }),
  ]);
  if (quoteResult.error || invoiceResult.error) {
    throw new Error("Impossible de charger l’historique du client.");
  }
  const issuedInvoices = invoiceResult.data.filter((invoice) => invoice.status === "issued");
  const paymentsByInvoice = await getPaymentsByInvoice(
    workspace.supabase,
    invoiceResult.data.map((invoice) => invoice.id),
  );
  const billed = issuedInvoices.reduce((sum, invoice) => sum + invoice.total_amount_cents, 0);
  const collected = [...paymentsByInvoice.values()].reduce((sum, amount) => sum + amount, 0);
  const outstanding = issuedInvoices.reduce(
    (sum, invoice) =>
      sum + Math.max(0, invoice.total_amount_cents - (paymentsByInvoice.get(invoice.id) ?? 0)),
    0,
  );
  const today = todayInParis();

  return (
    <div>
      <PageHeader
        eyebrow="Fiche client"
        title={client.name}
        action={{ href: `/clients/${id}/modifier`, label: "Modifier" }}
      />
      {query.erreur ? (
        <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">
          {query.erreur === "documents"
            ? "Ce client ne peut pas être supprimé car il possède des devis ou des factures."
            : "Impossible de supprimer ce client. Réessayez."}
        </p>
      ) : null}
      <div className="mb-5 flex justify-end">
        <DeleteButton
          action={deleteClientAction}
          id={client.id}
          confirmation="Supprimer définitivement ce client ? Cette action est impossible s’il possède des devis ou des factures."
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <MetricCard label="Total facturé" value={formatMoney(billed)} href="#factures" />
        <MetricCard label="Total encaissé" value={formatMoney(collected)} tone="green" href="#factures" />
        <MetricCard
          label="Restant dû"
          value={formatMoney(outstanding)}
          tone={outstanding > 0 ? "orange" : "blue"}
          href="#factures"
        />
      </div>
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <Surface>
          <h2 className="font-bold text-slate-950">Coordonnées</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div><dt className="text-slate-500">E-mail</dt><dd className="font-medium">{client.email || "Non renseigné"}</dd></div>
            <div><dt className="text-slate-500">Téléphone</dt><dd className="font-medium">{client.phone || "Non renseigné"}</dd></div>
            <div><dt className="text-slate-500">Adresse</dt><dd className="whitespace-pre-line font-medium">{client.address || "Non renseignée"}</dd></div>
            {client.notes ? <div><dt className="text-slate-500">Notes</dt><dd className="whitespace-pre-line font-medium">{client.notes}</dd></div> : null}
          </dl>
        </Surface>
        <Surface>
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-bold text-slate-950">Devis</h2>
            <Link href={`/devis/nouveau?client=${id}`} className="text-sm font-semibold text-blue-800">Créer un devis</Link>
          </div>
          {quoteResult.data.length === 0 ? (
            <p className="mt-4 text-sm text-slate-600">Aucun devis enregistré.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {quoteResult.data.map((quote) => (
                <li key={quote.id} className="py-3">
                  <Link href={`/devis/${quote.id}`} className="flex items-center justify-between gap-3">
                    <span>
                      <span className="block font-semibold text-slate-900">{quote.quote_number}</span>
                      <span className="text-xs text-slate-500">{formatDate(quote.created_at)}</span>
                    </span>
                    <span className="text-right">
                      <span className="block font-semibold">{formatMoney(quote.total_amount_cents)}</span>
                      <StatusBadge tone={quote.status === "accepted" ? "green" : quote.status === "rejected" ? "neutral" : "blue"}>
                        {quoteStatusNames[quote.status]}
                      </StatusBadge>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Surface>
      </div>
      <section id="factures" className="mt-5">
        <Surface>
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-bold text-slate-950">Factures</h2>
            <Link href={`/argent/nouveau?client=${id}`} className="text-sm font-semibold text-blue-800">Créer une facture</Link>
          </div>
          {invoiceResult.data.length === 0 ? (
            <div className="mt-4"><EmptyState title="Aucune facture" description="Les factures du client apparaîtront ici." /></div>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {invoiceResult.data.map((invoice) => {
                const paid = paymentsByInvoice.get(invoice.id) ?? 0;
                const balance = invoice.total_amount_cents - paid;
                const late = invoice.status === "issued" && invoice.due_date < today && balance > 0;
                return (
                  <li key={invoice.id} className="py-3">
                    <Link href={`/argent/${invoice.id}`} className="flex items-center justify-between gap-3">
                      <span>
                        <span className="block font-semibold text-slate-900">{invoice.invoice_number}</span>
                        <span className="text-xs text-slate-500">Échéance · {formatDate(invoice.due_date)}</span>
                      </span>
                      <span className="text-right">
                        <span className="block font-semibold">{formatMoney(invoice.total_amount_cents)}</span>
                        <StatusBadge tone={invoice.status === "cancelled" ? "neutral" : late ? "red" : balance <= 0 ? "green" : "orange"}>
                          {invoice.status === "cancelled" ? "Annulée" : invoice.status === "draft" ? "Brouillon" : balance <= 0 ? "Payée" : late ? "En retard" : "À encaisser"}
                        </StatusBadge>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Surface>
      </section>
    </div>
  );
}
