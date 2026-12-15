import { notFound } from "next/navigation";
import { connection } from "next/server";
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

  const [{ data: invoice, error }, { data: company, error: companyError }] =
    await Promise.all([
      workspace.supabase
        .from("invoices")
        .select(
          "id, invoice_number, client_id, amount_ht_cents, vat_amount_cents, total_amount_cents, invoice_date, due_date, status, notes",
        )
        .eq("company_id", workspace.companyId)
        .eq("id", id)
        .maybeSingle(),
      workspace.supabase
        .from("companies")
        .select(
          "name, address, postal_code, city, phone, email, siret, vat_number, legal_information",
        )
        .eq("id", workspace.companyId)
        .maybeSingle(),
    ]);
  if (error || companyError) throw new Error("Impossible de préparer cette facture.");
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
    "Description détaillée des prestations, quantités, prix unitaires et taux de TVA non enregistrés.",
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
        { label: "Émise le", value: invoice.invoice_date },
        { label: "Échéance", value: invoice.due_date },
      ]}
      amountHtCents={invoice.amount_ht_cents}
      vatAmountCents={invoice.vat_amount_cents}
      totalAmountCents={invoice.total_amount_cents}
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
