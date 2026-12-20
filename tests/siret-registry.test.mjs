import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
import ts from "typescript";
import * as companyDetails from "../src/lib/company-details.ts";

test("official registry requires the exact active establishment and fails closed",async()=>{
 const Module=createRequire(import.meta.url)("node:module");
 const file=new URL("../src/lib/siret-registry.ts",import.meta.url).pathname;
 const mod=new Module(file);
 mod.require=name=>{if(name==="server-only")return {};if(name==="./company-details")return companyDetails;throw Error(name)};
 mod._compile(ts.transpileModule(readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);
 const {verifySiret}=mod.exports;
 const real=globalThis.fetch;
 const siret="12345678901234",siren=siret.slice(0,9);
 let seen=0,status=200,fail=false;
 const active={siren,etat_administratif:"A",nom_raison_sociale:"Entreprise Test",siege:{siret,etat_administratif:"A"}};
 let body={results:[active]};
 globalThis.fetch=async (url,options)=>{
   seen++;
   assert.equal(url.origin,"https://recherche-entreprises.api.gouv.fr");
   assert.equal(url.searchParams.get("q"),siret);
   assert.equal(options.cache,"no-store");
   if(fail)throw Error("network");
   return Response.json(body,{status});
 };
 try{
   assert.equal((await verifySiret("123")).ok,false);assert.equal(seen,0);
   assert.deepEqual(await verifySiret("123 456 789 01234"),{ok:true,siret,legalName:"Entreprise Test"});
   for(const candidate of [
    {...active,etat_administratif:"C"},
    {...active,siren:"999999999"},
    {...active,siege:{siret,etat_administratif:"F"}},
    {...active,siege:{siret:"12345678909999",etat_administratif:"A"}},
    {...active,nom_raison_sociale:"[PROTÉGÉ]"},
   ]){
    body={results:[candidate]};assert.equal((await verifySiret(siret)).ok,false);
   }
   const privateActive={...active,statut_diffusion:"P",nom_raison_sociale:"[NON-DIFFUSIBLE]",nom_complet:"[NON-DIFFUSIBLE]"};
   body={results:[privateActive]};
   assert.deepEqual(await verifySiret(siret),{ok:true,siret,legalName:companyDetails.PRIVATE_COMPANY_NAME});
   // Diffusion restriction does not bypass the exact active-number checks.
   for(const candidate of [
     {...privateActive,etat_administratif:"C"},
     {...privateActive,siege:{siret,etat_administratif:"F"}},
     {...privateActive,siege:{siret:"12345678909999",etat_administratif:"A"}},
     {...privateActive,statut_diffusion:"O"},
   ]){body={results:[candidate]};assert.equal((await verifySiret(siret)).ok,false);}
   assert.equal(companyDetails.needsCompanyName(companyDetails.PRIVATE_COMPANY_NAME),true);
   assert.equal(companyDetails.needsCompanyName("Entreprise Test"),false);
   body={results:[]};assert.equal((await verifySiret(siret)).ok,false);
   body={results:[{...active,siege:{siret:"12345678909999",etat_administratif:"A"},matching_etablissements:[{siret,etat_administratif:"A"}]}]};
   assert.equal((await verifySiret(siret)).ok,true);
   status=429;assert.equal((await verifySiret(siret)).ok,false);
   status=500;assert.equal((await verifySiret(siret)).ok,false);
   status=200;fail=true;assert.equal((await verifySiret(siret)).ok,false);
 }finally{globalThis.fetch=real;}
});
