-- FLASH ÉQUIPE : photos privées. Appliquer sur le projet Preview uniquement.
BEGIN;
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES ('flash-team-photos','flash-team-photos',false,409600,ARRAY['image/jpeg'])
ON CONFLICT(id) DO UPDATE SET public=false,file_size_limit=409600,allowed_mime_types=ARRAY['image/jpeg'];
-- No user can directly access this bucket, even if a broader permissive policy exists.
CREATE POLICY flash_team_photos_private ON storage.objects AS RESTRICTIVE
FOR ALL TO anon,authenticated USING (bucket_id <> 'flash-team-photos')
WITH CHECK (bucket_id <> 'flash-team-photos');
ALTER TABLE public.team_reports ADD CONSTRAINT team_reports_photo_identity
 UNIQUE(company_id,id,employee_id,assignment_id);
CREATE TABLE public.team_report_photos (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 company_id uuid NOT NULL,
 report_id uuid NOT NULL,
 employee_id uuid NOT NULL,
 assignment_id uuid NOT NULL,
 storage_path text NOT NULL UNIQUE,
 category text NOT NULL CHECK(category IN ('avant','apres','anomalie','materiel','autre')),
 position smallint NOT NULL CHECK(position BETWEEN 1 AND 5),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(report_id,position),
 FOREIGN KEY(company_id,report_id,employee_id,assignment_id)
 REFERENCES public.team_reports(company_id,id,employee_id,assignment_id) ON DELETE RESTRICT
);
ALTER TABLE public.team_report_photos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.team_report_photos FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.team_report_photos TO authenticated,service_role;
CREATE POLICY team_report_photos_read ON public.team_report_photos FOR SELECT TO authenticated
 USING (company_id=(SELECT public.team_owner_company()) OR
 (company_id=(SELECT public.team_employee_company()) AND employee_id=(SELECT auth.uid())));

CREATE FUNCTION public.submit_team_report_with_photos(p_id uuid,p_body text,p_complete boolean,p_paths text[],p_categories text[])
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE c uuid:=public.team_employee_company(); emp uuid:=auth.uid(); result uuid; n integer; i integer; prefix text;
BEGIN
 IF c IS NULL THEN RAISE EXCEPTION 'Accès refusé' USING ERRCODE='42501'; END IF;
 n:=cardinality(p_paths);
 IF n IS NULL OR n NOT BETWEEN 1 AND 5 OR cardinality(p_categories) IS DISTINCT FROM n
   OR array_lower(p_paths,1) IS DISTINCT FROM 1 OR array_lower(p_categories,1) IS DISTINCT FROM 1
   OR array_ndims(p_paths) IS DISTINCT FROM 1 OR array_ndims(p_categories) IS DISTINCT FROM 1
 THEN RAISE EXCEPTION 'Photos invalides'; END IF;
 prefix:=c::text||'/'||emp::text||'/'||p_id::text||'/';
 FOR i IN 1..n LOOP
   IF p_paths[i] IS NULL OR p_categories[i] IS NULL
      OR p_categories[i] NOT IN ('avant','apres','anomalie','materiel','autre')
      OR left(p_paths[i],length(prefix)) IS DISTINCT FROM prefix
      OR substring(p_paths[i] FROM length(prefix)+1) !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$'
      OR NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='flash-team-photos' AND name=p_paths[i])
   THEN RAISE EXCEPTION 'Photos invalides'; END IF;
 END LOOP;
 -- Existing RPC locks company, validates employee, report and assignment, then inserts.
 -- A photo metadata failure rolls back the report and the completion status.
 result:=public.submit_team_report(p_id,p_body,p_complete);
 FOR i IN 1..n LOOP
   INSERT INTO public.team_report_photos(company_id,report_id,employee_id,assignment_id,storage_path,category,position)
   VALUES(c,result,emp,p_id,p_paths[i],p_categories[i],i);
 END LOOP;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.submit_team_report_with_photos(uuid,text,boolean,text[],text[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.submit_team_report_with_photos(uuid,text,boolean,text[],text[]) TO authenticated;
COMMIT;
