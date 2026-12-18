import test from "node:test";
import assert from "node:assert/strict";
import { hasSubscriptionAccess } from "../src/lib/subscription-access.ts";

const now = Date.parse("2026-12-18T21:00:00Z");
const future = "2026-12-19T21:00:00Z";
const past = "2026-12-17T21:00:00Z";
const at = new Date(now).toISOString();
const decision = (status, trial, period) =>
  hasSubscriptionAccess({status, trial_ends_at: trial, current_period_end: period}, now);

test("trial only until its exact expiry; no fallback to paid date", () => {
  assert.equal(decision("trialing",future,null),true);
  for (const end of [past, at, null, "invalid"]) assert.equal(decision("trialing",end,future),false);
});
test("paid access only until period ends, including scheduled cancellation", () => {
  assert.equal(decision("active",past,future),true);
  for (const end of [past, at, null, "invalid"]) assert.equal(decision("active",future,end),false);
});
test("canceled, unpaid, past due, paused, incomplete and unknown fail closed", () => {
  for (const status of ["canceled","past_due","unpaid","paused","incomplete","incomplete_expired","other"]) {
    assert.equal(decision(status,future,future),false,status);
  }
  assert.equal(hasSubscriptionAccess(null,now),false);
});
