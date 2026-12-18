import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

function walk(dir) {
  return readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(join(dir,e.name)):[join(dir,e.name)]);
}
test('every existing business page including PDF calls the secure workspace',()=>{
  const files=[...walk("src/app/(app)"),...walk("src/app/pdf")].filter(f=>f.endsWith("page.tsx")&&!f.includes("/abonnement/"));
  assert.ok(files.length>=19);
  for(const file of files) assert.match(readFileSync(file,"utf8"),/getWorkspace\(\)/,file);
  console.log("Pages métier protégées :",files.length);
});
test('every exported business action resolves the authenticated paid workspace',()=>{
  let count=0;
  for(const file of walk("src/app/actions").filter(f=>f.endsWith(".ts")&&!f.endsWith("/billing.ts"))){
    const src=ts.createSourceFile(file,readFileSync(file,"utf8"),ts.ScriptTarget.Latest,true);
    for(const node of src.statements){
      if(ts.isFunctionDeclaration(node)&&node.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword)){
        assert.match(node.body.getText(src),/await getWorkspaceForAction\(\)/,file+":"+node.name.getText(src));count++;
      }
    }
  }
  assert.ok(count>=15); console.log("Actions métier protégées :",count);
});
