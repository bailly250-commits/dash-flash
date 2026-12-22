import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
const {PGlite}=await import(process.env.PGLITE_MODULE || '@electric-sql/pglite');
const db=new PGlite(),a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222';
const q=async(sql,args=[]) => (await db.query(sql,args)).rows;
const one=async(sql,args=[]) => (await q(sql,args))[0];
let n=0;
function check(value,expected,label){assert.deepEqual(value,expected,label);n++;}
async function deny(sql,args=[]){await assert.rejects(q(sql,args),/permission denied|row-level security|introuvable|Document not found/);n++;}
async function as(id){await db.exec('SET ROLE authenticated');await q("SELECT set_config('request.jwt.claim.sub',$1,false)",[id]);}
try {
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
 CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY,raw_user_meta_data jsonb);
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 GRANT USAGE ON SCHEMA public,auth TO authenticated,anon,service_role;`);
 const dir=new URL('../supabase/migrations/',import.meta.url);
 const files=(await readdir(dir)).filter(f=>f.endsWith('.sql') && f < '20261222160000_flash_equipe.sql').sort();
 const verification=files.pop();assert.match(verification,/professional_siret/);
 for(const f of files) await db.exec(await readFile(new URL(f,dir),'utf8'));
 await q("INSERT INTO auth.users VALUES($1,$2::jsonb),($3,$4::jsonb)",[a,JSON.stringify({company_name:"Entreprise A"}),b,JSON.stringify({company_name:"Entreprise B"})]);
 await db.exec("ALTER TABLE auth.users ADD COLUMN email text, ADD COLUMN email_confirmed_at timestamptz");
 await db.exec(await readFile(new URL(verification,dir),'utf8'));
 const tables=(await q("SELECT tablename,rowsecurity FROM pg_tables WHERE schemaname='public' ORDER BY tablename"));
 for(const t of tables) check(t.rowsecurity,true,t.tablename+' RLS enabled');
 const ca=(await one("SELECT company_id FROM public.profiles WHERE id=$1",[a])).company_id;
 const cb=(await one("SELECT company_id FROM public.profiles WHERE id=$1",[b])).company_id;
 const make=async(company,userId)=>{
    await q("UPDATE public.companies SET address='10 rue du Test',postal_code='75000',city='Paris',siret='12345678901234' WHERE id=$1",[company]);
    const client=(await one("INSERT INTO public.clients(company_id,name,address) VALUES($1,'Test','10 rue Test') RETURNING id",[company])).id;
    const quote=(await one("INSERT INTO public.quotes(company_id,client_id,quote_number,amount_ht_cents,vat_amount_cents,total_amount_cents) VALUES($1,$2,'DEV',100,0,100) RETURNING id",[company,client])).id;
    const invoice=(await one("INSERT INTO public.invoices(company_id,client_id,invoice_number,amount_ht_cents,vat_amount_cents,total_amount_cents,invoice_date,due_date) VALUES($1,$2,'DRAFT',100,0,100,current_date,current_date+30) RETURNING id",[company,client])).id;
    const line=(await one("INSERT INTO public.document_lines(company_id,invoice_id,position,description,quantity,unit_price_ht_cents,vat_rate_basis_points) VALUES($1,$2,0,'Test',1,100,0) RETURNING id",[company,invoice])).id;
    const today=(await one("SELECT (now() AT TIME ZONE 'Europe/Paris')::date::text AS day")).day;
    await as(userId);
    await q("SELECT public.issue_document('invoice',$1,$2::jsonb)",[invoice,JSON.stringify({issuer_identity:"Jean Test EI",buyer_type:"individual",tax_regime:"franchise",operation:"services",performance_address:"Paris",payment_terms:"Virement",performance_date:today,confirmed:true,series_confirmed:true,units:{[line]:"pièce"}})]);
    await db.exec("RESET ROLE");
    await q("INSERT INTO public.payments(company_id,invoice_id,amount_cents) VALUES($1,$2,10)",[company,invoice]);
    await q("INSERT INTO public.alerts(company_id,kind,quote_id,due_on) VALUES($1,'quote_follow_up',$2,current_date)",[company,quote]);
    await q("INSERT INTO public.appointments(company_id,client_id,appointment_date,appointment_time) VALUES($1,$2,current_date,'12:00')",[company,client]);
    const chantier=(await one("INSERT INTO public.chantiers(company_id,client_id,name) VALUES($1,$2,'Projet test') RETURNING id",[company,client])).id;
    await q("INSERT INTO public.chantier_tasks(company_id,chantier_id,title) VALUES($1,$2,'Tâche test')",[company,chantier]);
    return {client,quote,invoice,chantier};
 };
 const own=await make(ca,a),other=await make(cb,b);
 await q("INSERT INTO public.stripe_webhook_events(id,event_type) VALUES('evt_local','fixture')");
 const tablesByCompany=['clients','quotes','invoices','document_lines','payments','alerts','appointments','chantiers','chantier_tasks','billing_subscriptions','document_issuances'];
 for(const [id,mine,theirs,otherProfile] of [[a,ca,cb,b],[b,cb,ca,a]]){
   await as(id);
   for(const table of tablesByCompany){
     check((await one(`SELECT count(*)::int AS c FROM public.${table} WHERE company_id=$1`,[theirs])).c,0,table+' isolation');
     check((await one(`SELECT count(*)::int AS c FROM public.${table} WHERE company_id=$1`,[mine])).c,1,table+' own allowed');
   }
   check((await one("SELECT count(*)::int AS c FROM public.companies WHERE id=$1",[theirs])).c,0,'company isolation');
   check((await one("SELECT count(*)::int AS c FROM public.profiles WHERE id=$1",[otherProfile])).c,0,'profile isolation');
   check((await q("UPDATE public.companies SET name='Intrusion' WHERE id=$1 RETURNING id",[theirs])).length,0,'company update denied');
   check((await q("UPDATE public.clients SET name='Intrusion' WHERE company_id=$1 RETURNING id",[theirs])).length,0,'client update denied');
   check((await q("DELETE FROM public.clients WHERE company_id=$1 RETURNING id",[theirs])).length,0,'client delete denied');
   await deny("INSERT INTO public.clients(company_id,name) VALUES($1,'Intrusion')",[theirs]);
   await deny("UPDATE public.profiles SET company_id=$1 WHERE id=$2",[theirs,id]);
   await deny("UPDATE public.billing_subscriptions SET status='active' WHERE company_id=$1",[mine]);
   await deny("SELECT * FROM public.stripe_webhook_events");
   await deny("INSERT INTO public.document_issuances(company_id,number,issued_at,snapshot) VALUES($1,'fake',now(),'{}')",[mine]);
   await db.exec('RESET ROLE');
 }
 await as(a);
 await deny("INSERT INTO public.appointments(company_id,client_id,appointment_date,appointment_time) VALUES($1,$2,current_date,'10:00')",[cb,other.client]);
 await deny("INSERT INTO public.chantiers(company_id,client_id,name) VALUES($1,$2,'Intrusion')",[cb,other.client]);
 await deny("INSERT INTO public.payments(company_id,invoice_id,amount_cents) VALUES($1,$2,10)",[cb,other.invoice]);
 await deny("INSERT INTO public.chantier_tasks(company_id,chantier_id,title) VALUES($1,$2,'Intrusion')",[cb,other.chantier]);
 await deny("SELECT public.save_document_with_lines('quote',$1::jsonb,true,$2::jsonb)",[JSON.stringify({id:other.quote,quote_number:'FORGED',client_id:own.client,status:'draft'}),JSON.stringify([{description:'Test',quantity:1,unit_price_ht_cents:100,vat_rate_basis_points:0}])]);
 await db.exec('RESET ROLE; SET ROLE anon');
 for(const t of tables) await deny(`SELECT * FROM public.${t.tablename} LIMIT 1`);
 await deny("SELECT public.issue_document('invoice',$1,'{}')",[other.invoice]);
 await deny("SELECT public.current_company_id()");
 await db.exec('RESET ROLE');
 check((await one("SELECT count(*)::int AS c FROM public.clients")).c,2,'no unauthorized data changes');
 console.log('PASS:',n,'anonymous and cross-tenant security assertions');
}finally{await db.close()}
