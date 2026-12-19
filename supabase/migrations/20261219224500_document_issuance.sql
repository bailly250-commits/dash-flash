-- A final document is a transactionally numbered, immutable snapshot.
-- Historical records are preserved; never label a legacy record as a final PDF.
BEGIN;
CREATE TABLE IF NOT EXISTS public.document_issuances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE RESTRICT,
  quote_id uuid,
  invoice_id uuid,
  number text NOT NULL,
  invoice_sequence bigint,
  issued_at timestamptz NOT NULL,
  snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
  FOREIGN KEY (company_id, quote_id) REFERENCES public.quotes(company_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (company_id, invoice_id) REFERENCES public.invoices(company_id, id) ON DELETE RESTRICT,
  CHECK ((quote_id IS NOT NULL AND invoice_id IS NULL AND invoice_sequence IS NULL) OR
         (invoice_id IS NOT NULL AND quote_id IS NULL AND invoice_sequence > 0 AND invoice_sequence IS NOT NULL)),
  UNIQUE (company_id, quote_id), UNIQUE (company_id, invoice_id), UNIQUE (company_id, invoice_sequence)
);
ALTER TABLE public.document_issuances ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS issuance_read ON public.document_issuances;
CREATE POLICY issuance_read ON public.document_issuances FOR SELECT TO authenticated
  USING (company_id = (SELECT public.current_company_id()) AND (SELECT public.dash_flash_has_access()));
REVOKE ALL ON public.document_issuances FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.document_issuances TO authenticated;

CREATE OR REPLACE FUNCTION public.prevent_issuance_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'Document définitif : modification interdite';
END $$;
REVOKE ALL ON FUNCTION public.prevent_issuance_change() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS issuance_immutable ON public.document_issuances;
CREATE TRIGGER issuance_immutable BEFORE UPDATE OR DELETE ON public.document_issuances
FOR EACH ROW EXECUTE FUNCTION public.prevent_issuance_change();

CREATE OR REPLACE FUNCTION public.guard_final_invoice() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  -- Historical issued/cancelled invoices also remain immutable.
  IF TG_OP <> 'INSERT' AND OLD.status <> 'draft' THEN
    RAISE EXCEPTION 'Facture émise ou historique : modification ou suppression interdite';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  IF NEW.status <> 'draft' THEN
    IF TG_OP = 'INSERT' OR NEW.status <> 'issued' OR NOT EXISTS (
      SELECT 1 FROM public.document_issuances s WHERE s.company_id = NEW.company_id
        AND s.invoice_id = NEW.id AND s.number = NEW.invoice_number
    ) THEN RAISE EXCEPTION 'Utilisez l’émission définitive pour numéroter une facture'; END IF;
  ELSIF NEW.invoice_number LIKE 'DF-F-%' THEN
    RAISE EXCEPTION 'Préfixe DF-F- réservé à la numérotation définitive';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_final_invoice() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS invoice_final_guard ON public.invoices;
CREATE TRIGGER invoice_final_guard BEFORE INSERT OR UPDATE OR DELETE ON public.invoices
FOR EACH ROW EXECUTE FUNCTION public.guard_final_invoice();

CREATE OR REPLACE FUNCTION public.guard_final_quote() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.document_issuances s WHERE s.company_id = OLD.company_id AND s.quote_id = OLD.id) THEN
    IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'Devis définitif : suppression interdite'; END IF;
    IF (to_jsonb(NEW) - ARRAY['status','sent_at','follow_up_date']) IS DISTINCT FROM
       (to_jsonb(OLD) - ARRAY['status','sent_at','follow_up_date']) OR NEW.status = 'draft' AND OLD.status <> 'draft' THEN
      RAISE EXCEPTION 'Devis définitif : seul le suivi peut être modifié';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_final_quote() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS quote_final_guard ON public.quotes;
CREATE TRIGGER quote_final_guard BEFORE UPDATE OR DELETE ON public.quotes
FOR EACH ROW EXECUTE FUNCTION public.guard_final_quote();

CREATE OR REPLACE FUNCTION public.guard_final_document_line() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  -- Lock the parent so an issuance cannot race a line write.
  IF TG_OP <> 'INSERT' THEN
    IF OLD.invoice_id IS NOT NULL THEN
      PERFORM 1 FROM public.invoices WHERE company_id=OLD.company_id AND id=OLD.invoice_id FOR UPDATE;
      IF EXISTS (SELECT 1 FROM public.invoices WHERE company_id=OLD.company_id AND id=OLD.invoice_id AND status<>'draft') THEN
        RAISE EXCEPTION 'Facture émise : lignes verrouillées'; END IF;
    ELSE
      PERFORM 1 FROM public.quotes WHERE company_id=OLD.company_id AND id=OLD.quote_id FOR UPDATE;
      IF EXISTS (SELECT 1 FROM public.document_issuances WHERE company_id=OLD.company_id AND quote_id=OLD.quote_id) THEN
        RAISE EXCEPTION 'Devis définitif : lignes verrouillées'; END IF;
    END IF;
  END IF;
  IF TG_OP <> 'DELETE' THEN
    IF NEW.invoice_id IS NOT NULL THEN
      PERFORM 1 FROM public.invoices WHERE company_id=NEW.company_id AND id=NEW.invoice_id FOR UPDATE;
      IF EXISTS (SELECT 1 FROM public.invoices WHERE company_id=NEW.company_id AND id=NEW.invoice_id AND status<>'draft') THEN
        RAISE EXCEPTION 'Facture émise : lignes verrouillées'; END IF;
    ELSE
      PERFORM 1 FROM public.quotes WHERE company_id=NEW.company_id AND id=NEW.quote_id FOR UPDATE;
      IF EXISTS (SELECT 1 FROM public.document_issuances WHERE company_id=NEW.company_id AND quote_id=NEW.quote_id) THEN
        RAISE EXCEPTION 'Devis définitif : lignes verrouillées'; END IF;
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_final_document_line() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS document_line_final_guard ON public.document_lines;
CREATE TRIGGER document_line_final_guard BEFORE INSERT OR UPDATE OR DELETE ON public.document_lines
FOR EACH ROW EXECUTE FUNCTION public.guard_final_document_line();

-- The old direct UPDATE no longer has the relevant grant after document_lines.
CREATE OR REPLACE FUNCTION public.change_quote_tracking(p_id uuid,p_status text,p_follow_up_date date)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_company uuid := public.current_company_id();
BEGIN
  IF auth.uid() IS NULL OR v_company IS NULL OR NOT public.dash_flash_has_access() THEN
    RAISE EXCEPTION 'Abonnement requis' USING ERRCODE='42501'; END IF;
  IF p_status IS NULL OR p_status NOT IN ('sent','accepted','rejected') THEN RAISE EXCEPTION 'Statut invalide'; END IF;
  UPDATE public.quotes SET status=p_status,
    sent_at=CASE WHEN p_status='sent' THEN coalesce(sent_at,clock_timestamp()) ELSE sent_at END,
    follow_up_date=CASE WHEN p_status='sent' THEN p_follow_up_date ELSE NULL END
    WHERE company_id=v_company AND id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Devis introuvable'; END IF;
  RETURN p_id;
END $$;
REVOKE ALL ON FUNCTION public.change_quote_tracking(uuid,text,date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.change_quote_tracking(uuid,text,date) TO authenticated;

CREATE OR REPLACE FUNCTION public.issue_document(p_kind text,p_id uuid,p_details jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_company_id uuid := public.current_company_id();
  v_company public.companies%ROWTYPE;
  v_client public.clients%ROWTYPE;
  v_doc jsonb;
  v_lines jsonb;
  v_today date;
  v_at timestamptz;
  v_number text;
  v_sequence bigint;
  v_client_id uuid;
  v_details jsonb;
  v_id uuid;
  v_key text;
  v_value text;
  v_ht numeric;
  v_vat numeric;
  v_count int;
BEGIN
  IF auth.uid() IS NULL OR v_company_id IS NULL OR NOT public.dash_flash_has_access() THEN
    RAISE EXCEPTION 'Abonnement requis' USING ERRCODE='42501'; END IF;
  IF p_kind IS NULL OR p_kind NOT IN ('invoice','quote') OR p_details IS NULL OR jsonb_typeof(p_details)<>'object' THEN
    RAISE EXCEPTION 'Document invalide'; END IF;
  IF p_details->>'confirmed' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'Confirmation des mentions requise'; END IF;
  SELECT * INTO v_company FROM public.companies WHERE id=v_company_id FOR UPDATE;
  IF NOT public.dash_flash_has_access() THEN RAISE EXCEPTION 'Abonnement requis' USING ERRCODE='42501'; END IF;
  IF p_kind='invoice' THEN
    SELECT to_jsonb(i),i.client_id INTO v_doc,v_client_id FROM public.invoices i
      WHERE i.company_id=v_company_id AND i.id=p_id FOR UPDATE;
  ELSE
    SELECT to_jsonb(q),q.client_id INTO v_doc,v_client_id FROM public.quotes q
      WHERE q.company_id=v_company_id AND q.id=p_id FOR UPDATE;
  END IF;
  IF v_doc IS NULL THEN RAISE EXCEPTION 'Document introuvable'; END IF;
  v_at := clock_timestamp();
  v_today := (v_at AT TIME ZONE 'Europe/Paris')::date;
  SELECT s.id INTO v_id FROM public.document_issuances s WHERE s.company_id=v_company_id
    AND ((p_kind='invoice' AND s.invoice_id=p_id) OR (p_kind='quote' AND s.quote_id=p_id));
  IF v_id IS NOT NULL THEN RETURN v_id; END IF;
  IF v_doc->>'status' <> 'draft' THEN RAISE EXCEPTION 'Seul un brouillon peut être émis'; END IF;
  SELECT * INTO v_client FROM public.clients WHERE company_id=v_company_id AND id=v_client_id FOR SHARE;
  IF NOT FOUND OR nullif(btrim(v_client.address),'') IS NULL OR nullif(btrim(v_client.name),'') IS NULL THEN
    RAISE EXCEPTION 'Renseignez le nom et l’adresse du client'; END IF;
  v_company.siret := regexp_replace(coalesce(v_company.siret,''), '[[:space:].-]', '', 'g');
  v_company.vat_number := upper(regexp_replace(coalesce(v_company.vat_number,''),'[[:space:]]','','g'));
  IF nullif(btrim(v_company.address),'') IS NULL OR nullif(btrim(v_company.postal_code),'') IS NULL OR
     nullif(btrim(v_company.city),'') IS NULL OR coalesce(v_company.siret,'') !~ '^[0-9]{14}$' THEN
    RAISE EXCEPTION 'Complétez l’adresse et le SIRET de votre entreprise'; END IF;

  -- Only supported domestic French standard cases. Explicit values, no invented legal data.
  v_details := '{}'::jsonb;
  FOREACH v_key IN ARRAY ARRAY['issuer_identity','buyer_type','buyer_siren','tax_regime','operation','performance_address',
    'payment_terms','early_discount','late_penalty','other_mentions','performance_date','valid_until','execution_terms','quote_fee','labor_terms'] LOOP
    v_value := nullif(btrim(p_details->>v_key),'');
    IF char_length(v_value)>4000 THEN RAISE EXCEPTION 'Une mention dépasse 4 000 caractères'; END IF;
    v_details := v_details || jsonb_build_object(v_key,v_value);
  END LOOP;
  FOREACH v_key IN ARRAY ARRAY['issuer_identity','buyer_type','tax_regime','operation','performance_address','payment_terms'] LOOP
    IF v_details->>v_key IS NULL THEN RAISE EXCEPTION 'Informations obligatoires incomplètes'; END IF;
  END LOOP;
  IF v_details->>'buyer_type' NOT IN ('professional','individual') OR
     v_details->>'operation' NOT IN ('services','goods','mixed') OR
     v_details->>'tax_regime' NOT IN ('franchise','normal') THEN RAISE EXCEPTION 'Type de document non pris en charge'; END IF;
  IF v_details->>'buyer_type'='professional' THEN
    IF coalesce(v_details->>'buyer_siren','') !~ '^[0-9]{9}$' THEN RAISE EXCEPTION 'SIREN du client professionnel requis'; END IF;
    IF v_details->>'early_discount' IS NULL OR v_details->>'late_penalty' IS NULL THEN
      RAISE EXCEPTION 'Conditions d’escompte et pénalités de retard requises'; END IF;
  ELSE v_details := v_details || jsonb_build_object('buyer_siren',NULL,'early_discount',NULL,'late_penalty',NULL); END IF;
  IF v_details->>'tax_regime'='franchise' THEN
    v_details := v_details || jsonb_build_object('tax_mention', CASE WHEN v_today < DATE '2027-01-01' THEN 'TVA non applicable, article 293 B du CGI.' ELSE 'TVA non applicable, article L. 233-3 du CIBS.' END);
  END IF;
  IF v_details->>'tax_regime'='normal' AND v_company.vat_number !~ '^FR[A-Z0-9]{2}[0-9]{9}$' THEN
    RAISE EXCEPTION 'Renseignez le numéro de TVA de votre entreprise'; END IF;
  IF p_kind='invoice' THEN
    IF v_details->>'performance_date' IS NULL OR (v_details->>'performance_date')::date > v_today THEN
      RAISE EXCEPTION 'Date effective de prestation/livraison obligatoire et non future'; END IF;
    IF (v_doc->>'due_date')::date < v_today THEN RAISE EXCEPTION 'L’échéance doit être au moins égale à la date d’émission'; END IF;
    IF p_details->>'series_confirmed' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'Confirmez l’utilisation de la série de numéros DF-F-'; END IF;
    v_details := v_details || jsonb_build_object('valid_until',NULL,'execution_terms',NULL,'quote_fee',NULL,'labor_terms',NULL);
  ELSE
    IF v_details->>'valid_until' IS NULL OR (v_details->>'valid_until')::date < v_today OR
      v_details->>'execution_terms' IS NULL OR v_details->>'quote_fee' IS NULL OR v_details->>'labor_terms' IS NULL THEN
      RAISE EXCEPTION 'Validité, exécution, coût du devis et modalités de travail à renseigner'; END IF;
    v_details := v_details || jsonb_build_object('performance_date',NULL);
  END IF;
  IF jsonb_typeof(p_details->'units') IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Unités des lignes requises'; END IF;
  SELECT count(*)::int,
    coalesce(sum(round(l.quantity*l.unit_price_ht_cents)),0),
    coalesce(sum(round(round(l.quantity*l.unit_price_ht_cents)*l.vat_rate_basis_points/10000)),0),
    coalesce(jsonb_agg(jsonb_build_object('id',l.id,'position',l.position,'description',l.description,'quantity',l.quantity,
      'unit_price_ht_cents',l.unit_price_ht_cents,'vat_rate_basis_points',l.vat_rate_basis_points,
      'unit',nullif(btrim(p_details->'units'->>l.id::text),'')) ORDER BY l.position),'[]'::jsonb)
    INTO v_count,v_ht,v_vat,v_lines FROM public.document_lines l WHERE l.company_id=v_company_id
    AND ((p_kind='invoice' AND l.invoice_id=p_id) OR (p_kind='quote' AND l.quote_id=p_id));
  IF v_count=0 OR EXISTS (SELECT 1 FROM jsonb_array_elements(v_lines) e WHERE e->>'unit' IS NULL OR char_length(e->>'unit')>50) THEN
    RAISE EXCEPTION 'Chaque ligne doit avoir une unité de vente'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_lines) e WHERE (e->>'quantity')::numeric * 1000 * (e->>'unit_price_ht_cents')::numeric > 9007199254740991) THEN
    RAISE EXCEPTION 'Une ligne dépasse la limite de calcul du PDF'; END IF;
  IF v_ht<>(v_doc->>'amount_ht_cents')::numeric OR v_vat<>(v_doc->>'vat_amount_cents')::numeric OR
     v_ht+v_vat<>(v_doc->>'total_amount_cents')::numeric THEN RAISE EXCEPTION 'Totaux incohérents'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_lines) e WHERE
      CASE WHEN v_details->>'tax_regime'='franchise' THEN (e->>'vat_rate_basis_points')::int<>0
           ELSE (e->>'vat_rate_basis_points')::int NOT IN (210,550,1000,2000) END) THEN
    RAISE EXCEPTION 'Taux de TVA incompatibles avec le régime sélectionné'; END IF;
  IF p_kind='invoice' THEN
    SELECT coalesce(max(invoice_sequence),0)+1 INTO v_sequence FROM public.document_issuances WHERE company_id=v_company_id;
    v_number := 'DF-F-' || lpad(v_sequence::text,greatest(8,length(v_sequence::text)),'0');
    IF EXISTS (SELECT 1 FROM public.invoices WHERE company_id=v_company_id AND invoice_number=v_number) THEN
      RAISE EXCEPTION 'Conflit de série de numérotation : contactez le support'; END IF;
  ELSE v_number := v_doc->>'quote_number'; END IF;
  INSERT INTO public.document_issuances(company_id,quote_id,invoice_id,number,invoice_sequence,issued_at,snapshot)
    VALUES(v_company_id,CASE WHEN p_kind='quote' THEN p_id END,CASE WHEN p_kind='invoice' THEN p_id END,
      v_number,v_sequence,v_at,jsonb_build_object('version',1,'kind',p_kind,'number',v_number,'issue_date',v_today,
      'company', to_jsonb(v_company)-ARRAY['id','created_at'],
      'client',jsonb_build_object('name',v_client.name,'address',v_client.address,'email',v_client.email,'phone',v_client.phone),
      'details',v_details,'lines',v_lines,'amount_ht_cents',v_ht,'vat_amount_cents',v_vat,'total_amount_cents',v_ht+v_vat,
      'notes',v_doc->'notes','due_date',CASE WHEN p_kind='invoice' THEN v_doc->>'due_date' END)) RETURNING id INTO v_id;
  IF p_kind='invoice' THEN
    UPDATE public.invoices SET invoice_number=v_number,invoice_date=v_today,status='issued' WHERE company_id=v_company_id AND id=p_id;
  END IF;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.issue_document(text,uuid,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.issue_document(text,uuid,jsonb) TO authenticated;
COMMIT;
