-- New signups must acknowledge the published terms and privacy notice.
-- Existing accounts are not falsely marked as having accepted.
BEGIN;
CREATE TABLE public.legal_acceptances (
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 version text NOT NULL,
 context text NOT NULL CHECK(context IN ('signup_owner','signup_employee','checkout')),
 accepted_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,version,context)
);
ALTER TABLE public.legal_acceptances ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.legal_acceptances FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.legal_acceptances TO authenticated;
CREATE POLICY legal_acceptances_own ON public.legal_acceptances FOR SELECT TO authenticated
 USING(user_id=(SELECT auth.uid()));
CREATE FUNCTION public.record_signup_legal_acceptance() RETURNS trigger LANGUAGE plpgsql
 SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.raw_user_meta_data->>'legal_terms_version' IS DISTINCT FROM '2026-12-26.1'
    OR NEW.raw_user_meta_data->>'legal_privacy_version' IS DISTINCT FROM '2026-12-26.1'
 THEN RAISE EXCEPTION 'Acceptation des conditions obligatoire' USING ERRCODE='42501'; END IF;
 INSERT INTO public.legal_acceptances(user_id,version,context)
 VALUES(NEW.id,'2026-12-26.1',CASE WHEN NEW.raw_user_meta_data ? 'team_invite_token' THEN 'signup_employee' ELSE 'signup_owner' END);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.record_signup_legal_acceptance() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER z_record_signup_legal_acceptance AFTER INSERT ON auth.users
 FOR EACH ROW EXECUTE FUNCTION public.record_signup_legal_acceptance();

-- Record explicit acknowledgement before an authenticated owner starts a checkout.
CREATE FUNCTION public.record_checkout_legal_acceptance(p_version text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid:=auth.uid();
BEGIN
 IF p_version IS DISTINCT FROM '2026-12-26.1' OR u IS NULL
 OR NOT EXISTS(SELECT 1 FROM public.profiles p JOIN auth.users a ON a.id=p.id WHERE p.id=u AND a.email_confirmed_at IS NOT NULL)
 THEN RETURN false; END IF;
 INSERT INTO public.legal_acceptances(user_id,version,context)
 VALUES(u,p_version,'checkout') ON CONFLICT DO NOTHING;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.record_checkout_legal_acceptance(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.record_checkout_legal_acceptance(text) TO authenticated;

-- Optional AI help is bounded, no question or answer stored here.
CREATE TABLE public.help_ai_daily_usage(
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 day date NOT NULL,
 requests integer NOT NULL CHECK(requests BETWEEN 1 AND 5),
 PRIMARY KEY(user_id,day)
);
ALTER TABLE public.help_ai_daily_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.help_ai_daily_usage FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.reserve_help_ai_request() RETURNS boolean LANGUAGE plpgsql
 SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid:=auth.uid(); d date:=(now() AT TIME ZONE 'UTC')::date;
BEGIN
 IF u IS NULL OR (public.team_owner_company() IS NULL AND public.team_employee_company() IS NULL) THEN RETURN false; END IF;
 PERFORM pg_advisory_xact_lock(68104262);
 DELETE FROM public.help_ai_daily_usage WHERE day<d-14;
 IF (SELECT coalesce(sum(requests),0) FROM public.help_ai_daily_usage WHERE day=d)>=100 THEN RETURN false; END IF;
 INSERT INTO public.help_ai_daily_usage(user_id,day,requests) VALUES(u,d,1)
 ON CONFLICT(user_id,day) DO UPDATE SET requests=help_ai_daily_usage.requests+1
 WHERE help_ai_daily_usage.requests<5;
 RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.reserve_help_ai_request() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reserve_help_ai_request() TO authenticated;
COMMIT;
