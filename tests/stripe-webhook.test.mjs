import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import ts from "typescript";
const require = createRequire(import.meta.url);
const Module = require("node:module");
const filename = new URL("../src/app/api/stripe/webhook/route.ts", import.meta.url).pathname;
const mod = new Module(filename);
mod.filename = filename;
mod.paths = Module._nodeModulePaths(new URL("..", import.meta.url).pathname);
const env = await import("../src/lib/supabase/env.ts");
const defaultRequire = mod.require.bind(mod);
const stripeMode = await import("../src/lib/stripe-mode.ts");
mod.require = name => name === "@/lib/supabase/env" ? env : name === "@/lib/stripe-mode" ? stripeMode : defaultRequire(name);
mod._compile(ts.transpileModule(readFileSync(filename,"utf8"), {
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText,filename);
const { POST } = mod.exports;

test("signed Stripe events: cancellation, late invoice, recovery, renewal, mode and duplicates", async () => {
  const keys = ["STRIPE_WEBHOOK_SECRET","STRIPE_SECRET_KEY","STRIPE_PRICE_ID","NEXT_PUBLIC_SUPABASE_URL","SUPABASE_SERVICE_ROLE_KEY","VERCEL_ENV","DASH_FLASH_TEST_SERVICE_ROLE_KEY"];
  const previous = Object.fromEntries(keys.map(k=>[k,process.env[k]]));
  Object.assign(process.env,{STRIPE_WEBHOOK_SECRET:"whsec_fake_local_test",STRIPE_SECRET_KEY:"sk_test_fake_local_test",
    STRIPE_PRICE_ID:"price_test",NEXT_PUBLIC_SUPABASE_URL:"https://local-test.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY:"old-do-not-use",DASH_FLASH_TEST_SERVICE_ROLE_KEY:"test-only-fake",VERCEL_ENV:"preview"});
  const previousFetch = globalThis.fetch;
  const company = "11111111-1111-4111-8111-111111111111";
  const logs = new Map();
  let sub = {id:"sub_test",object:"subscription",livemode:false,status:"active",customer:"cus_test",
    metadata:{company_id:company},items:{data:[{price:{id:"price_test"},current_period_start:1798654949,current_period_end:1801333349}]},
    canceled_at:null,ended_at:null,trial_end:1798654949};
  let row = {company_id:company,status:"trialing",stripe_subscription_id:"sub_test",stripe_customer_id:"cus_test",trial_ends_at:"2026-12-30T00:00:00Z",updated_at:"2026-12-18T19:00:00Z"};
  let stripeReads = 0;
  let writes = 0;
  const json = (body,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
  globalThis.fetch = async (input,init={}) => {
    const url = new URL(typeof input==="string" ? input : input.url ?? String(input));
    const method = init.method ?? "GET";
    const body = init.body ? JSON.parse(init.body) : {};
    if(url.hostname==="api.stripe.com") { stripeReads++; return json(sub); }
    assert.equal(url.hostname,process.env.VERCEL_ENV === "production" ? "local-test.supabase.co" : "jtxjrsxtwkwfsigcdhft.supabase.co","all network calls mocked");
    if(url.pathname.endsWith("/stripe_webhook_events")){
      const id=url.searchParams.get("id")?.slice(3);
      if(method==="GET") return json(logs.has(id)?[logs.get(id)]:[]);
      if(method==="POST"){logs.set(body.id,{...body,processed_at:null});return new Response(null,{status:201});}
      if(method==="PATCH"){Object.assign(logs.get(id),body);return new Response(null,{status:204});}
    }
    if(url.pathname.endsWith("/billing_subscriptions")){
      if(method==="GET"){
        const c=url.searchParams.get("company_id")?.slice(3);
        const s=url.searchParams.get("stripe_subscription_id")?.slice(3);
        return json(c===row.company_id || s===row.stripe_subscription_id ? [row]:[]);
      }
      if(method==="PATCH"){
        assert.equal(url.searchParams.get("company_id"),"eq."+company);
        assert.equal(url.searchParams.get("updated_at"),"eq."+row.updated_at);
        row={...row,...body}; writes++; return json({company_id:company});
      }
    }
    throw new Error("Unmocked route "+url);
  };
  let counter=0;
  const event = (type, object, live=false, id="evt_"+(++counter)) => ({id,type,created:Math.floor(Date.now()/1000),livemode:live,data:{object}});
  const send = async (e,badSignature=false)=>{
    const payload=JSON.stringify(e);
    const ts=Math.floor(Date.now()/1000);
    const signature=createHmac("sha256",process.env.STRIPE_WEBHOOK_SECRET).update(ts+"."+payload).digest("hex");
    const result=await POST(new Request("http://localhost/api/stripe/webhook",{method:"POST",body:payload,
      headers:{"stripe-signature":`t=${ts},v1=${badSignature?"invalid":signature}`}}));
    return {status:result.status,body:await result.json()};
  };
  try {
    let result=await send(event("customer.subscription.updated",sub));
    assert.deepEqual(result,{status:200,body:{received:true,ignored:false}});
    assert.equal(row.status,"active");
    assert.equal(row.current_period_end,new Date(1801333349*1000).toISOString());
    // Flexible billing schedules cancellation with cancel_at, even when the legacy flag is false.
    sub={...sub,cancel_at:1801333349,cancel_at_period_end:false};
    result=await send(event("customer.subscription.updated",sub));
    assert.equal(result.status,200); assert.equal(row.status,"active");
    assert.equal(row.cancel_at_period_end,true);
    assert.equal(row.current_period_end,new Date(1801333349*1000).toISOString());
    // An earlier explicit cancellation must never grant access beyond that date.
    sub={...sub,cancel_at:1801000000};
    result=await send(event("customer.subscription.updated",sub));
    assert.equal(result.status,200); assert.equal(row.cancel_at_period_end,true);
    assert.equal(row.current_period_end,new Date(1801000000*1000).toISOString());
    // A later explicit cancellation cannot extend the current paid period.
    sub={...sub,cancel_at:1802000000};
    result=await send(event("customer.subscription.updated",sub));
    assert.equal(result.status,200); assert.equal(row.cancel_at_period_end,false);
    assert.equal(row.current_period_end,new Date(1801333349*1000).toISOString());
    // Undoing cancellation clears the projected flag and restores Stripe's period.
    sub={...sub,cancel_at:null,cancel_at_period_end:false};
    result=await send(event("customer.subscription.updated",sub));
    assert.equal(result.status,200); assert.equal(row.cancel_at_period_end,false);
    assert.equal(row.current_period_end,new Date(1801333349*1000).toISOString());
    // Traditional Stripe flag is still supported; cancellation during a trial is bounded.
    sub={...sub,cancel_at_period_end:true};
    result=await send(event("customer.subscription.updated",sub));
    assert.equal(result.status,200); assert.equal(row.cancel_at_period_end,true);
    sub={...sub,status:"trialing",cancel_at:1798500000,cancel_at_period_end:false};
    result=await send(event("customer.subscription.updated",sub));
    assert.equal(result.status,200); assert.equal(row.status,"trialing");
    assert.equal(row.cancel_at_period_end,true);
    assert.equal(row.trial_ends_at,new Date(1798500000*1000).toISOString());
    sub={...sub,status:"active",cancel_at:null,cancel_at_period_end:false};
    result=await send(event("customer.subscription.updated",sub));
    assert.equal(result.status,200); assert.equal(row.cancel_at_period_end,false);
    sub={...sub,status:"past_due"};
    result=await send(event("invoice.payment_failed",{object:"invoice",parent:{subscription_details:{subscription:"sub_test"}}}));
    assert.equal(result.status,200); assert.equal(row.status,"past_due");
    sub={...sub,status:"active"};
    result=await send(event("invoice.payment_succeeded",{object:"invoice",subscription:"sub_test"}));
    assert.equal(result.status,200); assert.equal(row.status,"active");
    sub={...sub,status:"canceled",canceled_at:1801500000,ended_at:1801500000,cancel_at_period_end:false};
    const cancel=event("customer.subscription.deleted",sub);
    result=await send(cancel); assert.equal(result.status,200); assert.equal(row.status,"canceled");
    assert.equal(row.canceled_at,new Date(1801500000*1000).toISOString());
    const before=writes;
    result=await send(cancel); assert.equal(result.body.duplicate,true); assert.equal(writes,before);
    // A delayed successful payment cannot restore the terminated subscription.
    result=await send(event("invoice.payment_succeeded",{object:"invoice",subscription:"sub_test"}));
    assert.equal(result.status,200); assert.equal(row.status,"canceled");
    // A new Checkout can replace the terminated subscription.
    sub={...sub,id:"sub_new",status:"active",canceled_at:null,ended_at:null};
    result=await send(event("checkout.session.completed",{object:"checkout.session",subscription:"sub_new",metadata:{company_id:company}}));
    assert.equal(result.status,200); assert.equal(row.stripe_subscription_id,"sub_new"); assert.equal(row.status,"active");
    const current=sub; sub={...sub,id:"sub_test",status:"canceled"};
    result=await send(event("invoice.payment_succeeded",{object:"invoice",subscription:"sub_test",metadata:{company_id:company}}));
    assert.equal(result.status,200); assert.equal(result.body.ignored,true); assert.equal(row.stripe_subscription_id,"sub_new");
    sub=current; const reads=stripeReads;
    process.env.VERCEL_ENV="production";
    result=await send(event("customer.subscription.updated",sub));
    assert.equal(result.status,503); assert.equal(stripeReads,reads);
    process.env.VERCEL_ENV="preview";
    process.env.STRIPE_SECRET_KEY="sk_live_fake_local_test";
    result=await send(event("customer.subscription.updated",sub,true));
    assert.equal(result.status,503); assert.equal(stripeReads,reads);
    process.env.STRIPE_SECRET_KEY="rk_live_fake_local_test";
    result=await send(event("customer.subscription.updated",sub,true));
    assert.equal(result.status,503); assert.equal(stripeReads,reads);
    process.env.VERCEL_ENV="production";
    result=await send(event("customer.subscription.updated",sub,false));
    assert.equal(result.status,400); assert.equal(stripeReads,reads);
    sub={...sub,livemode:true};
    result=await send(event("customer.subscription.updated",sub,true));
    assert.equal(result.status,200); assert.equal(stripeReads,reads+1);
    sub={...sub,livemode:false};
    process.env.VERCEL_ENV="preview";
    process.env.STRIPE_SECRET_KEY="rk_test_fake_local_test";

    result=await send(event("customer.subscription.updated",sub,true)); assert.equal(result.status,400);
    result=await send(event("customer.subscription.updated",sub),true); assert.equal(result.status,400);
    result=await send(event("invoice.payment_succeeded",{object:"invoice",customer:"cus_test"})); assert.equal(result.body.ignored,true);
    assert.equal(stripeReads,reads+1);
    sub={...sub,items:{data:[{price:{id:"price_wrong"},current_period_end:1801333349}]}};
    result=await send(event("customer.subscription.updated",sub)); assert.equal(result.status,200); assert.equal(row.status,"incomplete");
  } finally { globalThis.fetch=previousFetch; for(const k of keys){if(previous[k]===undefined)delete process.env[k]; else process.env[k]=previous[k];} }
});
