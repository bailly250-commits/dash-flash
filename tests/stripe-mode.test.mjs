import test from "node:test";
import assert from "node:assert/strict";
import {isStripeKeyForEnvironment,isExpectedStripePrice} from "../src/lib/stripe-mode.ts";
test("strict Stripe mode and expected EUR monthly price",()=>{
 for(const env of ["preview","development",undefined]){
  assert.equal(isStripeKeyForEnvironment("sk_test_fake",env),true);
  assert.equal(isStripeKeyForEnvironment("sk_live_fake",env),false);
  assert.equal(isStripeKeyForEnvironment("rk_test_fake",env),true);
  assert.equal(isStripeKeyForEnvironment("rk_live_fake",env),false);
 }
 assert.equal(isStripeKeyForEnvironment("sk_live_fake","production"),true);
 assert.equal(isStripeKeyForEnvironment("sk_test_fake","production"),false);
 assert.equal(isStripeKeyForEnvironment("rk_live_fake","production"),true);
 assert.equal(isStripeKeyForEnvironment("rk_test_fake","production"),false);
 for(const invalid of ["pk_live_fake","whsec_fake","rk_live_",undefined,null]) assert.equal(isStripeKeyForEnvironment(invalid,"production"),false);
 const p={id:"price_test",object:"price",active:true,livemode:true,currency:"eur",unit_amount:1990,type:"recurring",recurring:{interval:"month",interval_count:1,usage_type:"licensed"}};
 assert.equal(isExpectedStripePrice(p,"price_test","production"),true);
 for(const wrong of [{livemode:false},{active:false},{unit_amount:2000},{currency:"usd"},{type:"one_time"},{recurring:{...p.recurring,interval:"year"}},{id:"price_other"}]){
  assert.equal(isExpectedStripePrice({...p,...wrong},"price_test","production"),false);
 }
 assert.equal(isExpectedStripePrice({...p,livemode:false},"price_test","preview"),true);
});
