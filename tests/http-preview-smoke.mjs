// Requires npm run build. Local-only Supabase double; no real credentials.
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import assert from "node:assert/strict";
const user={id:"11111111-1111-4111-8111-111111111111",aud:"authenticated",role:"authenticated",email:"test@example.invalid",email_confirmed_at:"2026-01-01T00:00:00Z",app_metadata:{},user_metadata:{},created_at:"2026-01-01T00:00:00Z"};
const company="22222222-2222-4222-8222-222222222222";
const id="33333333-3333-4333-8333-333333333333";
const today=new Date().toISOString().slice(0,10);
let status="canceled", confirmed=true, expired=false, actualUserId=user.id;
const testAdmin=process.env.TEST_ADMIN==="1";
const billing=()=>({status,trial_started_at:new Date(Date.now()-86400000).toISOString(),
  trial_ends_at:new Date(Date.now()+(expired?-1:1)*86400000).toISOString(),
  current_period_end:"2099-02-28T00:00:00Z",cancel_at_period_end:false,canceled_at:"2027-02-01T19:12:00Z",
  stripe_customer_id:"cus_local",stripe_subscription_id:status==="trialing"?null:"sub_local"});
const base={id,company_id:company,client_id:id,created_at:today+"T12:00:00Z"};
const amounts={amount_ht_cents:10000,vat_amount_cents:0,total_amount_cents:10000};
const fixtures={
  companies:[{id:company,name:"Atelier Test",address:"1 rue Test",postal_code:"75000",city:"Paris",phone:"",email:"test@example.invalid",siret:"12345678901234",vat_number:null,legal_information:"EI",logo_data_url:null,signature_data_url:null}],
  clients:[{...base,name:"Client Test",email:"client@example.invalid",phone:null,address:"1 rue Test",notes:null}],
  quotes:[{...base,...amounts,quote_number:"D-TEST-1",status:"draft",follow_up_date:today,notes:null}],
  invoices:[{...base,...amounts,invoice_number:"F-TEST-1",status:"draft",invoice_date:today,due_date:today,notes:null}],
  appointments:[{...base,appointment_date:today,appointment_time:"14:00:00",address:"1 rue Test",status:"scheduled",notes:null}],
  chantiers:[{...base,name:"Chantier Test",description:null,address:null,start_date:today,end_date:null,status:"planned",progress:0,estimated_budget_cents:0,notes:null}],
  document_lines:[{...base,quote_id:id,invoice_id:id,position:0,description:"Prestation test",quantity:1,unit_price_ht_cents:10000,vat_rate_basis_points:0}],
};
let ready=false;
const mock=createServer((req,res)=>{
  const url=new URL(req.url,"http://localhost");
  const path=url.pathname;
  res.setHeader("Content-Type","application/json");
  if(path==="/rest/v1/rpc/save_document_with_lines" && req.method==="POST"){
    let body="";req.on("data",chunk=>body+=chunk);req.on("end",()=>{
      const payload=JSON.parse(body);
      if(!["invoice","quote"].includes(payload.p_kind)||payload.p_document.id!==id||!payload.p_lines?.length){
        res.statusCode=400;res.end(JSON.stringify({code:"P0001",message:"Unexpected test payload"}));return;
      }
      fixtures.document_lines=payload.p_lines.map((line,i)=>({...base,quote_id:id,invoice_id:id,...line,position:i}));
      const doc=fixtures[payload.p_kind==="invoice"?"invoices":"quotes"][0];
      doc.amount_ht_cents=payload.p_lines.reduce((sum,l)=>sum+Math.round(Number(l.quantity)*l.unit_price_ht_cents),0);
      doc.vat_amount_cents=payload.p_lines.reduce((sum,l)=>sum+Math.round(Number(l.quantity)*l.unit_price_ht_cents*l.vat_rate_basis_points/10000),0);
      doc.total_amount_cents=doc.amount_ht_cents+doc.vat_amount_cents;
      res.end(JSON.stringify(id));
    });return;
  }
  if(process.env.TEST_TVA_BROWSER==="1" && path==="/rest/v1/rpc/issue_document"){
    res.statusCode=400;res.end(JSON.stringify({code:"P0001",message:"Erreur de test simulée : vérifier les mentions"}));return;
  }
  if(path==="/rest/v1/rpc/professional_signup_ready"){res.end(JSON.stringify(ready));return;}
  const table=path.split("/").at(-1);
  let values=path==="/auth/v1/user"?{...user,id:actualUserId,email_confirmed_at:confirmed?user.email_confirmed_at:null}:table==="profiles"?[{id:user.id,company_id:company}]:table==="billing_subscriptions"?[billing()]:table==="billing_settings"?[{trial_days:14}]:(fixtures[table]??[]);
  if(Array.isArray(values)) {
    const idFilter=url.searchParams.get("id"), statusFilter=url.searchParams.get("status");
    if(idFilter?.startsWith("eq.")) values=values.filter(x=>x.id===idFilter.slice(3));
    if(statusFilter?.startsWith("eq.")) values=values.filter(x=>x.status===statusFilter.slice(3));
  }
  if(req.method==="HEAD"){
    res.setHeader("Content-Range", "0-"+Math.max(0,values.length-1)+"/"+values.length);
    res.end();return;
  }
  res.end(JSON.stringify(values));
});
await new Promise(r=>mock.listen(3984,"127.0.0.1",r));
const env={...process.env,NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:3984",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_fake_test_key_123",NEXT_TELEMETRY_DISABLED:"1",DASH_FLASH_ADMIN_USER_ID:testAdmin?user.id:"",SUPABASE_SERVICE_ROLE_KEY:testAdmin?"fake-local-service-key":""};
const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","3985"],{env,stdio:"ignore"});
const encode=x=>Buffer.from(JSON.stringify(x)).toString("base64url");
const token=encode({alg:"HS256",typ:"JWT"})+"."+encode({sub:user.id,role:"authenticated",exp:Math.floor(Date.now()/1000)+3600})+".fake";
const session={access_token:token,refresh_token:"fake-local-refresh",expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:"bearer",user};
const cookie="sb-127-auth-token=base64-"+encode(session);
const get=async(path,auth=true)=>{
  const r=await fetch("http://127.0.0.1:3985"+path,{redirect:"manual",headers:auth?{Cookie:cookie}:{}});
  return {status:r.status,location:r.headers.get("location")||"",cacheControl:r.headers.get("cache-control")||"",robots:r.headers.get("x-robots-tag")||"",frameOptions:r.headers.get("x-frame-options")||"",referrerPolicy:r.headers.get("referrer-policy")||"",text:await r.text()};
};
try{
  for(let i=0;i<30;i++){try{await get("/connexion",false);break;}catch{await new Promise(r=>setTimeout(r,200));}}
  const landing=await get("/decouvrir",false);
  assert.equal(landing.status,200);
  assert.match(landing.text,/Vos devis et factures/);
  assert.match(landing.text,/14 jours d’essai gratuit/);
  assert.match(landing.text,/19,90 €/);
  assert.match(landing.text,/https:\/\/dashflash.fr\/decouvrir/);
  assert.match(landing.text,/href="\/connexion#inscription"/);
  assert.doesNotMatch(landing.robots,/noindex/);
  const robots=await get("/robots.txt",false);
  assert.equal(robots.status,200);
  assert.match(robots.text,/Sitemap: https:\/\/dashflash.fr\/sitemap.xml/);
  const sitemap=await get("/sitemap.xml",false);
  assert.equal(sitemap.status,200);
  assert.match(sitemap.text,/<loc>https:\/\/dashflash.fr\/decouvrir<\/loc>/);
  assert.match(sitemap.text,/<loc>https:\/\/dashflash.fr\/aide<\/loc>/);
  assert.doesNotMatch(sitemap.text,/<loc>[^<]*\/(?:connexion|entreprise|clients|devis|pdf|administration)<\/loc>/);
  const og=await fetch("http://127.0.0.1:3985/decouvrir/opengraph-image");
  assert.equal(og.status,200);
  assert.match(og.headers.get("content-type"),/image\/png/);
  console.log("Vitrine publique, sitemap, robots, aperçu de partage : OK");
  const login=await get("/connexion",false);
  assert.match(login.text,/id="inscription"/);
  assert.match(login.text,/name="robots" content="noindex/);
  if(testAdmin){
    const missing=await get("/api/inscription-status",false);
    assert.equal(missing.status,503);assert.equal(JSON.parse(missing.text).professional_signup_ready,false);
    ready=true;const enabled=await get("/api/inscription-status",false);
    assert.equal(enabled.status,200);assert.equal(JSON.parse(enabled.text).professional_signup_ready,true);
  }
  assert.match(login.text,/Je crée ce compte dans le cadre de mon activité professionnelle/);
  assert.match(login.text,/Numéro SIRET/);
  assert.match(login.text,/https:\/\/wa.me\/33752972346/);
  assert.match(login.text,/Mot de passe oublié/);
  assert.match(login.text,/Renvoyer l’e-mail de confirmation/);
  for (const [path, label] of [["/mot-de-passe-oublie","Envoyer le lien"],["/confirmer-email","Renvoyer le lien"],["/confirmer-email?token_hash="+"fake-token-hash".repeat(4),"Confirmer mon adresse e-mail"]]){
    const page=await get(path,false);
    assert.equal(page.status,200,path);
    assert.ok(page.text.includes(label),path);
    assert.match(page.cacheControl,/no-store/,path);
    assert.equal(page.referrerPolicy,"no-referrer",path);
  }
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
  const adminAnonymous=await get("/administration",false);
  assert.match(adminAnonymous.location,/\/connexion/);
  const adminDenied=await get("/administration");
  if(testAdmin){
    assert.equal(adminDenied.status,200);
    assert.match(adminDenied.text,/Espaces enregistrés/);
    actualUserId="44444444-4444-4444-8444-444444444444";
    const other=await get("/administration");
    assert.ok(other.status===404 || other.text.includes("NEXT_HTTP_ERROR_FALLBACK;404"),"other confirmed user denied");
    actualUserId=user.id;
    console.log("Administration autorisée pour le propriétaire et refusée pour un autre compte");
  }else{
    assert.ok(adminDenied.status===404 || adminDenied.text.includes("NEXT_HTTP_ERROR_FALLBACK;404"),"administration disabled by default");
    console.log("Administration désactivée sans identifiant configuré");
  }
  const billingPage=await get("/abonnement");
  assert.match(billingPage.text,/Je souscris dans le cadre de mon activité professionnelle/);
  assert.equal(billingPage.status,200);assert.match(billingPage.text,/Résilié/);assert.match(billingPage.text,/Aucun prochain renouvellement/);assert.match(billingPage.text,/https:\/\/wa.me\/33752972346/);
  const paths=["/","/agenda","/agenda/nouveau","/agenda/"+id+"/modifier","/argent","/argent/nouveau","/argent/"+id,"/chantiers","/chantiers/nouveau","/chantiers/"+id,"/clients","/clients/nouveau","/clients/"+id,"/clients/"+id+"/modifier","/devis","/devis/nouveau","/devis/"+id,"/entreprise","/pdf/devis/"+id,"/pdf/factures/"+id];
  for(const path of paths){
    const anonymous=await get(path,false);
    assert.match(anonymous.location,path==="/"?/\/decouvrir/:/\/connexion/,path+" anonymous");
    const canceled=await get(path);
    assert.match(canceled.location+" "+canceled.text,/\/abonnement\?erreur=acces/,path+" canceled");
  }
  console.log("20 routes métier : refus visiteurs et abonnements résiliés");
  status="trialing";expired=true;
  for(const path of paths){
    const r=await get(path);
    assert.match(r.location+" "+r.text,/\/abonnement\?erreur=acces/,path+" expired");
  }
  console.log("20 routes métier : refus essai expiré");
  expired=false;
  for(const path of paths){
    const r=await get(path);
    assert.equal(r.status,200,path);
    assert.match(r.cacheControl,/no-store/,path);
    assert.match(r.robots,/noindex/,path);
    assert.doesNotMatch(r.location,/abonnement/,path);
    assert.doesNotMatch(r.text,/Application error: a server-side exception/,path);
  }
  console.log("20 routes métier : affichage avec essai actif et données fictives");
  const addressPost=async(auth,q)=>fetch("http://127.0.0.1:3985/api/adresses",{method:"POST",headers:{"Content-Type":"application/json",...(auth?{Cookie:cookie}:{})},body:JSON.stringify({q}),redirect:"manual"});
  assert.equal((await addressPost(false,"test")).status,401);
  status="canceled";assert.equal((await addressPost(true,"test")).status,403);
  status="trialing";const emptyAddress=await addressPost(true,"a");
  assert.equal(emptyAddress.status,200);assert.deepEqual(await emptyAddress.json(),{suggestions:[]});
  assert.match(emptyAddress.headers.get("cache-control"),/no-store/);
  if(process.env.TEST_LIVE_ADDRESS==="1"){
    const response=await addressPost(true,"10 rue Royale Annecy");
    assert.equal(response.status,200);const payload=await response.json();
    assert.ok(payload.suggestions.some(item=>item.postalCode==="74000"&&item.city==="Annecy"),"actual public IGN API");
    console.log("API IGN réelle : recherche publique Annecy réussie via route authentifiée.");
  }

  for(const path of ["/clients/nouveau","/agenda/nouveau","/chantiers/nouveau","/entreprise"]){
    const r=await get(path);assert.match(r.text,/Suggestions IGN/,path);
  }
  for(const [path,kind] of [["devis","quote"],["factures","invoice"]]){
    fixtures.document_issuances=[{id,issued_at:"2026-12-19T23:10:00Z",snapshot:{version:1,kind,number:"DF-TEST",issue_date:"2026-12-20",company:fixtures.companies[0],client:fixtures.clients[0],details:{tax_regime:"franchise",buyer_type:"individual",operation:"services",performance_address:"1 rue Test",payment_terms:"Virement",valid_until:"2027-01-03",performance_date:"2026-12-20"},lines:[{...fixtures.document_lines[0],unit:"pièce"}],amount_ht_cents:10000,vat_amount_cents:0,total_amount_cents:10000,notes:null,due_date:"2027-01-03"}}];
    const r=await get("/pdf/"+path+"/"+id);assert.equal(r.status,200);assert.match(r.text,/20 déc\. 2026[^<]*00:10/,path);assert.doesNotMatch(r.text,/Application error: a server-side exception/);
  }
  delete fixtures.document_issuances;
  // Submit actual server-rendered forms (native, without client JS) through Next's server actions.
  // The fake RPC stores the submitted lines so a second page load proves persisted VAT.
  const unescapeHtml=value=>value.replaceAll("&quot;",'"').replaceAll("&#x27;","'").replaceAll("&amp;","&").replaceAll("&lt;","<").replaceAll("&gt;",">");
  for(const [path,kind,ref] of [["argent","invoice","invoice_number"],["devis","quote","quote_number"]]){
    fixtures.document_lines[0].vat_rate_basis_points=2000;
    const doc=fixtures[kind==="invoice"?"invoices":"quotes"][0];doc.vat_amount_cents=2000;doc.total_amount_cents=12000;
    const page=await get("/"+path+"/"+id);
    const form=[...page.text.matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/g)].map(m=>m[0]).find(f=>f.includes('name="'+ref+'"'));
    assert.ok(form,"native draft form "+path);
    const data=new FormData();
    for(const input of form.matchAll(/<input\b[^>]*>/g)){
      const name=input[0].match(/\bname="([^"]+)"/)?.[1];
      if(!name)continue;
      const val=input[0].match(/\bvalue="([^"]*)"/)?.[1]??"";
      data.set(unescapeHtml(name),unescapeHtml(val));
    }
    data.set("client_id",id);data.set("status","draft");data.set("notes","");data.set("line_vat_rate_0","0");
    const result=await fetch("http://127.0.0.1:3985/"+path+"/"+id,{method:"POST",headers:{Cookie:cookie,Origin:"http://127.0.0.1:3985"},body:data,redirect:"manual"});
    assert.equal(result.status,303,path+" native server action");
    assert.match(result.headers.get("location")??"",/enregistre=1/,path);
    assert.equal(fixtures.document_lines[0].vat_rate_basis_points,0,path+" stored VAT");
    assert.equal(doc.vat_amount_cents,0,path+" recalculated amount");
    const saved=await get("/"+path+"/"+id+"?enregistre=1");
    assert.match(saved.text,/Dernier enregistrement réussi/,path);
    assert.match(saved.text,/name="line_vat_rate_0" value="0"/,path);
  }
  console.log("Devis et facture : enregistrement réel des brouillons via actions Next.js, taux et montants 0 % relus en base fictive.");

  console.log("API adresse protégée et suggestions sur 4 formulaires ; date/heure Paris des deux PDF définitifs.");
  status="active";
  const active=await get("/clients/nouveau");
  assert.equal(active.status,200);assert.match(active.cacheControl,/no-store/);assert.match(active.text,/Nouveau client/);assert.doesNotMatch(active.location,/abonnement/);
  confirmed=false;
  const unconfirmed=await get("/clients/nouveau");
  assert.match(unconfirmed.location,/connexion/);
  confirmed=true;
  const previousName=fixtures.companies[0].name;
  fixtures.companies[0].name="[NON-DIFFUSIBLE]";
  fixtures.companies[0].siret_verified_at="2026-01-01T00:00:00Z";
  fixtures.companies[0].siret_legal_name="[NON-DIFFUSIBLE]";
  const privateCompany=await get("/entreprise");
  assert.equal(privateCompany.status,200);
  assert.match(privateCompany.text,/Le nom officiel n’est pas diffusé/);
  assert.match(privateCompany.text,/Compléter Mon entreprise/);
  fixtures.companies[0].name=previousName;
  confirmed=false;
  console.log("Réactivation : formulaire de création client OK ; compte non confirmé refusé");
  if (process.env.TEST_TVA_BROWSER==="1") {
    confirmed=true;
    fixtures.document_lines[0].vat_rate_basis_points=2000;
    for(const doc of [fixtures.invoices[0],fixtures.quotes[0]]){doc.vat_amount_cents=2000;doc.total_amount_cents=12000;}
    const child=spawn("python3",["tests/document-tax-browser.py"],{env:{...process.env,TEST_COOKIE:cookie.split("=")[1],TEST_ID:id},stdio:"inherit"});
    const result=await new Promise((resolve,reject)=>{child.on("exit",resolve);child.on("error",reject);});
    assert.equal(result,0,"browser VAT workflow");
  }
  if (process.env.PLAYWRIGHT_MODULE) {
    confirmed=true;
    const {chromium}=await import(process.env.PLAYWRIGHT_MODULE);
    const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox"]});
    try{
      const ctx=await browser.newContext();
      await ctx.addCookies([{name:"sb-127-auth-token",value:"base64-"+encode(session),url:"http://127.0.0.1:3985"}]);
      const page=await ctx.newPage();
      for(const width of [320,360,390,768,1280]){
        await page.setViewportSize({width,height:800});
        await page.goto("http://127.0.0.1:3985/",{waitUntil:"networkidle"});
        await page.getByRole("navigation",{name:"Navigation principale"}).waitFor();
        const layout=await page.evaluate(()=>{
          const rects=Array.from(document.querySelectorAll('nav[aria-label="Navigation principale"] a')).map(el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};});
          return {width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,rects};
        });
        assert.equal(layout.rects.length,7,"navigation labels "+width);
        assert.ok(layout.scrollWidth<=layout.width+1,"horizontal overflow "+width+" "+JSON.stringify(layout));
        for(const [i,a] of layout.rects.entries()){
          assert.ok(a.x>=-1&&a.x+a.width<=width+1,"navigation visible "+width);
          for(const b of layout.rects.slice(i+1)){
            const overlap=Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)>1&&Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y)>1;
            assert.equal(overlap,false,"overlapping navigation links "+width);
          }
        }
        await page.goto("http://127.0.0.1:3985/connexion",{waitUntil:"networkidle"});
        await page.getByRole("heading",{name:"Connexion",exact:true}).waitFor();
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),"login overflow "+width);
      }
      console.log("Chromium : connexion + tableau de bord, 5 tailles (320 à 1280 px), aucun chevauchement ni débordement horizontal");
    }finally{await browser.close();}
  }
  console.log("PASS: real built Next.js HTTP routes, mock Supabase authentication/billing and data");
} finally{server.kill();mock.close();}
