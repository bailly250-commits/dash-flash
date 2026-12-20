import { notFound } from "next/navigation";
import { connection } from "next/server";
import { readIssuance } from "@/lib/document-issuance";
import { PdfDocument } from "@/components/pdf-document";
import { getMissingCompanyDetails } from "@/lib/company-details";
import { getWorkspace } from "@/lib/supabase/workspace";

export const instant = false;

const statusNames = {
  draft: "Brouillon",
  sent: "Envoyé",
  accepted: "Accepté",
  rejected: "Refusé",
} as const;

export default async function QuotePdfPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const [{ id }, workspace] = await Promise.all([params, getWorkspace()]);
  if (workspace.status !== "ready") return null;
  const { data: finalDocument, error: finalError } = await workspace.supabase.from("document_issuances")
    .select("snapshot,issued_at").eq("company_id",workspace.companyId).eq("quote_id",id).maybeSingle();
  if (finalError) throw new Error("Impossible de vérifier l’émission du document.");
  if (finalDocument) {
    const issued = readIssuance(finalDocument.snapshot,"quote");
    return <PdfDocument kind="Devis" number={issued.number} status="Définitif"
      company={issued.company} client={issued.client} issuance={issued.details} lines={issued.lines}
      dates={[{label:"Établi le",value:finalDocument.issued_at,withTime:true},{label:"Valable jusqu’au",value:issued.details.valid_until}]}
      amountHtCents={issued.amount_ht_cents} vatAmountCents={issued.vat_amount_cents} totalAmountCents={issued.total_amount_cents}
      notes={issued.notes} warnings={[]} backHref={`/devis/${id}`}/>;
  }


  const [
    { data: quote, error },
    { data: company, error: companyError },
    { data: lines, error: linesError },
  ] =
    await Promise.all([
      workspace.supabase
        .from("quotes")
        .select(
          "id, quote_number, client_id, amount_ht_cents, vat_amount_cents, total_amount_cents, created_at, sent_at, status, notes",
        )
        .eq("company_id", workspace.companyId)
        .eq("id", id)
        .maybeSingle(),
      workspace.supabase
        .from("companies")
        .select(
          "name, address, postal_code, city, phone, email, siret, vat_number, legal_information, logo_data_url",
        )
        .eq("id", workspace.companyId)
        .maybeSingle(),
      workspace.supabase
        .from("document_lines")
        .select("id, position, description, quantity, unit_price_ht_cents, vat_rate_basis_points")
        .eq("company_id", workspace.companyId)
        .eq("quote_id", id)
        .order("position"),
    ]);
  if (error || companyError || linesError) throw new Error("Impossible de préparer ce devis.");
  if (!quote || !company) notFound();

  const { data: client, error: clientError } = await workspace.supabase
    .from("clients")
    .select("name, email, phone, address")
    .eq("company_id", workspace.companyId)
    .eq("id", quote.client_id)
    .maybeSingle();
  if (clientError) throw new Error("Impossible de charger le client du devis.");
  if (!client) notFound();

  const warnings = [
    ...getMissingCompanyDetails(company),
    ...(lines.length ? [] : ["Aucune ligne détaillée n’est enregistrée pour ce devis."]),
    "Durée de validité et conditions du devis non enregistrées.",
    "Les mentions obligatoires propres à votre activité restent à vérifier.",
    ...(client.address ? [] : ["Adresse du client non renseignée."]),
  ];

  return (
    <PdfDocument
      kind="Devis"
      number={quote.quote_number}
      status={statusNames[quote.status]}
      company={company}
      client={client}
      dates={[
        { label: "Créé le", value: quote.created_at, withTime: true },
        { label: "Envoyé le", value: quote.sent_at },
      ]}
      amountHtCents={quote.amount_ht_cents}
      vatAmountCents={quote.vat_amount_cents}
      totalAmountCents={quote.total_amount_cents}
      lines={lines}
      notes={quote.notes}
      warnings={warnings}
      backHref={`/devis/${quote.id}`}
    />
  );
}
