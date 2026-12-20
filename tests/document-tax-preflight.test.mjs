import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
const js=ts.transpileModule(readFileSync("src/lib/document-tax-preflight.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {documentTaxProblem:check}=await import("data:text/javascript;base64,"+Buffer.from(js).toString("base64"));
test("franchise: all saved rates zero, no number required",()=>{
  assert.equal(check("franchise",[0,0],null),null);
  assert.match(check("franchise",[0,2000,550],null),/2, 3/);
});
test("ordinary regime: real number format and allowed rates",()=>{
  assert.match(check("normal",[2000],null),/numéro de TVA/);
  assert.match(check("normal",[2000],"12345678901234"),/numéro de TVA/);
  assert.equal(check("normal",[210,550,1000,2000],"FR12123456789"),null);
  assert.match(check("normal",[2000,0],"FR12123456789"),/ligne\(s\) 2/);
});
test("unknown regime is not assumed, no lines blocks finalisation",()=>{
  assert.equal(check("",[0],null),null);
  assert.match(check("franchise",[],null),/prestation/);
});
