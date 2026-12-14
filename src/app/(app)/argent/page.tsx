import Link from "next/link";
import { EmptyState, PageHeader, StatusBadge, Surface } from "@/components/ui";
import { formatDate, formatMoney, todayInParis } from "@/lib/format";
import {
  getClientNames,
  getPaymentsByInvoice,
  invoiceCategory,
} from "@/lib/queries";
import { getWorkspace } from "@/lib/supabase/workspace";

const filters = [
  ["todo", "À encaisser"],
  ["retard", "En retard"],
  ["paid", "Payées"],
  ["toutes", "Toutes"],
] as const;

const statusNames = {
  draft: "Brouillon",
  issued: "Émise",
  cancelled: "Annulée",
  paid: "Payée",
  overdue: "En retard",
  due: "À encaisser",
} as const;

type InvoicesPageProps = { searchParams: Promise<{ vue?: string }> };

export default async function InvoicesPage({ searchParams }: InvoicesPageProps) {
  const [params, workspace] = await Promise.all([searchParams, getWorkspace()]);
  if (workspace.status !== "ready") return null;

  const { data: invoices, error } = await workspace.supabase
    .from("invoices")
    .select(
      "id, invoice_number, client_id, amount_ht_cents, vat_amount_cents, total_amount_cents, invoice_date, due_date, status, notes, created_at",
    )
    .eq("company_id", workspace.companyId)
    .order("due_date", { ascending: true });
  if (error) throw new Error("Impossible de charger les factures.");

  const selectedFilter = filters.some(([value]) => value === params.vue)
    ? params.vue ?? "todo"
    : "todo";
  const today = todayInParis();
  const paymentsByInvoice = await getPaymentsByInvoice(
    workspace.supabase,
    invoices.map((invoice) => invoice.id),
  );
  const clientNames = await getClientNames(
    workspace.supabase,
    invoices.map((invoice) => invoice.client_id),
  );
  const rows = invoices.map((invoice) => ({
    invoice,
    balance: invoice.total_amount_cents - (paymentsByInvoice.get(invoice.id) ?? 0),
    category: invoiceCategory(
      invoice,
      paymentsByInvoice.get(invoice.id) ?? 0,
      today,
    ),
  }));
  const visibleRows = rows.filter(({ category }) => {
    if (selectedFilter === "toutes") return true;
    if (selectedFilter === "paid") return category === "paid";
    if (selectedFilter === "retard") return category === "overdue";
    return category === "due";
  });

  return (
    <div>
      <PageHeader
        eyebrow="Radar"
        title="Radar Argent"
        description="Suivez les échéances, règlements et restants dus."
        action={{ href: "/argent/nouveau", label: "Nouvelle facture" }}
      />
      <div className="mb-5 flex gap-2 overflow-x-auto pb-1" aria-label="Filtrer les factures">
        {filters.map(([value, label]) => (
          <Link
            key={value}
            href={value === "todo" ? "/argent" : `/argent?vue=${value}`}
            aria-current={selectedFilter === value ? "page" : undefined}
            className={`min-h-10 shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${
              selectedFilter === value ? "bg-blue-800 text-white" : "bg-white text-slate-700"
            }`}
          >
            {label}
          </Link>
        ))}
      </div>
      {visibleRows.length === 0 ? (
        <EmptyState
          title={invoices.length ? "Aucune facture dans ce filtre" : "Aucune facture pour le moment"}
          description="Les échéances et règlements saisis ici alimentent le Flash du jour."
          action={{ href: "/argent/nouveau", label: "Créer une facture" }}
        />
      ) : (
        <div className="space-y-3">
          {visibleRows.map(({ invoice, balance, category }) => {
            const tone =
              category === "overdue" ? "red" : category === "due" ? "orange" : category === "paid" ? "green" : "neutral";
            return (
              <Link key={invoice.id} href={`/argent/${invoice.id}`} className="block">
                <Surface className="transition hover:border-blue-300 hover:shadow-md">
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-semibold text-slate-950">{invoice.invoice_number}</h2>
                        <StatusBadge tone={tone}>{statusNames[category]}</StatusBadge>
                      </div>
                      <p className="mt-1 truncate text-sm text-slate-600">
                        {clientNames.get(invoice.client_id) ?? "Client"}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Échéance · {formatDate(invoice.due_date)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-lg font-bold tabular-nums text-slate-950">
                        {formatMoney(invoice.total_amount_cents)}
                      </p>
                      {category === "due" || category === "overdue" ? (
                        <p className="text-xs text-slate-600">
                          Reste {formatMoney(balance)}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </Surface>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
