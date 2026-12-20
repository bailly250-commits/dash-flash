import test from "node:test";
import assert from "node:assert/strict";
import { canAccessAdministration } from "../src/lib/admin-access.ts";
const adminId="11111111-1111-4111-8111-111111111111";
const confirmed={id:adminId,email_confirmed_at:"2026-12-20T12:00:00Z"};

test("administration is disabled by default and grants access only to the explicitly configured verified owner",()=>{
  assert.equal(canAccessAdministration(confirmed,undefined),false);
  assert.equal(canAccessAdministration(confirmed,""),false);
  assert.equal(canAccessAdministration(confirmed,"*"),false);
  assert.equal(canAccessAdministration(null,adminId),false);
  assert.equal(canAccessAdministration({...confirmed,email_confirmed_at:null},adminId),false);
  assert.equal(canAccessAdministration({...confirmed,id:"22222222-2222-4222-8222-222222222222"},adminId),false);
  assert.equal(canAccessAdministration({...confirmed,id:"22222222-2222-4222-8222-222222222222",user_metadata:{role:"admin"}},adminId),false);
  assert.equal(canAccessAdministration(confirmed,adminId),true);
});
