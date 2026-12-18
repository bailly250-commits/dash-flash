import {test} from "node:test";
import assert from "node:assert/strict";
import {getSupabaseEnvironment, getSupabaseServiceEnvironment} from "../src/lib/supabase/env.ts";
test("Vercel Preview is isolated, missing configuration denies access, production settings unchanged",()=>{
  const keys=["VERCEL_ENV","VERCEL","NEXT_PUBLIC_SUPABASE_URL","NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY","SUPABASE_SERVICE_ROLE_KEY","DASH_FLASH_TEST_PUBLISHABLE_KEY","DASH_FLASH_TEST_SERVICE_ROLE_KEY"];
  const old=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
  try{
    Object.assign(process.env,{VERCEL:"1",VERCEL_ENV:"preview",NEXT_PUBLIC_SUPABASE_URL:"https://production-example.supabase.co",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_fake_prod_123",SUPABASE_SERVICE_ROLE_KEY:"old-prod-service"});
    delete process.env.DASH_FLASH_TEST_PUBLISHABLE_KEY;
    delete process.env.DASH_FLASH_TEST_SERVICE_ROLE_KEY;
    assert.equal(getSupabaseEnvironment(),null);
    assert.equal(getSupabaseServiceEnvironment(),null);
    process.env.DASH_FLASH_TEST_PUBLISHABLE_KEY="sb_publishable_fake_test_123";
    process.env.DASH_FLASH_TEST_SERVICE_ROLE_KEY="isolated-service-test";
    assert.deepEqual(getSupabaseEnvironment(),{url:"https://jtxjrsxtwkwfsigcdhft.supabase.co",publishableKey:"sb_publishable_fake_test_123"});
    assert.deepEqual(getSupabaseServiceEnvironment(),{url:"https://jtxjrsxtwkwfsigcdhft.supabase.co",serviceKey:"isolated-service-test"});
    process.env.VERCEL_ENV="production";
    assert.equal(getSupabaseEnvironment().url,"https://production-example.supabase.co");
    assert.equal(getSupabaseServiceEnvironment().serviceKey,"old-prod-service");
    delete process.env.VERCEL_ENV;
    assert.equal(getSupabaseEnvironment().url,"https://jtxjrsxtwkwfsigcdhft.supabase.co");
    delete process.env.DASH_FLASH_TEST_PUBLISHABLE_KEY; delete process.env.DASH_FLASH_TEST_SERVICE_ROLE_KEY;
    assert.equal(getSupabaseEnvironment(),null);
    assert.equal(getSupabaseServiceEnvironment(),null);
  }finally{for(const [k,v] of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
});
