-- TEST ONLY until verified on an isolated Supabase project.
-- This migration enforces subscription access for authenticated users, preserving data.
-- It is transactional; any unexpected schema/function causes a complete rollback.
BEGIN;

CREATE OR REPLACE FUNCTION public.dash_flash_has_access()
RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT COALESCE((
    SELECT CASE
      WHEN b.status = 'trialing' THEN b.trial_ends_at > statement_timestamp()
      WHEN b.status = 'active' THEN b.current_period_end > statement_timestamp()
      ELSE false
    END
    FROM public.billing_subscriptions b
    WHERE b.company_id = (SELECT public.current_company_id())
  ), false);
$$;
REVOKE ALL ON FUNCTION public.dash_flash_has_access() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dash_flash_has_access() TO authenticated;

-- Restrictive policies are combined with existing tenant policies using AND.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['clients','quotes','invoices','payments','alerts',
      'appointments','document_lines','chantiers','chantier_tasks']
  LOOP
    IF to_regclass('public.' || t) IS NULL THEN
      RAISE EXCEPTION 'Missing business table: %', t;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid = to_regclass('public.' || t)
                   AND relrowsecurity) THEN
      RAISE EXCEPTION 'RLS must already be enabled on %', t;
    END IF;
    EXECUTE format('DROP POLICY IF EXISTS dash_flash_subscription_access ON public.%I', t);
    EXECUTE format('CREATE POLICY dash_flash_subscription_access ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT public.dash_flash_has_access())) WITH CHECK ((SELECT public.dash_flash_has_access()))', t);
  END LOOP;
END $$;

-- Keep company SELECT available to allow Checkout and the portal.
DROP POLICY IF EXISTS dash_flash_subscription_company_update ON public.companies;
CREATE POLICY dash_flash_subscription_company_update ON public.companies
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING ((SELECT public.dash_flash_has_access()))
  WITH CHECK ((SELECT public.dash_flash_has_access()));

-- The document RPC is SECURITY DEFINER and bypasses RLS. Insert a check in
-- its actual existing definition, preserving all other validations and privileges.
-- Abort instead of overwriting if an incompatible version is installed.
DO $$
DECLARE
  definition text;
  anchor constant text := '  if p_document is null or jsonb_typeof(p_document) <> ''object'' then';
  guard constant text := '  if not public.dash_flash_has_access() then
    raise exception ''Abonnement requis'' using errcode = ''42501'';
  end if;';
BEGIN
  SELECT pg_get_functiondef(to_regprocedure('public.save_document_with_lines(text,jsonb,boolean,jsonb)'))
    INTO definition;
  IF definition IS NULL THEN
    RAISE EXCEPTION 'Document RPC not found';
  END IF;
  IF position(guard IN definition) = 0 THEN
    IF (length(definition) - length(replace(definition, anchor, ''))) <> length(anchor) THEN
      RAISE EXCEPTION 'Document RPC changed: manual review required';
    END IF;
    EXECUTE replace(definition, anchor, guard || E'\n' || anchor);
  END IF;
END $$;

-- Preserve the exact service permissions needed by the Stripe webhook
-- (including on installations that missed the previous GRANT).
GRANT SELECT, INSERT, UPDATE ON public.billing_subscriptions TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.stripe_webhook_events TO service_role;
COMMIT;
