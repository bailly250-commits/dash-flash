import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, InvoiceStatus, QuoteStatus } from "@/types/database";

type AppSupabaseClient = SupabaseClient<Database>;

export type InvoiceRow = {
  id: string;
  invoice_number: string;
  client_id: string;
  amount_ht_cents: number;
  vat_amount_cents: number;
  total_amount_cents: number;
  invoice_date: string;
  due_date: string;
  status: InvoiceStatus;
  notes: string | null;
  created_at: string;
};

export type QuoteRow = {
  id: string;
  quote_number: string;
  client_id: string;
  amount_ht_cents: number;
  vat_amount_cents: number;
  total_amount_cents: number;
  created_at: string;
  sent_at: string | null;
  follow_up_date: string | null;
  status: QuoteStatus;
  notes: string | null;
};

export type DocumentLineRow = {
  id: string;
  position: number;
  description: string;
  quantity: number;
  unit_price_ht_cents: number;
  vat_rate_basis_points: number;
};

export type ClientDetails = {
  id: string;
  name: string;
  email: string | null;
};

export async function getClientDetails(
  supabase: AppSupabaseClient,
  clientIds: string[],
  companyId: string,
) {
  if (clientIds.length === 0) return new Map<string, ClientDetails>();
  const { data, error } = await supabase
    .from("clients")
    .select("id, name, email")
    .eq("company_id", companyId)
    .in("id", clientIds);
  if (error) throw new Error("Impossible de charger les clients.");
  return new Map(data.map((client) => [client.id, client]));
}

export async function getClientNames(
  supabase: AppSupabaseClient,
  clientIds: string[],
) {
  if (clientIds.length === 0) return new Map<string, string>();
  const { data, error } = await supabase
    .from("clients")
    .select("id, name")
    .in("id", clientIds);
  if (error) throw new Error("Impossible de charger les clients.");
  return new Map(data.map((client) => [client.id, client.name]));
}

export async function getPaymentsByInvoice(
  supabase: AppSupabaseClient,
  invoiceIds: string[],
) {
  if (invoiceIds.length === 0) return new Map<string, number>();
  const { data, error } = await supabase
    .from("payments")
    .select("invoice_id, amount_cents")
    .in("invoice_id", invoiceIds);
  if (error) throw new Error("Impossible de charger les paiements.");
  const totals = new Map<string, number>();
  for (const payment of data) {
    totals.set(
      payment.invoice_id,
      (totals.get(payment.invoice_id) ?? 0) + payment.amount_cents,
    );
  }
  return totals;
}

export function outstandingCents(invoice: InvoiceRow, paidCents: number) {
  return invoice.total_amount_cents - paidCents;
}

export function invoiceCategory(
  invoice: InvoiceRow,
  paidCents: number,
  today: string,
) {
  const outstanding = outstandingCents(invoice, paidCents);
  if (invoice.status === "cancelled") return "cancelled" as const;
  if (invoice.status === "draft") return "draft" as const;
  if (outstanding <= 0) return "paid" as const;
  if (invoice.due_date < today) return "overdue" as const;
  return "due" as const;
}
