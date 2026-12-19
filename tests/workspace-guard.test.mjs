import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
const require=createRequire(import.meta.url);
const Module=require("node:module");
const {hasSubscriptionAccess}=await import("../src/lib/subscription-access.ts");
const file=new URL("../src/lib/supabase/workspace.ts",import.meta.url).pathname;
test("real DAL denies canceled and expired accounts before exposing workspace; billing stays open",async()=>{
  let sub={status:"canceled",trial_ends_at:"2099-01-01T00:00:00Z",current_period_end:"2099-01-01T00:00:00Z"};
  let dbError=false, authenticated=true, emailConfirmed=true;
  const mock={
    auth:{getUser:async()=>({data:{user:authenticated?{id:"user",email_confirmed_at:emailConfirmed?"2026-01-01T00:00:00Z":undefined}:null},error:null})},
    from(table){
      return {select(){return this},eq(){return this},async maybeSingle(){
        if(table==="profiles") return {data:{company_id:"company"},error:null};
        return {data:sub,error:dbError?{code:"fake"}:null};
      }};
    }
  };
  const mod=new Module(file); mod.filename=file;
  mod.require=(name)=>{
    if(name==="server-only")return {};
    if(name==="next/navigation")return {redirect:(url)=>{throw new Error("REDIRECT "+url)}};
    if(name==="next/server")return {connection:async()=>{}};
    if(name==="./server")return {createSupabaseServerClient:async()=>mock};
    if(name==="../subscription-access")return {hasSubscriptionAccess};
    throw new Error("Unexpected import "+name);
  };
  mod._compile(ts.transpileModule(readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);
  const x=mod.exports;
  await assert.rejects(x.getWorkspace(),/REDIRECT \/abonnement\?erreur=acces/);
  await assert.rejects(x.getWorkspaceForAction(),/REDIRECT \/abonnement\?erreur=acces/);
  assert.equal((await x.getBillingWorkspace()).status,"ready");
  assert.equal((await x.getBillingWorkspaceForAction()).companyId,"company");
  sub={...sub,status:"active"};
  assert.equal((await x.getWorkspace()).status,"ready");
  assert.equal((await x.getWorkspaceForAction()).companyId,"company");
  dbError=true;
  await assert.rejects(x.getWorkspace(),/REDIRECT \/abonnement/);
  await assert.rejects(x.getWorkspaceForAction(),/REDIRECT \/abonnement/);
  dbError=false; sub={...sub,status:"trialing",trial_ends_at:"2000-01-01T00:00:00Z"};
  await assert.rejects(x.getWorkspace(),/REDIRECT \/abonnement/);
  sub=null;
  await assert.rejects(x.getWorkspaceForAction(),/REDIRECT \/abonnement/);
  emailConfirmed=false;
  await assert.rejects(x.getWorkspace(),/REDIRECT \/connexion/);
  assert.ok((await x.getWorkspaceForAction()).error);
  emailConfirmed=true;
  authenticated=false;
  await assert.rejects(x.getWorkspace(),/REDIRECT \/connexion/);
  assert.ok((await x.getWorkspaceForAction()).error);
});
