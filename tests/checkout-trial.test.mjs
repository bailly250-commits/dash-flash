import test from "node:test";
import assert from "node:assert/strict";
import { getCheckoutTrialDecision } from "../src/lib/checkout-trial.ts";

test("checkout preserves all free days; short, expired and invalid trials are handled safely", () => {
  const now=Date.parse("2026-12-20T12:00:00Z");
  const decision = ms => getCheckoutTrialDecision({
    status:"trialing", trial_ends_at:new Date(now+ms).toISOString(),
  }, now);
  assert.equal(decision(-1).kind,"immediate");
  assert.equal(decision(0).kind,"immediate");
  assert.equal(decision(1000).kind,"wait");
  assert.equal(decision(48*3600000).kind,"wait");
  assert.deepEqual(decision(72*3600000), {kind:"deferred",trialEnd:(now+72*3600000)/1000});
  assert.equal(getCheckoutTrialDecision({status:"trialing",trial_ends_at:"bad"},now).kind,"invalid");
  assert.equal(getCheckoutTrialDecision({status:"trialing"},now).kind,"invalid");
  assert.equal(getCheckoutTrialDecision({status:"canceled"},now).kind,"immediate");
});
