-- PREVIEW ONLY: team accounts never acquire a row in public.profiles.
-- This preserves the existing isolation of owner-only documents and payments.
BEGIN;
CREATE TABLE public.team_members (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE RESTRICT,
  display_name text NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 120),
  email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 254),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(company_id,user_id)
);
CREATE TABLE public.team_invitations (
  token uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 254),
  display_name text NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 120),
  expires_at timestamptz NOT NULL DEFAULT now()+interval '72 hours',
  revoked_at timestamptz,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.team_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE RESTRICT,
  employee_id uuid NOT NULL,
  chantier_id uuid NOT NULL,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 180),
  address text NOT NULL DEFAULT '' CHECK (char_length(address)<=500),
  instructions text NOT NULL DEFAULT '' CHECK (char_length(instructions)<=3000),
  work_date date NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL CHECK (end_time>start_time),
  status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','completed','cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(company_id,id,employee_id),
  FOREIGN KEY(company_id,employee_id) REFERENCES public.team_members(company_id,user_id) ON DELETE RESTRICT,
  FOREIGN KEY(company_id,chantier_id) REFERENCES public.chantiers(company_id,id) ON DELETE RESTRICT
);
CREATE INDEX team_assignments_calendar ON public.team_assignments(company_id,employee_id,work_date,start_time);
CREATE TABLE public.team_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  assignment_id uuid NOT NULL,
  employee_id uuid NOT NULL,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 5000),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY(company_id,assignment_id,employee_id) REFERENCES public.team_assignments(company_id,id,employee_id) ON DELETE RESTRICT
);
CREATE INDEX team_reports_assignment ON public.team_reports(company_id,assignment_id,created_at);

-- Only a confirmed owner with a current subscription can manage an team.
CREATE FUNCTION public.team_owner_company() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT p.company_id FROM public.profiles p JOIN auth.users u ON u.id=p.id
 JOIN public.billing_subscriptions b ON b.company_id=p.company_id
 WHERE p.id=(SELECT auth.uid()) AND u.email_confirmed_at IS NOT NULL AND
 ((b.status='trialing' AND b.trial_ends_at>statement_timestamp()) OR (b.status='active' AND b.current_period_end>statement_timestamp()))
$$;
-- Employee access is a separate narrow role, denied as soon as disabled/subscription expires.
CREATE FUNCTION public.team_employee_company() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT m.company_id FROM public.team_members m JOIN auth.users u ON u.id=m.user_id
 JOIN public.billing_subscriptions b ON b.company_id=m.company_id
 WHERE m.user_id=(SELECT auth.uid()) AND m.active AND u.email_confirmed_at IS NOT NULL AND
 ((b.status='trialing' AND b.trial_ends_at>statement_timestamp()) OR (b.status='active' AND b.current_period_end>statement_timestamp()))
$$;
REVOKE ALL ON FUNCTION public.team_owner_company(),public.team_employee_company() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.team_owner_company(),public.team_employee_company() TO authenticated;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.team_members,public.team_invitations,public.team_assignments,public.team_reports FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.team_members,public.team_invitations,public.team_assignments,public.team_reports TO authenticated;
CREATE POLICY team_members_read ON public.team_members FOR SELECT TO authenticated USING (company_id=(SELECT public.team_owner_company()) OR user_id=(SELECT auth.uid()));
CREATE POLICY team_invites_read ON public.team_invitations FOR SELECT TO authenticated USING (company_id=(SELECT public.team_owner_company()));
CREATE POLICY team_assignments_read ON public.team_assignments FOR SELECT TO authenticated USING (company_id=(SELECT public.team_owner_company()) OR (company_id=(SELECT public.team_employee_company()) AND employee_id=(SELECT auth.uid()) AND status<>'cancelled'));
CREATE POLICY team_reports_read ON public.team_reports FOR SELECT TO authenticated USING (company_id=(SELECT public.team_owner_company()) OR (company_id=(SELECT public.team_employee_company()) AND employee_id=(SELECT auth.uid())));

CREATE FUNCTION public.create_team_invitation(p_email text,p_name text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE c uuid:=public.team_owner_company(); t uuid; mail text:=lower(btrim(p_email));
BEGIN
 IF c IS NULL THEN RAISE EXCEPTION 'Accès refusé' USING ERRCODE='42501'; END IF;
 IF mail IS NULL OR char_length(mail)>254 OR mail !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' OR p_name IS NULL OR char_length(btrim(p_name)) NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION 'Invitation invalide'; END IF;
 -- Serialize invitations within a company; replacing a pending link invalidates the old one.
 PERFORM 1 FROM public.companies WHERE id=c FOR UPDATE;
 UPDATE public.team_invitations SET revoked_at=now() WHERE company_id=c AND email=mail AND consumed_at IS NULL AND revoked_at IS NULL;
 INSERT INTO public.team_invitations(company_id,email,display_name) VALUES(c,mail,btrim(p_name)) RETURNING token INTO t;
 RETURN t;
END $$;
CREATE FUNCTION public.revoke_team_invitation(p_token uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 UPDATE public.team_invitations SET revoked_at=now() WHERE token=p_token AND company_id=public.team_owner_company() AND consumed_at IS NULL AND revoked_at IS NULL;
 RETURN FOUND;
END $$;
CREATE FUNCTION public.update_team_member(p_user uuid,p_name text,p_active boolean) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE c uuid:=public.team_owner_company();
BEGIN
 IF c IS NULL THEN RETURN false; END IF;
 PERFORM 1 FROM public.companies WHERE id=c FOR UPDATE;
 IF p_active IS NULL OR p_name IS NULL OR char_length(btrim(p_name)) NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION 'Profil invalide'; END IF;
 UPDATE public.team_members SET display_name=btrim(p_name),active=p_active WHERE user_id=p_user AND company_id=c AND public.team_owner_company()=c;
 RETURN FOUND;
END $$;

-- Retain all original SIRET signup checks; only a valid single-use, email-bound
-- invitation follows the employee path. No self-assigned company id or role.
CREATE OR REPLACE FUNCTION public.create_company_for_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_ticket public.professional_signup_tickets%ROWTYPE; v_invite public.team_invitations%ROWTYPE; v_company uuid; v_token text;
BEGIN
 IF NEW.raw_user_meta_data ? 'team_invite_token' THEN
   v_token:=NEW.raw_user_meta_data->>'team_invite_token';
   IF v_token IS NULL OR v_token !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN RAISE EXCEPTION 'Invitation invalide ou expirée'; END IF;
   UPDATE public.team_invitations i SET consumed_at=now()
   WHERE i.token=v_token::uuid AND i.email=lower(btrim(NEW.email)) AND i.expires_at>now() AND i.revoked_at IS NULL AND i.consumed_at IS NULL
     AND EXISTS(SELECT 1 FROM public.billing_subscriptions b WHERE b.company_id=i.company_id AND ((b.status='trialing' AND b.trial_ends_at>now()) OR (b.status='active' AND b.current_period_end>now())))
   RETURNING i.* INTO v_invite;
   IF NOT FOUND THEN RAISE EXCEPTION 'Invitation invalide ou expirée'; END IF;
   INSERT INTO public.team_members(user_id,company_id,display_name,email) VALUES(NEW.id,v_invite.company_id,v_invite.display_name,v_invite.email);
   RETURN NEW;
 END IF;
 v_token := NEW.raw_user_meta_data->>'professional_signup_ticket';
 IF v_token IS NULL OR v_token !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN RAISE EXCEPTION 'Vérification SIRET obligatoire'; END IF;
 DELETE FROM public.professional_signup_tickets WHERE token=v_token::uuid AND email=lower(btrim(NEW.email)) AND expires_at>now() RETURNING * INTO v_ticket;
 IF NOT FOUND THEN RAISE EXCEPTION 'Vérification SIRET invalide ou expirée'; END IF;
 INSERT INTO public.companies(name,siret,siret_verified_at,siret_legal_name) VALUES(v_ticket.legal_name,v_ticket.siret,now(),v_ticket.legal_name) RETURNING id INTO v_company;
 INSERT INTO public.profiles(id,company_id,full_name) VALUES(NEW.id,v_company,nullif(btrim(NEW.raw_user_meta_data->>'full_name'),''));
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.create_company_for_new_user() FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.save_team_assignment(p_id uuid,p_employee uuid,p_chantier uuid,p_title text,p_address text,p_instructions text,p_date date,p_start time,p_end time) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE c uuid:=public.team_owner_company(); result uuid;
BEGIN
 IF c IS NULL THEN RAISE EXCEPTION 'Accès refusé' USING ERRCODE='42501'; END IF;
 -- Lock the company for editing in order to serialize conflict checks, including reassignments.
 PERFORM 1 FROM public.companies WHERE id=c FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM public.team_members WHERE company_id=c AND user_id=p_employee AND active) OR NOT EXISTS(SELECT 1 FROM public.chantiers WHERE company_id=c AND id=p_chantier) THEN RAISE EXCEPTION 'Salarié ou chantier indisponible'; END IF;
 IF p_date IS NULL OR p_start IS NULL OR p_end IS NULL OR p_end<=p_start OR p_title IS NULL OR char_length(btrim(p_title)) NOT BETWEEN 1 AND 180 OR char_length(coalesce(p_address,''))>500 OR char_length(coalesce(p_instructions,''))>3000 THEN RAISE EXCEPTION 'Intervention invalide'; END IF;
 IF EXISTS(SELECT 1 FROM public.team_assignments a WHERE a.company_id=c AND a.employee_id=p_employee AND a.work_date=p_date AND a.status<>'cancelled' AND a.start_time<p_end AND p_start<a.end_time AND (p_id IS NULL OR a.id<>p_id)) THEN RAISE EXCEPTION 'Ce salarié a déjà une intervention sur ce créneau'; END IF;
 IF p_id IS NULL THEN
   INSERT INTO public.team_assignments(company_id,employee_id,chantier_id,title,address,instructions,work_date,start_time,end_time) VALUES(c,p_employee,p_chantier,btrim(p_title),coalesce(p_address,''),coalesce(p_instructions,''),p_date,p_start,p_end) RETURNING id INTO result;
 ELSE
   UPDATE public.team_assignments SET employee_id=p_employee,chantier_id=p_chantier,title=btrim(p_title),address=coalesce(p_address,''),instructions=coalesce(p_instructions,''),work_date=p_date,start_time=p_start,end_time=p_end WHERE id=p_id AND company_id=c AND status='planned' AND NOT EXISTS(SELECT 1 FROM public.team_reports r WHERE r.assignment_id=p_id) RETURNING id INTO result;
   IF NOT FOUND THEN RAISE EXCEPTION 'Intervention non modifiable'; END IF;
 END IF;
 RETURN result;
END $$;
CREATE FUNCTION public.cancel_team_assignment(p_id uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE c uuid:=public.team_owner_company();
BEGIN
 IF c IS NULL THEN RETURN false; END IF;
 PERFORM 1 FROM public.companies WHERE id=c FOR UPDATE;
 UPDATE public.team_assignments SET status='cancelled' WHERE id=p_id AND company_id=c AND status='planned';
 RETURN FOUND;
END $$;
CREATE FUNCTION public.submit_team_report(p_id uuid,p_body text,p_complete boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE c uuid:=public.team_employee_company(); emp uuid:=auth.uid(); result uuid;
BEGIN
 IF c IS NULL THEN RAISE EXCEPTION 'Accès refusé' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.companies WHERE id=c FOR UPDATE;
 -- Recheck after a concurrent deactivation or owner cancellation.
 IF public.team_employee_company() IS DISTINCT FROM c OR NOT EXISTS(SELECT 1 FROM public.team_assignments WHERE id=p_id AND company_id=c AND employee_id=emp AND status='planned') THEN RAISE EXCEPTION 'Intervention indisponible' USING ERRCODE='42501'; END IF;
 IF p_body IS NULL OR char_length(btrim(p_body)) NOT BETWEEN 1 AND 5000 OR p_complete IS NULL THEN RAISE EXCEPTION 'Compte rendu invalide'; END IF;
 INSERT INTO public.team_reports(company_id,assignment_id,employee_id,body) VALUES(c,p_id,emp,btrim(p_body)) RETURNING id INTO result;
 IF p_complete THEN UPDATE public.team_assignments SET status='completed' WHERE id=p_id AND company_id=c AND employee_id=emp; END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.create_team_invitation(text,text),public.revoke_team_invitation(uuid),public.update_team_member(uuid,text,boolean),public.save_team_assignment(uuid,uuid,uuid,text,text,text,date,time,time),public.cancel_team_assignment(uuid),public.submit_team_report(uuid,text,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_team_invitation(text,text),public.revoke_team_invitation(uuid),public.update_team_member(uuid,text,boolean),public.save_team_assignment(uuid,uuid,uuid,text,text,text,date,time,time),public.cancel_team_assignment(uuid),public.submit_team_report(uuid,text,boolean) TO authenticated;
COMMIT;
