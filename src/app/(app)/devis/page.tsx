import Link from "next/link";
import { EmptyState, PageHeader, StatusBadge, Surface } from "@/components/ui";
import { formatDate, formatDocumentDateTime, formatMoney, todayInParis } from "@/lib/format";
import { getClientNames } from "@/lib/queries";
import { getWorkspace } from "@/lib/supabase/workspace";

const filters = [
  ["tous", "Tous"],
  ["draft", "Brouillon"],
  ["sent", "Envoyé"],
  ["relance", "À relancer"],
  ["accepted", "Accepté"],
  ["rejected", "Refusé"],
] as const;

type QuotesPageProps = { searchParams: Promise<{ statut?: string }> };

export default async function QuotesPage({ searchParams }: QuotesPageProps) {
  const [params, workspace] = await Promise.all([searchParams, getWorkspace()]);
  if (workspace.status !== "ready") return null;

  const today = todayInParis();
  const { data: quotes, error } = await workspace.supabase
    .from("quotes")
    .select(
      "id, quote_number, client_id, amount_ht_cents, vat_amount_cents, total_amount_cents, created_at, sent_at, follow_up_date, status, notes",
    )
    .eq("company_id", workspace.companyId)
    .order("created_at", { ascending: false });
  if (error) throw new Error("Impossible de charger les devis.");
  const clientNames = await getClientNames(
    workspace.supabase,
    quotes.map((quote) => quote.client_id),
  );
  const selectedFilter = filters.some(([value]) => value === params.statut)
    ? params.statut ?? "tous"
    : "tous";
  const visibleQuotes = quotes.filter((quote) => {
    if (selectedFilter === "tous") return true;
    if (selectedFilter === "relance") {
      return quote.status === "sent" && Boolean(quote.follow_up_date && quote.follow_up_date <= today);
    }
    return quote.status === selectedFilter;
  });

  return (
    <div>
      <PageHeader
        eyebrow="Radar"
        title="Radar Devis"
        description="Suivez les devis envoyés et les relances à faire."
        action={{ href: "/devis/nouveau", label: "Nouveau devis" }}
      />
      <div className="mb-5 flex gap-2 overflow-x-auto pb-1" aria-label="Filtrer les devis">
        {filters.map(([value, label]) => (
          <Link
            key={value}
            href={value === "tous" ? "/devis" : `/devis?statut=${value}`}
            aria-current={selectedFilter === value ? "page" : undefined}
            className={`min-h-10 shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${
              selectedFilter === value ? "bg-blue-800 text-white" : "bg-white text-slate-700"
            }`}
          >
            {label}
          </Link>
        ))}
      </div>
      {visibleQuotes.length === 0 ? (
        <EmptyState
          title={quotes.length ? "Aucun devis dans ce filtre" : "Aucun devis pour le moment"}
          description="Les devis apparaîtront ici dès leur création. Les données restent propres à votre entreprise."
          action={{ href: "/devis/nouveau", label: "Créer un devis" }}
        />
      ) : (
        <div className="space-y-3">
          {visibleQuotes.map((quote) => {
            const due = quote.status === "sent" && Boolean(quote.follow_up_date && quote.follow_up_date <= today);
            const statusLabel = due ? "À relancer" : {
              draft: "Brouillon",
              sent: "Envoyé",
              accepted: "Accepté",
              rejected: "Refusé",
            }[quote.status];
            const tone = due ? "orange" : quote.status === "accepted" ? "green" : quote.status === "rejected" ? "neutral" : "blue";
            return (
              <Link key={quote.id} href={`/devis/${quote.id}`} className="block">
                <Surface className="transition hover:border-blue-300 hover:shadow-md">
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-semibold text-slate-950">{quote.quote_number}</h2>
                        <StatusBadge tone={tone}>{statusLabel}</StatusBadge>
                      </div>
                      <p className="mt-1 truncate text-sm text-slate-600">
                        {clientNames.get(quote.client_id) ?? "Client"}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {due
                          ? `Relance depuis le ${formatDate(quote.follow_up_date)}`
                          : quote.sent_at
                            ? `Envoyé le ${formatDate(quote.sent_at)}`
                            : `Créé le ${formatDocumentDateTime(quote.created_at)}`}
                      </p>
                    </div>
                    <p className="shrink-0 text-lg font-bold tabular-nums text-slate-950">
                      {formatMoney(quote.total_amount_cents)}
                    </p>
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
