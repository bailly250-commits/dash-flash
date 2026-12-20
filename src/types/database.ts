export type QuoteStatus = "draft" | "sent" | "accepted" | "rejected";
export type InvoiceStatus = "draft" | "issued" | "cancelled";
export type AppointmentStatus = "scheduled" | "cancelled";
export type AlertKind = "quote_follow_up" | "invoice_overdue";

type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type Table<Row, Insert, Update = Partial<Insert>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      document_issuances: Table<
        { id: string; company_id: string; quote_id: string | null; invoice_id: string | null; number: string; invoice_sequence: number | null; issued_at: string; snapshot: Json },
        { id?: string; company_id: string; quote_id?: string | null; invoice_id?: string | null; number: string; invoice_sequence?: number | null; issued_at: string; snapshot: Json }
      >;
      companies: Table<
        {
          id: string;
          name: string;
          address: string | null;
          postal_code: string | null;
          city: string | null;
          phone: string | null;
          email: string | null;
          siret: string | null;
          siret_verified_at: string | null;
          siret_legal_name: string | null;
          vat_number: string | null;
          legal_information: string | null;
          logo_data_url: string | null;
          signature_data_url: string | null;
          created_at: string;
        },
        {
          id?: string;
          name: string;
          address?: string | null;
          postal_code?: string | null;
          city?: string | null;
          phone?: string | null;
          email?: string | null;
          siret?: string | null;
          siret_verified_at?: string | null;
          siret_legal_name?: string | null;
          vat_number?: string | null;
          legal_information?: string | null;
          logo_data_url?: string | null;
          signature_data_url?: string | null;
          created_at?: string;
        }
      >;
      profiles: Table<
        {
          id: string;
          company_id: string;
          full_name: string | null;
          created_at: string;
        },
        {
          id: string;
          company_id: string;
          full_name?: string | null;
          created_at?: string;
        }
      >;
      clients: Table<
        {
          id: string;
          company_id: string;
          name: string;
          email: string | null;
          phone: string | null;
          address: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          company_id: string;
          name: string;
          email?: string | null;
          phone?: string | null;
          address?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        }
      >;
      quotes: Table<
        {
          id: string;
          company_id: string;
          client_id: string;
          quote_number: string;
          amount_ht_cents: number;
          vat_amount_cents: number;
          total_amount_cents: number;
          created_at: string;
          sent_at: string | null;
          follow_up_date: string | null;
          status: QuoteStatus;
          notes: string | null;
        },
        {
          id?: string;
          company_id: string;
          client_id: string;
          quote_number: string;
          amount_ht_cents: number;
          vat_amount_cents: number;
          total_amount_cents: number;
          created_at?: string;
          sent_at?: string | null;
          follow_up_date?: string | null;
          status?: QuoteStatus;
          notes?: string | null;
        }
      >;
      invoices: Table<
        {
          id: string;
          company_id: string;
          client_id: string;
          invoice_number: string;
          amount_ht_cents: number;
          vat_amount_cents: number;
          total_amount_cents: number;
          invoice_date: string;
          due_date: string;
          status: InvoiceStatus;
          notes: string | null;
          created_at: string;
        },
        {
          id?: string;
          company_id: string;
          client_id: string;
          invoice_number: string;
          amount_ht_cents: number;
          vat_amount_cents: number;
          total_amount_cents: number;
          invoice_date: string;
          due_date: string;
          status?: InvoiceStatus;
          notes?: string | null;
          created_at?: string;
        }
      >;
      payments: Table<
        {
          id: string;
          company_id: string;
          invoice_id: string;
          amount_cents: number;
          paid_at: string;
          notes: string | null;
          created_at: string;
        },
        {
          id?: string;
          company_id: string;
          invoice_id: string;
          amount_cents: number;
          paid_at?: string;
          notes?: string | null;
          created_at?: string;
        }
      >;
      alerts: Table<
        {
          id: string;
          company_id: string;
          kind: AlertKind;
          quote_id: string | null;
          invoice_id: string | null;
          due_on: string;
          created_at: string;
        },
        {
          id?: string;
          company_id: string;
          kind: AlertKind;
          quote_id?: string | null;
          invoice_id?: string | null;
          due_on: string;
          created_at?: string;
        }
      >;
      appointments: Table<
        {
          id: string;
          company_id: string;
          client_id: string;
          appointment_date: string;
          appointment_time: string;
          address: string | null;
          notes: string | null;
          status: AppointmentStatus;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          company_id: string;
          client_id: string;
          appointment_date: string;
          appointment_time: string;
          address?: string | null;
          notes?: string | null;
          status?: AppointmentStatus;
          created_at?: string;
          updated_at?: string;
        }
      >;
      chantiers: Table<
        {
          id: string; company_id: string; client_id: string; name: string;
          description: string | null; address: string | null; start_date: string | null;
          end_date: string | null; status: "planned" | "in_progress" | "paused" | "completed" | "cancelled";
          progress: number; estimated_budget_cents: number | null; notes: string | null;
          created_at: string; updated_at: string;
        },
        {
          id?: string; company_id: string; client_id: string; name: string;
          description?: string | null; address?: string | null; start_date?: string | null;
          end_date?: string | null; status?: "planned" | "in_progress" | "paused" | "completed" | "cancelled";
          progress?: number; estimated_budget_cents?: number | null; notes?: string | null;
          created_at?: string; updated_at?: string;
        }
      >;
      chantier_tasks: Table<
        {
          id: string; company_id: string; chantier_id: string; title: string;
          description: string | null; planned_date: string | null;
          status: "todo" | "in_progress" | "completed" | "cancelled"; created_at: string;
        },
        {
          id?: string; company_id: string; chantier_id: string; title: string;
          description?: string | null; planned_date?: string | null;
          status?: "todo" | "in_progress" | "completed" | "cancelled"; created_at?: string;
        }
      >;
      billing_settings: Table<
        { singleton: boolean; trial_days: number; updated_at: string },
        { singleton?: boolean; trial_days?: number; updated_at?: string }
      >;
      billing_subscriptions: Table<
        {
          id: string; company_id: string; status: "trialing" | "active" | "past_due" | "canceled" | "incomplete" | "unpaid" | "paused";
          trial_started_at: string; trial_ends_at: string | null; stripe_customer_id: string | null;
          stripe_subscription_id: string | null; stripe_price_id: string | null;
          current_period_start: string | null; current_period_end: string | null;
          cancel_at_period_end: boolean; canceled_at: string | null; updated_at: string; created_at: string;
        },
        {
          id?: string; company_id: string; status?: "trialing" | "active" | "past_due" | "canceled" | "incomplete" | "unpaid" | "paused";
          trial_started_at?: string; trial_ends_at?: string | null; stripe_customer_id?: string | null;
          stripe_subscription_id?: string | null; stripe_price_id?: string | null;
          current_period_start?: string | null; current_period_end?: string | null;
          cancel_at_period_end?: boolean; canceled_at?: string | null; updated_at?: string; created_at?: string;
        }
      >;
      stripe_webhook_events: Table<
        {
          id: string;
          event_type: string;
          event_created_at: string | null;
          received_at: string;
          processed_at: string | null;
          last_error: string | null;
        },
        {
          id: string;
          event_type: string;
          event_created_at?: string | null;
          received_at?: string;
          processed_at?: string | null;
          last_error?: string | null;
        }
      >;
      document_lines: Table<
        {
          id: string;
          company_id: string;
          quote_id: string | null;
          invoice_id: string | null;
          position: number;
          description: string;
          quantity: number;
          unit_price_ht_cents: number;
          vat_rate_basis_points: number;
          created_at: string;
        },
        {
          id?: string;
          company_id: string;
          quote_id?: string | null;
          invoice_id?: string | null;
          position: number;
          description: string;
          quantity: number;
          unit_price_ht_cents: number;
          vat_rate_basis_points: number;
          created_at?: string;
        }
      >;
    };
    Views: Record<string, never>;
    Functions: {
      create_professional_signup_ticket: { Args: { p_email: string; p_siret: string; p_legal_name: string }; Returns: string };
      save_verified_company: { Args: { p_user: string; p_company: string; p_siret: string; p_legal_name: string; p_details: Json }; Returns: string };
      professional_signup_ready: { Args: Record<string, never>; Returns: boolean };
      issue_document: { Args: { p_kind: string; p_id: string; p_details: Json }; Returns: string };
      change_quote_tracking: { Args: { p_id: string; p_status: string; p_follow_up_date: string | null }; Returns: string };
      current_company_id: { Args: Record<string, never>; Returns: string | null };
      save_document_with_lines: {
        Args: {
          p_kind: string;
          p_document: Json;
          p_manage_lines: boolean;
          p_lines: Json;
        };
        Returns: string;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
