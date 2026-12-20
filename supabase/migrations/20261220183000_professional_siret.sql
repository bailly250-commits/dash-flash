-- Transactional, preserves legacy accounts and all records.
BEGIN;
DO $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='auth.users'::regclass
   AND tgname='create_company_after_signup' AND NOT tgisinternal
   AND tgenabled IN ('O','A')
   AND tgfoid='public.create_company_for_new_user()'::regprocedure) THEN
   RAISE EXCEPTION 'DASH FLASH: unexpected account creation trigger; stop';
 END IF;
END $$;
ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS siret_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS siret_legal_name text;
CREATE TABLE IF NOT EXISTS public.professional_signup_tickets (
  token uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  siret text NOT NULL CHECK (siret ~ '^[0-9]{14}$'),
  legal_name text NOT NULL CHECK (char_length(btrim(legal_name)) BETWEEN 2 AND 120),
  expires_at timestamptz NOT NULL DEFAULT now()+interval '10 minutes'
);
ALTER TABLE public.professional_signup_tickets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.professional_signup_tickets FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE FUNCTION public.create_professional_signup_ticket(p_email text,p_siret text,p_legal_name text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_token uuid;
BEGIN
  IF p_email IS NULL OR char_length(p_email)>254 OR position('@' IN p_email)=0 THEN
    RAISE EXCEPTION 'Invalid email';
  END IF;
  DELETE FROM public.professional_signup_tickets WHERE expires_at<=now();
  INSERT INTO public.professional_signup_tickets(email,siret,legal_name)
  VALUES (lower(btrim(p_email)),p_siret,p_legal_name) RETURNING token INTO v_token;
  RETURN v_token;
END $$;
REVOKE ALL ON FUNCTION public.create_professional_signup_ticket(text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_professional_signup_ticket(text,text,text) TO service_role;

CREATE OR REPLACE FUNCTION public.create_company_for_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_ticket public.professional_signup_tickets%ROWTYPE; v_company uuid; v_token text;
BEGIN
 v_token := NEW.raw_user_meta_data->>'professional_signup_ticket';
 IF v_token IS NULL OR v_token !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
   RAISE EXCEPTION 'Vérification SIRET obligatoire';
 END IF;
 DELETE FROM public.professional_signup_tickets
 WHERE token=v_token::uuid AND email=lower(btrim(NEW.email)) AND expires_at>now()
 RETURNING * INTO v_ticket;
 IF NOT FOUND THEN RAISE EXCEPTION 'Vérification SIRET invalide ou expirée'; END IF;
 INSERT INTO public.companies(name,siret,siret_verified_at,siret_legal_name)
 VALUES(v_ticket.legal_name,v_ticket.siret,now(),v_ticket.legal_name) RETURNING id INTO v_company;
 INSERT INTO public.profiles(id,company_id,full_name)
 VALUES(NEW.id,v_company,nullif(btrim(NEW.raw_user_meta_data->>'full_name'),''));
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.create_company_for_new_user() FROM PUBLIC, anon, authenticated;

-- Ordinary clients cannot introduce or change a SIRET or verification metadata.
-- Existing company updates unrelated to SIRET continue to use their existing RLS.
CREATE OR REPLACE FUNCTION public.guard_company_siret()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF current_user IN ('anon','authenticated') AND
  (NEW.siret IS DISTINCT FROM OLD.siret OR NEW.siret_verified_at IS DISTINCT FROM OLD.siret_verified_at
   OR NEW.siret_legal_name IS DISTINCT FROM OLD.siret_legal_name) THEN
   RAISE EXCEPTION 'Vérification SIRET obligatoire' USING ERRCODE='42501';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_company_siret() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS guard_company_siret ON public.companies;
CREATE TRIGGER guard_company_siret BEFORE UPDATE ON public.companies
FOR EACH ROW EXECUTE FUNCTION public.guard_company_siret();

-- Only trusted server code may call this, after an official lookup.
-- Re-check the verified auth user, company membership and subscription in SQL.
CREATE OR REPLACE FUNCTION public.save_verified_company(p_user uuid,p_company uuid,p_siret text,p_legal_name text,p_details jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_result uuid;
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.profiles p JOIN auth.users u ON u.id=p.id
   JOIN public.billing_subscriptions b ON b.company_id=p.company_id
   WHERE p.id=p_user AND p.company_id=p_company AND u.email_confirmed_at IS NOT NULL
   AND ((b.status='trialing' AND b.trial_ends_at>statement_timestamp())
     OR (b.status='active' AND b.current_period_end>statement_timestamp()))) THEN
   RAISE EXCEPTION 'Accès refusé' USING ERRCODE='42501';
 END IF;
 IF p_siret IS NULL OR p_siret !~ '^[0-9]{14}$' OR p_legal_name IS NULL
   OR char_length(btrim(p_legal_name)) NOT BETWEEN 2 AND 120 THEN
   RAISE EXCEPTION 'SIRET invalide';
 END IF;
 UPDATE public.companies SET
  name=p_details->>'name',address=p_details->>'address',postal_code=p_details->>'postal_code',
  city=p_details->>'city',phone=p_details->>'phone',email=p_details->>'email',
  vat_number=p_details->>'vat_number',legal_information=p_details->>'legal_information',
  siret=p_siret,siret_verified_at=now(),siret_legal_name=p_legal_name
 WHERE id=p_company RETURNING id INTO v_result;
 RETURN v_result;
END $$;
REVOKE ALL ON FUNCTION public.save_verified_company(uuid,uuid,text,text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_verified_company(uuid,uuid,text,text,jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.professional_signup_ready()
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='auth.users'::regclass
   AND tgname='create_company_after_signup' AND tgenabled IN ('O','A')
   AND tgfoid='public.create_company_for_new_user()'::regprocedure)
 AND EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.companies'::regclass
   AND tgname='guard_company_siret' AND tgenabled IN ('O','A'));
$$;
REVOKE ALL ON FUNCTION public.professional_signup_ready() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.professional_signup_ready() TO service_role;
COMMIT;
