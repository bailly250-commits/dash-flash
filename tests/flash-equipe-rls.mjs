// Real isolated PostgreSQL/WASM integration test. Never connects to Supabase or production.
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
const {PGlite}=await import(process.env.PGLITE_MODULE||'@electric-sql/pglite');
const db=new PGlite(),dir=new URL('../supabase/migrations/',import.meta.url);
const q=async(sql,args=[])=>(await db.query(sql,args)).rows;
const one=async(sql,args=[])=>(await q(sql,args))[0];
let count=0;
function eq(a,b,label){assert.deepEqual(a,b,label);count++}
async function deny(sql,args=[],p=/permission denied|Accès refusé|Invitation invalide|indisponible|non modifiable|déjà une intervention|Vérification SIRET/){await assert.rejects(q(sql,args),p);count++;}
async function as(id){await db.exec('RESET ROLE; SET ROLE authenticated');await q("SELECT set_config('request.jwt.claim.sub',$1,false)",[id]);}
async function root(){await db.exec('RESET ROLE');}
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222',E='33333333-3333-4333-8333-333333333333',F='44444444-4444-4444-8444-444444444444',G='55555555-5555-4555-8555-555555555555',X='66666666-6666-4666-8666-666666666666';
const insert=(id,email,meta,confirmed=true)=>q('INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data) VALUES($1,$2,CASE WHEN $4::boolean THEN now() END,$3::jsonb)',[id,email,JSON.stringify({legal_terms_version:"2026-12-26.1",legal_privacy_version:"2026-12-26.1",...meta}),confirmed]);
try{
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS; CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb); CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; GRANT USAGE ON SCHEMA public,auth TO authenticated,anon,service_role; CREATE SCHEMA storage; CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]); CREATE TABLE storage.objects(id uuid DEFAULT gen_random_uuid(),bucket_id text,name text,UNIQUE(bucket_id,name)); ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY; GRANT USAGE ON SCHEMA storage TO anon,authenticated,service_role; GRANT ALL ON storage.objects TO anon,authenticated,service_role; CREATE POLICY broader_test_policy ON storage.objects FOR ALL TO anon,authenticated USING(true) WITH CHECK(true);`);
 const files=(await readdir(dir)).filter(f=>f.endsWith('.sql')).sort();
 const professional=files.findIndex(f=>f.includes('professional_siret'));
 for(const f of files.slice(0,professional))await db.exec(await readFile(new URL(f,dir),'utf8'));
 await insert(A,'owner-a@example.invalid',{company_name:'Entreprise A'});await insert(B,'owner-b@example.invalid',{company_name:'Entreprise B'});
 for(const f of files.slice(professional))await db.exec(await readFile(new URL(f,dir),'utf8'));
 const ca=(await one('SELECT company_id FROM public.profiles WHERE id=$1',[A])).company_id,cb=(await one('SELECT company_id FROM public.profiles WHERE id=$1',[B])).company_id;
 const clientA=(await one("INSERT INTO public.clients(company_id,name,address) VALUES($1,'Client A','Adresse A') RETURNING id",[ca])).id,clientB=(await one("INSERT INTO public.clients(company_id,name) VALUES($1,'Client B') RETURNING id",[cb])).id;
 const siteA=(await one("INSERT INTO public.chantiers(company_id,client_id,name,estimated_budget_cents) VALUES($1,$2,'A',10000) RETURNING id",[ca,clientA])).id,siteB=(await one("INSERT INTO public.chantiers(company_id,client_id,name) VALUES($1,$2,'B') RETURNING id",[cb,clientB])).id;
 await as(A);const invite=(await one("SELECT public.create_team_invitation('e@example.invalid','E') AS token")).token,inviteF=(await one("SELECT public.create_team_invitation('f@example.invalid','F') AS token")).token;
 await as(B);const inviteG=(await one("SELECT public.create_team_invitation('g@example.invalid','G') AS token")).token;eq((await q('SELECT * FROM public.team_invitations WHERE token=$1',[invite])).length,0,'other company invitation hidden');eq((await one('SELECT public.revoke_team_invitation($1) AS ok',[invite])).ok,false,'other company cannot revoke');
 await root();await assert.rejects(insert(X,'wrong@example.invalid',{team_invite_token:invite}),/Invitation invalide/);count++;
 await assert.rejects(insert(E,'e@example.invalid',{team_invite_token:invite,legal_terms_version:null}),/Acceptation des conditions obligatoire/);count++;
 eq((await one('SELECT consumed_at FROM public.team_invitations WHERE token=$1',[invite])).consumed_at,null,'failed signup leaves invitation unused');
 eq((await q('SELECT * FROM public.legal_acceptances')).length,0,'existing accounts not falsely accepted');
 await insert(E,'e@example.invalid',{team_invite_token:invite});await insert(F,'f@example.invalid',{team_invite_token:inviteF},false);await insert(G,'g@example.invalid',{team_invite_token:inviteG});await assert.rejects(insert(X,'e@example.invalid',{team_invite_token:invite}),/Invitation invalide/);count++;
 eq((await one('SELECT count(*)::int AS n FROM public.companies')).n,2,'no new company for employee');eq((await one('SELECT count(*)::int AS n FROM public.profiles WHERE id=ANY($1::uuid[])',[[E,F,G]])).n,0,'employees cannot acquire legacy profile');
 await as(E);eq((await q('SELECT context FROM public.legal_acceptances')).map(x=>x.context),['signup_employee'],'employee sees own acceptance only');
 await deny("INSERT INTO public.legal_acceptances(user_id,version,context) VALUES($1,'fake','checkout')",[E]);
 eq((await one("SELECT public.record_checkout_legal_acceptance('2026-12-26.1') AS ok")).ok,false,'employee cannot accept checkout');
 await as(A);eq((await q('SELECT * FROM public.legal_acceptances')).length,0,'owner cannot read employee acceptance');
 eq((await one("SELECT public.record_checkout_legal_acceptance('fake') AS ok")).ok,false,'invalid version denied');
 eq((await one("SELECT public.record_checkout_legal_acceptance('2026-12-26.1') AS ok")).ok,true,'checkout proof recorded');
 eq((await q('SELECT context FROM public.legal_acceptances')).map(x=>x.context),['checkout'],'proof read own');
 await as(E);for(let i=0;i<5;i++)eq((await one('SELECT public.reserve_help_ai_request() AS ok')).ok,true,'AI quota available');
 eq((await one('SELECT public.reserve_help_ai_request() AS ok')).ok,false,'sixth AI request denied');
 await deny('SELECT * FROM public.help_ai_daily_usage');
 await as(F);eq((await one('SELECT public.team_employee_company() AS c')).c,null,'unconfirmed employee denied');await root();await q('UPDATE auth.users SET email_confirmed_at=now() WHERE id=$1',[F]);
 const save=async(emp,site,title,start='08:00',end='12:00',existing=null)=>(await one('SELECT public.save_team_assignment($1,$2,$3,$4,$5,$6,$7,$8,$9) AS id',[existing,emp,site,title,'Adresse de travail','Consignes','2027-01-04',start,end])).id;
 await as(A);eq((await q('SELECT name FROM public.clients')).map(r=>r.name),['Client A'],'owner legacy visibility preserved');const job=await save(E,siteA,'Intervention E');const jobF=await save(F,siteA,'Intervention F');
 const revoked=(await one("SELECT public.create_team_invitation('revoked@example.invalid','Revoked') AS token")).token;eq((await one('SELECT public.revoke_team_invitation($1) AS ok',[revoked])).ok,true,'owner revokes invitation');await root();await assert.rejects(insert(X,'revoked@example.invalid',{team_invite_token:revoked}),/Invitation invalide/);count++;await as(A);const expired=(await one("SELECT public.create_team_invitation('expired@example.invalid','Expired') AS token")).token;await root();await q("UPDATE public.team_invitations SET expires_at=now()-interval '1 second' WHERE token=$1",[expired]);await assert.rejects(insert(X,'expired@example.invalid',{team_invite_token:expired}),/Invitation invalide/);count++;await as(A);

 await deny('SELECT public.save_team_assignment(NULL,$1,$2,$3,$4,$5,$6,$7,$8)',[E,siteA,'Overlap','','','2027-01-04','11:00','13:00']);
 await deny('SELECT public.save_team_assignment(NULL,$1,$2,$3,$4,$5,$6,$7,$8)',[G,siteA,'Wrong employee','','','2027-01-04','11:00','13:00']);await deny('SELECT public.save_team_assignment(NULL,$1,$2,$3,$4,$5,$6,$7,$8)',[E,siteB,'Wrong site','','','2027-01-04','14:00','15:00']);
 await as(B);const jobG=await save(G,siteB,'Intervention G');eq((await q('SELECT * FROM public.team_assignments WHERE id=$1',[job])).length,0,'other company assignment hidden');eq((await one('SELECT public.cancel_team_assignment($1) AS ok',[job])).ok,false,'other employer cannot cancel');
 await as(E);eq((await q('SELECT id FROM public.team_assignments')).map(x=>x.id),[job],'only own assignment');for(const table of ['clients','quotes','invoices','chantiers','appointments','billing_subscriptions','document_issuances','profiles','companies'])eq((await q(`SELECT count(*)::int AS n FROM public.${table}`))[0].n,0,table+' denied');
 await deny('UPDATE public.team_assignments SET title=$1 WHERE id=$2',['intrusion',job]);await deny('INSERT INTO public.team_reports(company_id,assignment_id,employee_id,body) VALUES($1,$2,$3,$4)',[ca,job,E,'direct']);await deny("SELECT public.submit_team_report($1,'intrusion',true)",[jobF]);await deny("SELECT public.submit_team_report($1,'intrusion',true)",[jobG]);await deny("SELECT public.create_team_invitation('x@example.invalid','X')");eq((await one("SELECT public.update_team_member($1,'Fake',true) AS ok",[E])).ok,false,'employee cannot change own membership');eq((await one('SELECT public.cancel_team_assignment($1) AS ok',[job])).ok,false,'employee cannot cancel schedule');
 // New private photo storage: test hostile broad policy, wrong paths, rollback and visibility.
 await root();
 const path=ca+'/'+E+'/'+job+'/11111111-1111-4111-8111-111111111111.jpg';
 const path2=ca+'/'+E+'/'+job+'/22222222-2222-4222-8222-222222222222.jpg';
 await q("INSERT INTO storage.objects(bucket_id,name) VALUES('flash-team-photos',$1),('flash-team-photos',$2),('other-bucket','public-test')",[path,path2]);
 eq((await one("SELECT public FROM storage.buckets WHERE id='flash-team-photos'")).public,false,'private bucket');
 await as(E);eq((await q("SELECT name FROM storage.objects")).map(x=>x.name),['public-test'],'restrictive policy overrides broad allow');
 await deny("INSERT INTO storage.objects(bucket_id,name) VALUES('flash-team-photos','forged')",[],/row-level security/);
 await deny("SELECT public.submit_team_report_with_photos($1,'test',true,$2,$3)",[job,[path.replace(E,G)],['apres']],/Photos invalides/);
 await deny("SELECT public.submit_team_report_with_photos($1,'test',true,$2,$3)",[job,[path],['invalide']],/Photos invalides/);
 await deny("SELECT public.submit_team_report_with_photos($1,'test',true,$2,$3)",[job,[path.replace('11111111-1111-4111-8111-111111111111','99999999-9999-4999-8999-999999999999')],['apres']],/Photos invalides/);
 await deny("SELECT public.submit_team_report_with_photos($1,'test',true,$2,$3)",[job,[path,path],['avant','apres']],/unique constraint/);
 eq((await one('SELECT status FROM public.team_assignments WHERE id=$1',[job])).status,'planned','failed photo transaction rolls back status');
 eq((await q('SELECT * FROM public.team_reports')).length,0,'failed photo transaction rolls back report');
 await q("SELECT public.submit_team_report_with_photos($1,'Installation effectuée',true,$2,$3)",[job,[path,path2],['avant','apres']]);
 eq((await q('SELECT category FROM public.team_report_photos ORDER BY position')).map(x=>x.category),['avant','apres'],'employee owns attachments');
 await as(F);eq((await q('SELECT * FROM public.team_report_photos')).length,0,'colleague cannot view');
 await as(B);eq((await q('SELECT * FROM public.team_report_photos')).length,0,'other employer cannot view');
 await as(E);eq((await one('SELECT status FROM public.team_assignments WHERE id=$1',[job])).status,'completed','employee completes only via report');eq((await q('SELECT body FROM public.team_reports')).map(x=>x.body),['Installation effectuée'],'employee own report');
 await as(A);eq((await q('SELECT * FROM public.team_report_photos')).length,2,'owner receives two photos');eq((await q('SELECT body FROM public.team_reports')).map(x=>x.body),['Installation effectuée'],'owner sees report');eq((await one("SELECT public.update_team_member($1,'E',false) AS ok",[E])).ok,true,'owner disables employee');
 await as(E);eq((await one('SELECT public.reserve_help_ai_request() AS ok')).ok,false,'revoked employee AI denied');eq((await q('SELECT * FROM public.team_assignments')).length,0,'revoked access immediately DB');eq((await q('SELECT * FROM public.team_reports')).length,0,'revoked history inaccessible');eq((await q('SELECT * FROM public.team_report_photos')).length,0,'revoked photos inaccessible');await deny("SELECT public.submit_team_report($1,'denied',false)",[job]);
 await as(F);eq((await q('SELECT id FROM public.team_assignments')).map(x=>x.id),[jobF],'third employee isolated');await root();await q("UPDATE public.billing_subscriptions SET status='canceled' WHERE company_id=$1",[ca]);await as(F);eq((await q('SELECT * FROM public.team_assignments')).length,0,'company expiration denies employee');
 await root();await db.exec('SET ROLE service_role');const professionalToken=(await one("SELECT public.create_professional_signup_ticket('new-owner@example.invalid','12345678901234','Nouvelle entreprise') AS token")).token;await root();await insert(X,'new-owner@example.invalid',{professional_signup_ticket:professionalToken});eq((await one('SELECT count(*)::int AS n FROM public.profiles WHERE id=$1',[X])).n,1,'normal professional signup preserved');eq((await one('SELECT count(*)::int AS n FROM public.team_members WHERE user_id=$1',[X])).n,0,'new owner not employee');
 await as(X);eq((await q('SELECT context FROM public.legal_acceptances')).map(x=>x.context),['signup_owner'],'owner signup proof');await db.exec('RESET ROLE; SET ROLE anon');await deny('SELECT * FROM public.legal_acceptances');await deny('SELECT public.reserve_help_ai_request()');await deny('SELECT * FROM public.team_assignments');await deny('SELECT * FROM public.team_report_photos');eq((await q("SELECT name FROM storage.objects")).map(x=>x.name),['public-test'],'anonymous bucket access denied');console.log(`PASS : ${count} contrôles d’isolation FLASH ÉQUIPE sur PostgreSQL isolé.`);
}finally{await db.close();}
