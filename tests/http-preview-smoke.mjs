// Requires npm run build. Local-only Supabase double; no real credentials.
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import assert from "node:assert/strict";
const user={id:"11111111-1111-4111-8111-111111111111",aud:"authenticated",role:"authenticated",email:"test@example.invalid",email_confirmed_at:"2026-01-01T00:00:00Z",app_metadata:{},user_metadata:{},created_at:"2026-01-01T00:00:00Z"};
const company="22222222-2222-4222-8222-222222222222";
let status="canceled";
const billing=()=>({status,trial_started_at:"2026-12-16T00:00:00Z",trial_ends_at:"2026-12-30T00:00:00Z",current_period_end:"2099-02-28T00:00:00Z",cancel_at_period_end:false,canceled_at:"2027-02-01T19:12:00Z",stripe_customer_id:"cus_local",stripe_subscription_id:"sub_local"});
const mock=createServer((req,res)=>{
  const path=new URL(req.url,"http://localhost").pathname;
  res.setHeader("Content-Type","application/json");
  const values=path==="/auth/v1/user"?user:path.endsWith("/profiles")?[{company_id:company}]:path.endsWith("/billing_subscriptions")?[billing()]:path.endsWith("/billing_settings")?[{trial_days:14}]:[];
  res.end(JSON.stringify(values));
});
await new Promise(r=>mock.listen(3984,"127.0.0.1",r));
const env={...process.env,NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:3984",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_fake_test_key_123",NEXT_TELEMETRY_DISABLED:"1"};
const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","3985"],{env,stdio:"ignore"});
const encode=x=>Buffer.from(JSON.stringify(x)).toString("base64url");
const token=encode({alg:"HS256",typ:"JWT"})+"."+encode({sub:user.id,role:"authenticated",exp:Math.floor(Date.now()/1000)+3600})+".fake";
const session={access_token:token,refresh_token:"fake-local-refresh",expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:"bearer",user};
const cookie="sb-127-auth-token=base64-"+encode(session);
const get=async(path,auth=true)=>{
  const r=await fetch("http://127.0.0.1:3985"+path,{redirect:"manual",headers:auth?{Cookie:cookie}:{}});
  return {status:r.status,location:r.headers.get("location")||"",cacheControl:r.headers.get("cache-control")||"",frameOptions:r.headers.get("x-frame-options")||"",text:await r.text()};
};
try{
  for(let i=0;i<30;i++){try{await get("/connexion",false);break;}catch{await new Promise(r=>setTimeout(r,200));}}
  const login=await get("/connexion",false);
  assert.match(login.text,/https:\/\/wa.me\/33752972346/);
  const help=await get("/aide",false);
  assert.equal(help.status,200);
  assert.match(help.text,/Comment utiliser Dash Flash/);
  assert.match(help.text,/dash-flash-demonstration.mp4/);
  assert.match(help.text,/https:\/\/wa.me\/33752972346/);
  const video=await fetch("http://127.0.0.1:3985/tutoriel/dash-flash-demonstration.mp4",{method:"HEAD"});
  assert.equal(video.status,200);
  assert.match(video.headers.get("content-type")||"",/video\/mp4/);
  console.log("Guide public, lien WhatsApp et vidéo MP4 : OK");
  const unauth=await get("/devis/nouveau",false);
  assert.match(unauth.location,/\/connexion/);
  assert.match(unauth.cacheControl,/no-store/);
  assert.equal(unauth.frameOptions,"DENY");
  const billingPage=await get("/abonnement");
  assert.equal(billingPage.status,200);assert.match(billingPage.text,/Résilié/);assert.match(billingPage.text,/Aucun prochain renouvellement/);assert.match(billingPage.text,/https:\/\/wa.me\/33752972346/);
  for(const path of ["/","/devis","/devis/nouveau","/clients","/clients/nouveau","/argent","/agenda","/chantiers","/entreprise","/pdf/devis/123","/pdf/factures/123"]){
    const r=await get(path);
    assert.match(r.location+" "+r.text,/\/abonnement\?erreur=acces/,path);
    console.log("Résiliation : redirection OK",path);
  }
  status="active";
  const active=await get("/clients/nouveau");
  assert.equal(active.status,200);assert.match(active.cacheControl,/no-store/);assert.match(active.text,/Nouveau client/);assert.doesNotMatch(active.location,/abonnement/);
  console.log("Réactivation : formulaire de création client OK");
  console.log("PASS: real built Next.js HTTP routes, mock Supabase authentication/billing and data");
} finally{server.kill();mock.close();}
