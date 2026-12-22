// Run with PGLITE_MODULE=/absolute/path/to/@electric-sql/pglite/dist/index.js node tests/subscription-rls.mjs
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
const { PGlite } = await import(process.env.PGLITE_MODULE || '@electric-sql/pglite');
const db = new PGlite();
const a = '11111111-1111-4111-8111-111111111111';
const b = '22222222-2222-4222-8222-222222222222';
const tables = ['clients','quotes','invoices','payments','alerts','appointments','document_lines','chantiers','chantier_tasks'];
let checks=0;
function check(value, expected, label) { assert.equal(value,expected,label); checks++; }
try {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY, raw_user_meta_data jsonb);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    GRANT USAGE ON SCHEMA public,auth TO authenticated,anon,service_role;`);
  const dir = new URL('../supabase/migrations/', import.meta.url);
  const files=(await readdir(dir)).filter(f=>f.endsWith('.sql') && f < '20261222160000_flash_equipe.sql').sort();
  const verification=files.pop();
  assert.match(verification,/professional_siret/);
  for (const file of files) { await db.exec(await readFile(new URL(file,dir),'utf8')); console.log('Migration OK:',file); }
  // Apply new migration twice to validate safe reruns.
  await db.exec(await readFile(new URL(files.at(-1),dir),'utf8'));
  await db.query("INSERT INTO auth.users VALUES ($1,'{\"company_name\":\"Entreprise A\"}'),($2,'{\"company_name\":\"Entreprise B\"}')",[a,b]);
  await db.exec("ALTER TABLE auth.users ADD COLUMN email text, ADD COLUMN email_confirmed_at timestamptz");
  await db.exec(await readFile(new URL(verification,dir),'utf8'));
  await db.exec(await readFile(new URL(verification,dir),'utf8'));
  const {rows:[{company_id:ca}]} = await db.query("SELECT company_id FROM public.profiles WHERE id=$1",[a]);
  const {rows:[{company_id:cb}]} = await db.query("SELECT company_id FROM public.profiles WHERE id=$1",[b]);
  check((await db.query("SELECT trial_days FROM public.billing_settings")).rows[0].trial_days,14,"trial days");
  check((await db.query("SELECT (trial_ends_at - trial_started_at) = interval '14 days' AS ok FROM public.billing_subscriptions WHERE company_id=$1",[ca])).rows[0].ok,true,"exact initial trial");
  await db.query("INSERT INTO public.clients(company_id,name) VALUES ($1,'Client A'),($2,'Client B')",[ca,cb]);
  async function role() { await db.exec("SET ROLE authenticated"); await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[a]); }
  async function admin() { await db.exec("RESET ROLE"); }
  async function allowed(expected) { check((await db.query("SELECT public.dash_flash_has_access() AS ok")).rows[0].ok,expected,"SQL access"); }
  async function countClients(expected) { check((await db.query("SELECT count(*)::int AS n FROM public.clients")).rows[0].n,expected,"RLS read"); }
  await role(); await allowed(true); await countClients(1); await admin();
  for (const [status,trial,period,expected] of [
    ['trialing','now()+interval \'1 day\'','NULL',true],
    ['trialing','now()-interval \'1 second\'','now()+interval \'1 day\'',false],
    ['active','NULL','now()+interval \'1 day\'',true],
    ['active','NULL','NULL',false],
    ['active','NULL','now()-interval \'1 second\'',false],
    ...['canceled','past_due','unpaid','paused','incomplete'].map(s=>[s,'now()+interval \'1 day\'','now()+interval \'1 day\'',false])
  ]) {
    await db.query(`UPDATE public.billing_subscriptions SET status=$1,trial_ends_at=${trial},current_period_end=${period} WHERE company_id=$2`,[status,ca]);
    await role(); await allowed(expected); await countClients(expected?1:0);
    if(!expected) {
      // The SECURITY DEFINER RPC must deny before input validation.
      await assert.rejects(db.query("SELECT public.save_document_with_lines('quote','{}',true,'[]')"),/Abonnement requis/); checks++;
      await assert.rejects(db.query("INSERT INTO public.clients(company_id,name) VALUES ($1,'Denied')",[ca]),/row-level security/); checks++;
      check((await db.query("UPDATE public.clients SET name='Denied' RETURNING id")).rows.length,0,"update restricted");
      check((await db.query("DELETE FROM public.clients RETURNING id")).rows.length,0,"delete restricted");
      check((await db.query("SELECT count(*)::int AS n FROM public.billing_subscriptions")).rows[0].n,1,"billing accessible");
      check((await db.query("SELECT count(*)::int AS n FROM public.companies")).rows[0].n,1,"company readable for billing");
      check((await db.query("UPDATE public.companies SET name='Denied' RETURNING id")).rows.length,0,"company update restricted");
    }
    await admin();
  }
  check((await db.query("SELECT count(*)::int AS n FROM pg_policies WHERE policyname='dash_flash_subscription_access' AND permissive='RESTRICTIVE'")).rows[0].n,tables.length,"all business tables protected");
  await db.exec("SET ROLE service_role"); await db.query("UPDATE public.billing_subscriptions SET status='active',current_period_end=now()+interval '1 day' WHERE company_id=$1",[ca]); await admin();
  await role(); await allowed(true); await countClients(1);
  // Real quote creation against the existing function, after reactivation.
  const {rows:[client]} = await db.query("SELECT id FROM public.clients");
  const document = {client_id:client.id,quote_number:'TEST-1',status:'draft'};
  const lines=[{description:'Test',quantity:1,unit_price_ht_cents:1000,vat_rate_basis_points:2000}];
  const saved=await db.query("SELECT public.save_document_with_lines('quote',$1::jsonb,true,$2::jsonb) AS id",[JSON.stringify(document),JSON.stringify(lines)]);
  assert.ok(saved.rows[0].id); checks++;
  await admin(); check((await db.query("SELECT count(*)::int AS n FROM public.clients")).rows[0].n,2,"data preserved");
  console.log(`PASS: ${checks} SQL assertions (isolated PostgreSQL/WASM)`);
} finally { await db.close(); }
