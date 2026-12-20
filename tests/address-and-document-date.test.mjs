import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
async function load(path){
  const js=ts.transpileModule(readFileSync(path,"utf8"),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
  return import("data:text/javascript;base64,"+Buffer.from(js).toString("base64"));
}
const {searchFrenchAddresses}=await load("src/lib/address-suggestions.ts");
const {formatDocumentDateTime}=await load("src/lib/format.ts");
test("date et heure de Paris, y compris le changement de jour et l’heure d’été",()=>{
  assert.match(formatDocumentDateTime("2026-12-19T23:10:00Z"),/20 déc\. 2026.*00:10/);
  assert.match(formatDocumentDateTime("2026-07-01T22:15:00Z"),/2 juil\. 2026.*00:15/);
  assert.doesNotMatch(formatDocumentDateTime("2026-12-20"),/\d{2}:\d{2}/);
  assert.equal(formatDocumentDateTime("invalid"),"Non renseignée");
});
test("adresse: requête bornée, retour GeoJSON filtré, aucune autre donnée transmise",async()=>{
  const valid={properties:{type:"housenumber",name:"10 Rue Royale",label:"10 Rue Royale 74000 Annecy",postcode:"74000",city:"Annecy"},geometry:{coordinates:[6.124376,45.900406]}};
  let calls=0;
  const mock=async(url,options)=>{
    calls++;assert.equal(url.origin,"https://data.geopf.fr");assert.equal(url.pathname,"/geocodage/search");
    assert.equal(url.searchParams.get("q"),"10 rue Royale Annecy");assert.equal(url.searchParams.get("index"),"address");
    assert.equal(url.searchParams.get("limit"),"5");assert.equal(options.cache,"no-store");
    return Response.json({features:[valid,valid,{...valid,geometry:{coordinates:[999,42]}},{...valid,properties:{...valid.properties,type:"municipality"}},null]});
  };
  assert.deepEqual(await searchFrenchAddresses("a",mock),[]);
  assert.deepEqual(await searchFrenchAddresses("a".repeat(201),mock),[]);
  assert.equal(calls,0);
  assert.deepEqual(await searchFrenchAddresses("10  rue Royale Annecy",mock),[{label:"10 Rue Royale 74000 Annecy",street:"10 Rue Royale",postalCode:"74000",city:"Annecy",longitude:6.124376,latitude:45.900406}]);
  assert.equal(calls,1);
  await assert.rejects(searchFrenchAddresses("10 rue Royale Annecy",async()=>new Response(null,{status:429})),/indisponible/);
});
