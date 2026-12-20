import { notFound } from "next/navigation";
import { connection } from "next/server";
import { readIssuance } from "@/lib/document-issuance";
import { PdfDocument } from "@/components/pdf-document";
import { getMissingCompanyDetails } from "@/lib/company-details";
import { getWorkspace } from "@/lib/supabase/workspace";

export const instant = false;

const statusNames = {
  draft: "Brouillon",
  issued: "Émise",
  cancelled: "Annulée",
} as const;

export default async function InvoicePdfPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const [{ id }, workspace] = await Promise.all([params, getWorkspace()]);
  if (workspace.status !== "ready") return null;
  const { data: finalDocument, error: finalError } = await workspace.supabase.from("document_issuances")
    .select("snapshot,issued_at").eq("company_id",workspace.companyId).eq("invoice_id",id).maybeSingle();
  if (finalError) throw new Error("Impossible de vérifier l’émission du document.");
  if (finalDocument) {
    const issued = readIssuance(finalDocument.snapshot,"invoice");
    return <PdfDocument kind="Facture" number={issued.number} status="Définitif"
      company={issued.company} client={issued.client} issuance={issued.details} lines={issued.lines}
      dates={[{label:"Émise le",value:finalDocument.issued_at,withTime:true},{label:"Date de livraison / prestation",value:issued.details.performance_date},{label:"Échéance",value:issued.due_date}]}
      amountHtCents={issued.amount_ht_cents} vatAmountCents={issued.vat_amount_cents} totalAmountCents={issued.total_amount_cents}
      notes={issued.notes} warnings={[]} backHref={`/argent/${id}`}/>;
  }


  const [
    { data: invoice, error },
    { data: company, error: companyError },
    { data: lines, error: linesError },
  ] =
    await Promise.all([
      workspace.supabase
        .from("invoices")
        .select(
          "id, invoice_number, client_id, amount_ht_cents, vat_amount_cents, total_amount_cents, invoice_date, due_date, status, notes, created_at",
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
        .eq("invoice_id", id)
        .order("position"),
    ]);
  if (error || companyError || linesError) throw new Error("Impossible de préparer cette facture.");
  if (!invoice || !company) notFound();

  const [
    { data: client, error: clientError },
    { data: payments, error: paymentError },
  ] = await Promise.all([
    workspace.supabase
      .from("clients")
      .select("name, email, phone, address")
      .eq("company_id", workspace.companyId)
      .eq("id", invoice.client_id)
      .maybeSingle(),
    workspace.supabase
      .from("payments")
      .select("amount_cents, paid_at")
      .eq("company_id", workspace.companyId)
      .eq("invoice_id", invoice.id)
      .order("paid_at", { ascending: true }),
  ]);
  if (clientError || paymentError) {
    throw new Error("Impossible de charger les données de la facture.");
  }
  if (!client) notFound();

  const paidCents = payments.reduce((sum, payment) => sum + payment.amount_cents, 0);
  const warnings = [
    ...getMissingCompanyDetails(company),
    ...(lines.length ? [] : ["Aucune ligne détaillée n’est enregistrée pour cette facture."]),
    "Moyen et coordonnées de paiement non enregistrés.",
    "Mentions et conditions de paiement applicables, dont les pénalités de retard le cas échéant, à vérifier.",
    "Les mentions obligatoires propres à votre activité restent à vérifier.",
    ...(client.address ? [] : ["Adresse du client non renseignée."]),
  ];

  return (
    <PdfDocument
      kind="Facture"
      number={invoice.invoice_number}
      status={statusNames[invoice.status]}
      company={company}
      client={client}
      dates={[
        { label: "Créée le", value: invoice.created_at, withTime: true },
        { label: invoice.status === "draft" ? "Date prévue" : "Date de facture", value: invoice.invoice_date },
        { label: "Échéance", value: invoice.due_date },
      ]}
      amountHtCents={invoice.amount_ht_cents}
      vatAmountCents={invoice.vat_amount_cents}
      totalAmountCents={invoice.total_amount_cents}
      lines={lines}
      notes={invoice.notes}
      warnings={warnings}
      backHref={`/argent/${invoice.id}`}
      payments={{
        paidCents,
        balanceCents: invoice.total_amount_cents - paidCents,
        entries: payments.map((payment) => ({
          paidAt: payment.paid_at,
          amountCents: payment.amount_cents,
        })),
      }}
    />
  );
}
