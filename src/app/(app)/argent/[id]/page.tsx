import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteInvoiceAction } from "@/app/actions/invoices";
import { DeleteButton } from "@/components/delete-button";
import { InvoiceForm } from "@/components/invoice-form";
import { PaymentForm } from "@/components/payment-form";
import { PageHeader, StatusBadge, Surface } from "@/components/ui";
import { formatDate, formatMoney, todayInParis } from "@/lib/format";
import { getClientNames, invoiceCategory } from "@/lib/queries";
import { getWorkspace } from "@/lib/supabase/workspace";

const statusNames = {
  draft: "Brouillon",
  issued: "Émise",
  cancelled: "Annulée",
  paid: "Payée",
  overdue: "En retard",
  due: "À encaisser",
} as const;

export default async function InvoiceDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ erreur?: string }>;
}) {
  const [[{ id }, query], workspace] = await Promise.all([
    Promise.all([params, searchParams]),
    getWorkspace(),
  ]);
  if (workspace.status !== "ready") return null;
  const [
    { data: invoice, error },
    { data: initialLines, error: linesError },
  ] = await Promise.all([
    workspace.supabase
      .from("invoices")
      .select(
        "id, invoice_number, client_id, amount_ht_cents, vat_amount_cents, total_amount_cents, invoice_date, due_date, status, notes, created_at",
      )
      .eq("company_id", workspace.companyId)
      .eq("id", id)
      .maybeSingle(),
    workspace.supabase
      .from("document_lines")
      .select("id, position, description, quantity, unit_price_ht_cents, vat_rate_basis_points")
      .eq("company_id", workspace.companyId)
      .eq("invoice_id", id)
      .order("position"),
  ]);
  if (error || linesError) throw new Error("Impossible de charger cette facture.");
  if (!invoice) notFound();

  const [{ data: payments, error: paymentError }, clientNames] = await Promise.all([
    workspace.supabase
      .from("payments")
      .select("id, amount_cents, paid_at, notes")
      .eq("company_id", workspace.companyId)
      .eq("invoice_id", id)
      .order("paid_at", { ascending: false }),
    getClientNames(workspace.supabase, [invoice.client_id]),
  ]);
  if (paymentError) throw new Error("Impossible de charger les règlements.");

  const paid = payments.reduce((sum, payment) => sum + payment.amount_cents, 0);
  const balance = invoice.total_amount_cents - paid;
  const category = invoiceCategory(invoice, paid, todayInParis());
  const tone =
    category === "overdue" ? "red" : category === "due" ? "orange" : category === "paid" ? "green" : "neutral";
  const clients = [{ id: invoice.client_id, name: clientNames.get(invoice.client_id) ?? "Client" }];

  return (
    <div>
      <Link href="/argent" className="mb-4 inline-flex min-h-10 items-center text-sm font-semibold text-blue-800">
        ← Retour au Radar Argent
      </Link>
      <PageHeader
        eyebrow={invoice.invoice_number}
        title="Détail de la facture"
        description={`Client · ${clientNames.get(invoice.client_id) ?? "Client"}`}
      />
      {query.erreur ? (
        <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">
          {query.erreur === "reglements"
            ? "Cette facture ne peut pas être supprimée car elle possède des règlements."
            : "Impossible de supprimer cette facture. Réessayez."}
        </p>
      ) : null}
      <div className="mb-5 flex justify-end">
        <div className="flex flex-wrap justify-end gap-2">
          <Link
            href={`/pdf/factures/${invoice.id}`}
            className="inline-flex min-h-11 items-center rounded-xl bg-blue-800 px-4 text-sm font-semibold text-white hover:bg-blue-900"
          >
            Télécharger PDF
          </Link>
          <DeleteButton
            action={deleteInvoiceAction}
            id={invoice.id}
            confirmation="Supprimer définitivement cette facture ? Une facture ayant des règlements ne peut pas être supprimée."
          />
        </div>
      </div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <StatusBadge tone={tone}>{statusNames[category]}</StatusBadge>
        <div className="text-right">
          <p className="text-2xl font-bold tabular-nums">{formatMoney(invoice.total_amount_cents)}</p>
          <p className="text-sm text-slate-600">Restant dû · {formatMoney(balance)}</p>
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.4fr_0.8fr]">
        <Surface>
          <h2 className="mb-5 font-bold text-slate-950">Modifier la facture</h2>
          <InvoiceForm
            clients={clients}
            invoice={invoice}
            initialLines={initialLines}
            today={todayInParis()}
          />
        </Surface>
        <div className="space-y-4">
          <Surface>
            <h2 className="font-bold text-slate-950">Règlements</h2>
            <p className="mt-1 text-sm text-slate-600">
              Encaissé · {formatMoney(paid)}
            </p>
            {payments.length === 0 ? (
              <p className="mt-4 text-sm text-slate-600">Aucun règlement enregistré.</p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {payments.map((payment) => (
                  <li key={payment.id} className="py-3">
                    <p className="font-semibold">{formatMoney(payment.amount_cents)}</p>
                    <p className="text-xs text-slate-500">{formatDate(payment.paid_at)}</p>
                    {payment.notes ? <p className="mt-1 text-sm text-slate-600">{payment.notes}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </Surface>
          {invoice.status === "issued" && balance > 0 ? (
            <Surface>
              <h2 className="mb-4 font-bold text-slate-950">Enregistrer un règlement</h2>
              <PaymentForm invoiceId={invoice.id} balanceCents={balance} today={todayInParis()} />
            </Surface>
          ) : null}
          <Surface>
            <h2 className="font-bold text-slate-950">Échéance</h2>
            <p className="mt-2 text-sm text-slate-600">
              Émise le {formatDate(invoice.invoice_date)} · À régler le {formatDate(invoice.due_date)}
            </p>
          </Surface>
        </div>
      </div>
    </div>
  );
}
