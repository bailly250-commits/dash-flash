import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
import * as legal from "../src/lib/legal.ts";

test("professional signup requires explicit declaration and records it", async () => {
  const Module = createRequire(import.meta.url)("node:module");
  const file = new URL("../src/app/auth/actions.ts", import.meta.url).pathname;
  const mod = new Module(file);
  const calls = [];
  const tickets = [];
  let registryOk = false;
  let ticketOk = true;
  mod.require = name => {
    if (name === "@/lib/legal") return {...legal,legalSignupAllowed:()=>true};
    if (name === "next/headers") return { headers: async () => new Headers({origin:"https://dashflash.fr"}) };
    if (name === "next/navigation") return { redirect(url) { throw new Error("REDIRECT:" + url); } };
    if (name === "@/lib/siret-registry") return {verifySiret:async(siret)=>registryOk ? {ok:true,siret,legalName:"Entreprise officielle"} : {ok:false,message:"SIRET introuvable"}};
    if (name === "@/lib/supabase/service") return {createSupabaseServiceClient:()=>({rpc:async(name,params)=>{tickets.push([name,params]);return {data:ticketOk?"11111111-1111-4111-8111-111111111111":null,error:ticketOk?null:{message:"unavailable"}};}})};
    if (name === "@/lib/format") return { textField: (data,key) => String(data.get(key) ?? "").trim() };
    if (name === "@/lib/supabase/server") return {createSupabaseServerClient: async () => ({ auth: {
      async signUp(params) { calls.push(params); return { data: { session: null }, error: null }; }
    }})};
    throw new Error("Unexpected import " + name);
  };
  mod._compile(ts.transpileModule(readFileSync(file,"utf8"), {
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
  }).outputText,file);
  const form = new FormData();
  form.set("email","test@example.invalid");
  form.set("siret","12345678901234");
  form.set("password","test-password-1234");
  assert.match((await mod.exports.signUpAction({},form)).error,/professionnelle/);
  form.set("professional_use","no");
  assert.match((await mod.exports.signUpAction({},form)).error,/professionnelle/);
  assert.deepEqual(calls,[]);
  form.set("professional_use","yes");
  assert.match((await mod.exports.signUpAction({},form)).error,/conditions/);
  form.set("legal_terms","yes");
  assert.match((await mod.exports.signUpAction({},form)).error,/confidentialité/);
  form.set("legal_privacy","yes");
  assert.match((await mod.exports.signUpAction({},form)).error,/SIRET introuvable/);
  assert.deepEqual(tickets,[]);
  registryOk=true;ticketOk=false;
  assert.match((await mod.exports.signUpAction({},form)).error,/indisponible/);
  assert.deepEqual(calls,[]);
  ticketOk=true;
  await assert.rejects(mod.exports.signUpAction({},form),/REDIRECT:\/connexion\?inscription=confirmee/);
  assert.equal(calls.length,1);
  assert.deepEqual(calls[0].options.data,{company_name:"Entreprise officielle",professional_use:true,professional_signup_ticket:"11111111-1111-4111-8111-111111111111",legal_terms_version:legal.LEGAL_VERSION,legal_privacy_version:legal.LEGAL_VERSION});
  assert.deepEqual(tickets.at(-1),["create_professional_signup_ticket",{p_email:"test@example.invalid",p_siret:"12345678901234",p_legal_name:"Entreprise officielle"}]);
});
