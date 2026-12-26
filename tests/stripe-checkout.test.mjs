import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
import * as legal from "../src/lib/legal.ts";
import * as stripeMode from "../src/lib/stripe-mode.ts";
import * as checkoutTrial from "../src/lib/checkout-trial.ts";

test("checkout only creates a session for an authorized company and verified price in the correct Stripe mode", async () => {
  const keys = ["STRIPE_SECRET_KEY","STRIPE_PRICE_ID","VERCEL_ENV","APP_URL","VERCEL_URL"];
  const previous = Object.fromEntries(keys.map(k => [k,process.env[k]]));
  const previousFetch = globalThis.fetch;
  const require = createRequire(import.meta.url);
  const Module = require("node:module");
  const filename = new URL("../src/app/actions/billing.ts",import.meta.url).pathname;
  const mod = new Module(filename);
  mod.filename = filename;
  mod.paths = Module._nodeModulePaths(new URL("..",import.meta.url).pathname);
  let profile = { status:"canceled", stripe_customer_id:null, stripe_subscription_id:null };
  const companyId = "11111111-1111-4111-8111-111111111111";
  let acceptanceOk=true;
  const supabase = {
    async rpc(name,args){assert.equal(name,"record_checkout_legal_acceptance");assert.equal(args.p_version,legal.LEGAL_VERSION);return {data:acceptanceOk,error:null};},
    from(table) {
      return {
        select() {return this;},
        eq(key,value) { assert.equal(value,companyId);return this; },
        async maybeSingle() { return {data:table==="companies"?{name:"Fake",email:"test@example.invalid"}:profile,error:null}; }
      };
    },
    auth: { async getUser() {return {data:{user:{email:"test@example.invalid"}}};} }
  };
  const workspace = {supabase,companyId};
  let loggedIn = true;
  const defaultRequire = mod.require.bind(mod);
  mod.require = name => {
    if(name==="@/lib/legal") return {...legal,legalSignupAllowed:()=>true};
    if(name==="@/lib/stripe-mode") return stripeMode;
    if(name==="@/lib/checkout-trial") return checkoutTrial;
    if(name==="@/lib/supabase/workspace") return {getBillingWorkspaceForAction:async()=>loggedIn?workspace:{error:"auth"}};
    if(name==="next/headers") return {headers:async()=>new Headers()};
    if(name==="next/navigation") return {redirect(url){throw new Error("REDIRECT:"+url);}};
    return defaultRequire(name);
  };
  mod._compile(ts.transpileModule(readFileSync(filename,"utf8"),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
  }).outputText,filename);
  const {startCheckoutAction,openBillingPortalAction}=mod.exports;
  Object.assign(process.env,{STRIPE_SECRET_KEY:"rk_live_fake",STRIPE_PRICE_ID:"price_fake",VERCEL_ENV:"production",APP_URL:"https://example.invalid"});
  let price = {id:"price_fake",object:"price",active:true,livemode:true,currency:"eur",unit_amount:1990,type:"recurring",recurring:{interval:"month",interval_count:1,usage_type:"licensed"}};
  let failPrice = false;
  const calls = [];
  globalThis.fetch = async (input,init) => {
    const url = new URL(input);
    assert.equal(url.hostname,"api.stripe.com");
    calls.push(url.pathname);
    assert.equal(init.headers.Authorization,"Bearer "+process.env.STRIPE_SECRET_KEY);
    if(url.pathname==="/v1/prices/price_fake") return Response.json(price,{status:failPrice?403:200});
    if(url.pathname==="/v1/checkout/sessions") {
      assert.equal(init.body.get("locale"),"fr");
      if(profile.status==="trialing" && profile.trial_ends_at && Date.parse(profile.trial_ends_at)>Date.now()) assert.equal(init.body.get("subscription_data[trial_end]"),String(Math.floor(Date.parse(profile.trial_ends_at)/1000)));
      assert.equal(init.body.get("line_items[0][price]"),"price_fake");
      assert.equal(init.body.get("metadata[company_id]"),companyId);
      assert.equal(init.body.get("mode"),"subscription");
      assert.equal(init.body.get("metadata[professional_use]"),"true");
      assert.equal(init.body.get("subscription_data[metadata][professional_use]"),"true");
      return Response.json({url:"https://checkout.stripe.com/fake"});
    }
    if(url.pathname==="/v1/billing_portal/sessions") return Response.json({url:"https://billing.stripe.com/fake"});
    throw new Error("Unmocked route");
  };
  const declaration = new FormData();
  declaration.set("professional_use", "yes");
  try {
    await assert.rejects(startCheckoutAction(new FormData()),/REDIRECT:\/abonnement\?erreur=professionnel/);
    assert.deepEqual(calls,[]);
    await assert.rejects(startCheckoutAction(declaration),/erreur=conditions/);
    declaration.set("legal_terms","yes");declaration.set("legal_privacy","yes");
    acceptanceOk=false;await assert.rejects(startCheckoutAction(declaration),/erreur=conditions/);acceptanceOk=true;
    assert.deepEqual(calls,[]);
    await assert.rejects(startCheckoutAction(declaration),/REDIRECT:https:\/\/checkout.stripe.com\/fake/);
    assert.deepEqual(calls,["/v1/prices/price_fake","/v1/checkout/sessions"]);calls.length=0;
    for(const bad of [{livemode:false},{active:false},{unit_amount:2000},{currency:"usd"},{type:"one_time"}]) {
      const good=price;price={...price,...bad};
      await assert.rejects(startCheckoutAction(declaration),/REDIRECT:\/abonnement\?erreur=configuration/);
      assert.deepEqual(calls,["/v1/prices/price_fake"]);calls.length=0;price=good;
    }
    profile={...profile,status:"trialing",trial_ends_at:new Date(Date.now()+72*3600*1000).toISOString()};
    await assert.rejects(startCheckoutAction(declaration),/REDIRECT:https:\/\/checkout.stripe.com\/fake/);
    assert.deepEqual(calls,["/v1/prices/price_fake","/v1/checkout/sessions"]);calls.length=0;
    profile={...profile,trial_ends_at:new Date(Date.now()+3600*1000).toISOString()};
    await assert.rejects(startCheckoutAction(declaration),/REDIRECT:\/abonnement\?erreur=essai-fin/);
    assert.deepEqual(calls,["/v1/prices/price_fake"]);calls.length=0;
    profile={...profile,trial_ends_at:new Date(Date.now()-1000).toISOString()};
    await assert.rejects(startCheckoutAction(declaration),/REDIRECT:https:\/\/checkout.stripe.com\/fake/);
    assert.deepEqual(calls,["/v1/prices/price_fake","/v1/checkout/sessions"]);calls.length=0;
    profile={status:"canceled", stripe_customer_id:null, stripe_subscription_id:null};
    failPrice=true;
    await assert.rejects(startCheckoutAction(declaration),/REDIRECT:\/abonnement\?erreur=configuration/);
    assert.deepEqual(calls,["/v1/prices/price_fake"]);calls.length=0;failPrice=false;
    process.env.STRIPE_SECRET_KEY="sk_test_fake";
    await assert.rejects(startCheckoutAction(declaration),/REDIRECT:\/abonnement\?erreur=configuration/);
    await assert.rejects(openBillingPortalAction(),/REDIRECT:\/abonnement\?erreur=configuration/);
    assert.deepEqual(calls,[]);
    process.env.STRIPE_SECRET_KEY="rk_live_fake";
    loggedIn=false;
    await assert.rejects(startCheckoutAction(declaration),/REDIRECT:\/connexion/);
    assert.deepEqual(calls,[]);loggedIn=true;
    profile={...profile,stripe_customer_id:"cus_fake"};
    await assert.rejects(openBillingPortalAction(),/REDIRECT:https:\/\/billing.stripe.com\/fake/);
    assert.deepEqual(calls,["/v1/billing_portal/sessions"]);
  } finally {
    globalThis.fetch=previousFetch;
    for(const k of keys) { if(previous[k]===undefined) delete process.env[k]; else process.env[k]=previous[k]; }
  }
});
