import Link from "next/link";
import { notFound } from "next/navigation";
import { changeQuoteStatusAction, deleteQuoteAction } from "@/app/actions/quotes";
import { DocumentIssuanceSection } from "@/components/document-issuance-section";
import { DeleteButton } from "@/components/delete-button";
import { QuoteForm } from "@/components/quote-form";
import { PageHeader, StatusBadge, Surface } from "@/components/ui";
import { formatDate, formatDocumentDateTime, formatMoney, todayInParis } from "@/lib/format";
import { getWorkspace } from "@/lib/supabase/workspace";

const statusNames = {
  draft: "Brouillon",
  sent: "Envoyé",
  accepted: "Accepté",
  rejected: "Refusé",
} as const;

export default async function QuoteDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ erreur?: string; enregistre?: string }>;
}) {
  const [[{ id }, query], workspace] = await Promise.all([
    Promise.all([params, searchParams]),
    getWorkspace(),
  ]);
  if (workspace.status !== "ready") return null;
  const {data:issuance,error:issuanceError} = await workspace.supabase.from("document_issuances")
    .select("id,issued_at").eq("company_id",workspace.companyId).eq("quote_id",id).maybeSingle();
  if (issuanceError) throw new Error("Impossible de vérifier l’émission du document.");

  const [
    { data: quote, error },
    { data: clients, error: clientsError },
    { data: initialLines, error: linesError },
  ] =
    await Promise.all([
      workspace.supabase
        .from("quotes")
        .select(
          "id, quote_number, client_id, amount_ht_cents, vat_amount_cents, total_amount_cents, created_at, sent_at, follow_up_date, status, notes",
        )
        .eq("company_id", workspace.companyId)
        .eq("id", id)
        .maybeSingle(),
      workspace.supabase
        .from("clients")
        .select("id, name")
        .eq("company_id", workspace.companyId)
        .order("name"),
      workspace.supabase
        .from("document_lines")
        .select("id, position, description, quantity, unit_price_ht_cents, vat_rate_basis_points")
        .eq("company_id", workspace.companyId)
        .eq("quote_id", id)
        .order("position"),
    ]);
  if (error || clientsError || linesError) throw new Error("Impossible de charger ce devis.");
  if (!quote || !clients.length) notFound();

  const statusTone =
    quote.status === "accepted" ? "green" : quote.status === "rejected" ? "neutral" : quote.status === "sent" ? "blue" : "neutral";
  return (
    <div>
      <Link href="/devis" className="mb-4 inline-flex min-h-10 items-center text-sm font-semibold text-blue-800">
        ← Retour au Radar Devis
      </Link>
      <PageHeader
        eyebrow={quote.quote_number}
        title="Détail du devis"
        description={issuance ? `Établi le ${formatDocumentDateTime(issuance.issued_at)}` : `Créé le ${formatDocumentDateTime(quote.created_at)}`}
      />
      {query.enregistre === "1" && <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">Dernier enregistrement réussi. Vous pouvez vérifier les taux enregistrés avant de finaliser.</p>}
      {query.erreur ? (
        <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">
          Impossible de supprimer ce devis. Réessayez.
        </p>
      ) : null}
      <div className="mb-5 flex justify-end">
        <div className="flex flex-wrap justify-end gap-2">
          <Link
            href={`/pdf/devis/${quote.id}`}
            className="inline-flex min-h-11 items-center rounded-xl bg-blue-800 px-4 text-sm font-semibold text-white hover:bg-blue-900"
          >
            {issuance ? "Télécharger PDF définitif" : "Aperçu PDF"}
          </Link>
          {!issuance && (
          <DeleteButton
            action={deleteQuoteAction}
            id={quote.id}
            confirmation="Supprimer définitivement ce devis ? Cette action est irréversible."
          />
          )}
        </div>
      </div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <StatusBadge tone={statusTone}>{statusNames[quote.status]}</StatusBadge>
        <p className="text-2xl font-bold tabular-nums">{formatMoney(quote.total_amount_cents)}</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.4fr_0.8fr]">
        <Surface>
          {issuance ? <><h2 className="font-bold text-slate-950">Devis définitif — verrouillé</h2><p className="mt-3 text-sm text-slate-600">Les coordonnées, tarifs et mentions sont figés. Vous pouvez encore mettre à jour le suivi. Créez un nouveau devis si nécessaire.</p></> : <>
            <h2 id="brouillon" className="scroll-mt-24 mb-5 font-bold text-slate-950">Modifier le devis</h2>
            <QuoteForm clients={clients} quote={quote} initialLines={initialLines} />
            {quote.status === "draft" ? <div className="mt-6 border-t pt-5"><h2 className="mb-3 font-bold">Établir le devis définitif</h2><p className="mb-3 text-sm text-slate-600">Enregistrez le brouillon avant de le finaliser.</p><DocumentIssuanceSection supabase={workspace.supabase} companyId={workspace.companyId} clientId={quote.client_id} kind="quote" id={quote.id} lines={initialLines} today={todayInParis()}/></div> : <p className="mt-4 text-sm text-slate-600">Ce devis est suivi comme document historique ou non finalisé. L’émission définitive est réservée aux brouillons.</p>}
          </>}
        </Surface>
        <div className="space-y-4">
          <Surface>
            <h2 className="font-bold text-slate-950">Mettre à jour le statut</h2>
            <p className="mt-1 text-sm text-slate-600">
              Accepté ou refusé, le devis disparaît des relances.
            </p>
            {query.erreur ? (
              <p role="alert" className="mt-3 text-sm text-red-700">
                La mise à jour a échoué. Vérifiez la date et réessayez.
              </p>
            ) : null}
            <form action={changeQuoteStatusAction} className="mt-4 space-y-3">
              <input type="hidden" name="id" value={quote.id} />
              <label className="block text-sm font-medium text-slate-700">
                Date de relance si envoyé
                <input
                  type="date"
                  name="follow_up_date"
                  defaultValue={quote.follow_up_date ?? ""}
                  className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 px-3 text-base"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  name="status"
                  value="sent"
                  className="min-h-11 rounded-xl bg-blue-800 px-3 text-sm font-semibold text-white"
                >
                  Marquer envoyé
                </button>
                <button
                  name="status"
                  value="accepted"
                  className="min-h-11 rounded-xl bg-emerald-700 px-3 text-sm font-semibold text-white"
                >
                  Accepter
                </button>
              </div>
              <button
                name="status"
                value="rejected"
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-700"
              >
                Refuser
              </button>
            </form>
          </Surface>
          <Surface>
            <h2 className="font-bold text-slate-950">Dates</h2>
            <p className="mt-3 text-sm text-slate-600">Envoi · {formatDate(quote.sent_at)}</p>
            <p className="mt-1 text-sm text-slate-600">Relance · {formatDate(quote.follow_up_date)}</p>
          </Surface>
        </div>
      </div>
    </div>
  );
}
