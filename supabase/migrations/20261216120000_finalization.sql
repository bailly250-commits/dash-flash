-- DASH FLASH — migration groupée de finalisation
-- A exécuter une fois dans Supabase SQL Editor (transaction atomique).
-- Pré-requis vérifiés : companies, clients, current_company_id().
-- Aucune table/donnée existante n'est supprimée ou vidée.

BEGIN;

DO $$
BEGIN
  IF to_regclass('public.companies') IS NULL THEN
    RAISE EXCEPTION 'Pré-requis absent : public.companies';
  END IF;
  IF to_regclass('public.clients') IS NULL THEN
    RAISE EXCEPTION 'Pré-requis absent : public.clients';
  END IF;
  IF to_regprocedure('public.current_company_id()') IS NULL THEN
    RAISE EXCEPTION 'Pré-requis absent : public.current_company_id()';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c
    WHERE c.conrelid = 'public.clients'::regclass
      AND c.contype IN ('u','p')
      AND c.conkey = ARRAY[
        (SELECT attnum FROM pg_attribute WHERE attrelid='public.clients'::regclass AND attname='company_id' AND NOT attisdropped),
        (SELECT attnum FROM pg_attribute WHERE attrelid='public.clients'::regclass AND attname='id' AND NOT attisdropped)
      ]::smallint[]
  ) THEN
    RAISE EXCEPTION 'Pré-requis absent : contrainte UNIQUE(company_id,id) sur clients';
  END IF;
END $$;

-- 1. Chantiers
CREATE TABLE IF NOT EXISTS public.chantiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL DEFAULT public.current_company_id() REFERENCES public.companies(id),
  client_id uuid NOT NULL,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 180),
  description text,
  address text,
  start_date date,
  end_date date,
  status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','in_progress','paused','completed','cancelled')),
  progress integer NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  estimated_budget_cents bigint CHECK (estimated_budget_cents >= 0),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id,id),
  CONSTRAINT chantiers_company_client_fk FOREIGN KEY (company_id,client_id) REFERENCES public.clients(company_id,id),
  CONSTRAINT chantiers_dates_check CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);
CREATE INDEX IF NOT EXISTS chantiers_company_status_idx ON public.chantiers(company_id,status);
CREATE INDEX IF NOT EXISTS chantiers_company_dates_idx ON public.chantiers(company_id,start_date);

CREATE TABLE IF NOT EXISTS public.chantier_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL DEFAULT public.current_company_id() REFERENCES public.companies(id),
  chantier_id uuid NOT NULL,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 180),
  description text,
  planned_date date,
  status text NOT NULL DEFAULT 'todo' CHECK (status IN ('todo','in_progress','completed','cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chantier_tasks_company_chantier_fk FOREIGN KEY (company_id,chantier_id)
    REFERENCES public.chantiers(company_id,id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS chantier_tasks_planning_idx ON public.chantier_tasks(company_id,planned_date);

ALTER TABLE public.chantiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chantier_tasks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS chantiers_company_isolation ON public.chantiers;
CREATE POLICY chantiers_company_isolation ON public.chantiers FOR ALL TO authenticated
  USING (company_id = (SELECT public.current_company_id()))
  WITH CHECK (company_id = (SELECT public.current_company_id()));
DROP POLICY IF EXISTS chantier_tasks_company_isolation ON public.chantier_tasks;
CREATE POLICY chantier_tasks_company_isolation ON public.chantier_tasks FOR ALL TO authenticated
  USING (company_id = (SELECT public.current_company_id()))
  WITH CHECK (company_id = (SELECT public.current_company_id()));
REVOKE ALL ON public.chantiers, public.chantier_tasks FROM PUBLIC, anon, authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.chantiers, public.chantier_tasks TO authenticated;
GRANT ALL ON public.chantiers, public.chantier_tasks TO service_role;

-- 2. Paramètres de facturation et abonnements
CREATE TABLE IF NOT EXISTS public.billing_settings (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  trial_days integer NOT NULL DEFAULT 14 CHECK (trial_days BETWEEN 0 AND 365),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.billing_settings(singleton,trial_days) VALUES (true,14)
ON CONFLICT (singleton) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.billing_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL UNIQUE REFERENCES public.companies(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'trialing' CHECK (status IN ('trialing','active','past_due','canceled','incomplete','unpaid','paused')),
  trial_started_at timestamptz NOT NULL DEFAULT now(),
  trial_ends_at timestamptz,
  stripe_customer_id text UNIQUE,
  stripe_subscription_id text UNIQUE,
  stripe_price_id text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  canceled_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS billing_subscriptions_status_idx ON public.billing_subscriptions(status,trial_ends_at);

-- Journal de réception pour rendre les webhooks Stripe rejouables sans double traitement.
CREATE TABLE IF NOT EXISTS public.stripe_webhook_events (
  id text PRIMARY KEY,
  event_type text NOT NULL,
  event_created_at timestamptz,
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  last_error text
);
ALTER TABLE public.stripe_webhook_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.stripe_webhook_events FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.stripe_webhook_events TO service_role;

ALTER TABLE public.billing_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.billing_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.billing_settings TO authenticated;
GRANT ALL ON public.billing_settings TO service_role;
DROP POLICY IF EXISTS billing_settings_read ON public.billing_settings;
CREATE POLICY billing_settings_read ON public.billing_settings FOR SELECT TO authenticated USING (singleton = true);

REVOKE ALL ON public.billing_subscriptions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.billing_subscriptions TO authenticated;
GRANT ALL ON public.billing_subscriptions TO service_role;
DROP POLICY IF EXISTS billing_subscriptions_select_own ON public.billing_subscriptions;
CREATE POLICY billing_subscriptions_select_own ON public.billing_subscriptions FOR SELECT TO authenticated
  USING (company_id = (SELECT public.current_company_id()));

CREATE OR REPLACE FUNCTION public.create_trial_for_company()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE configured_days integer;
BEGIN
  SELECT trial_days INTO configured_days FROM public.billing_settings WHERE singleton = true;
  configured_days := COALESCE(configured_days,14);
  INSERT INTO public.billing_subscriptions(company_id,status,trial_started_at,trial_ends_at)
  VALUES (NEW.id, CASE WHEN configured_days=0 THEN 'incomplete' ELSE 'trialing' END,
    now(), CASE WHEN configured_days=0 THEN NULL ELSE now()+make_interval(days=>configured_days) END)
  ON CONFLICT (company_id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.create_trial_for_company() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS create_trial_after_company ON public.companies;
CREATE TRIGGER create_trial_after_company AFTER INSERT ON public.companies
FOR EACH ROW EXECUTE FUNCTION public.create_trial_for_company();

-- Attribue un essai uniquement aux entreprises sans abonnement enregistré.
INSERT INTO public.billing_subscriptions(company_id,status,trial_started_at,trial_ends_at)
SELECT c.id, CASE WHEN COALESCE(s.trial_days,14)=0 THEN 'incomplete' ELSE 'trialing' END,
  now(), CASE WHEN COALESCE(s.trial_days,14)=0 THEN NULL ELSE now()+make_interval(days=>COALESCE(s.trial_days,14)) END
FROM public.companies c LEFT JOIN public.billing_settings s ON s.singleton=true
WHERE NOT EXISTS (SELECT 1 FROM public.billing_subscriptions b WHERE b.company_id=c.id)
ON CONFLICT (company_id) DO NOTHING;

COMMIT;
