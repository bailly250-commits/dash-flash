-- Optional raster logo and signature, scoped to the tenant and captured at issuance.
BEGIN;
ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS logo_data_url text;
ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS signature_data_url text;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.companies'::regclass AND conname='company_logo_jpeg_size') THEN
    ALTER TABLE public.companies ADD CONSTRAINT company_logo_jpeg_size CHECK (
      logo_data_url IS NULL OR (
        octet_length(logo_data_url) <= 100000 AND
        logo_data_url ~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]*={0,2}$'
      )
    );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.companies'::regclass AND conname='company_signature_jpeg_size') THEN
    ALTER TABLE public.companies ADD CONSTRAINT company_signature_jpeg_size CHECK (
      signature_data_url IS NULL OR (
        octet_length(signature_data_url) <= 100000 AND
        signature_data_url ~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]*={0,2}$'
      )
    );
  END IF;
END $$;
-- Explicit column privileges; existing tenant and subscription RLS policies still apply.
GRANT SELECT (id, logo_data_url, signature_data_url), UPDATE (logo_data_url, signature_data_url) ON public.companies TO authenticated;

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
  -- Only include a stored signature when the artisan explicitly confirms it.
  IF p_details->>'include_company_signature' = 'true' AND v_company.signature_data_url IS NULL THEN
    RAISE EXCEPTION 'Aucune signature ou cachet enregistré dans Mon entreprise';
  END IF;
  v_details := v_details || jsonb_build_object('company_signature_included',
    coalesce(p_details->>'include_company_signature'='true',false) AND v_company.signature_data_url IS NOT NULL);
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
      'company', (to_jsonb(v_company)-ARRAY['id','created_at','signature_data_url']) ||
        jsonb_build_object('signature_data_url', CASE WHEN v_details->>'company_signature_included'='true' THEN v_company.signature_data_url ELSE NULL END),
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
