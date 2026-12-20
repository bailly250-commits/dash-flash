import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
const require = createRequire(import.meta.url);
const Module = require("node:module");
const file = new URL("../src/app/confirmer-email/actions.ts", import.meta.url).pathname;

test("resend masks account status and the confirmation link requires an explicit submission", async () => {
  const calls = [];
  let resendError = false;
  let verifyError = true;
  const auth = {
    async resend(params) {
      calls.push(["resend", params]);
      return { error: resendError ? { code: "over_email_send_rate_limit" } : null };
    },
    async verifyOtp(params) {
      calls.push(["verify", params]);
      return { error: verifyError ? { code: "otp_expired" } : null,
        data: verifyError ? { session: null, user: null } : {
          session: {}, user: { email_confirmed_at: "2026-12-20T12:00:00Z" },
        } };
    },
    async signOut(params) {
      calls.push(["logout", params]);
      return { error: null };
    },
  };
  const mod = new Module(file);
  mod.require = name => {
    if (name === "@supabase/supabase-js") return { createClient(url, key, options) {
      assert.equal(url, "https://example.supabase.co");
      assert.equal(key, "public");
      assert.equal(options.auth.persistSession, false);
      assert.equal(options.auth.autoRefreshToken, false);
      assert.equal(options.auth.detectSessionInUrl, false);
      return { auth };
    } };
    if (name === "@/lib/supabase/env") return {
      getSupabaseEnvironment: () => ({ url: "https://example.supabase.co", publishableKey: "public" }),
    };
    if (name === "next/navigation") return { redirect(url) { throw new Error("REDIRECT:" + url); } };
    throw new Error("Unexpected import " + name);
  };
  mod._compile(ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, file);
  const { resendConfirmation, confirmEmail } = mod.exports;
  const form = entries => {
    const f = new FormData();
    for (const [k,v] of Object.entries(entries)) f.set(k,v);
    return f;
  };
  assert.ok((await resendConfirmation({}, form({ email: "not-an-email" }))).error);
  assert.deepEqual(calls, []);
  assert.deepEqual(await resendConfirmation({}, form({ email: " TEST@example.invalid " })), { sent: true });
  assert.deepEqual(calls, [["resend", { type: "signup", email: "test@example.invalid" }]]);
  resendError = true;
  assert.deepEqual(await resendConfirmation({}, form({ email: "test@example.invalid" })), { sent: true });
  calls.length = 0;
  assert.ok((await confirmEmail({}, form({ token_hash: "" }))).error);
  assert.deepEqual(calls, []);
  const token_hash = "fake-token-hash".repeat(4);
  assert.ok((await confirmEmail({}, form({ token_hash }))).error);
  assert.deepEqual(calls, [["verify", { token_hash, type: "email" }]]);
  calls.length = 0;
  verifyError = false;
  await assert.rejects(confirmEmail({}, form({ token_hash })), /REDIRECT:\/connexion\?email=confirme/);
  assert.deepEqual(calls, [["verify", { token_hash, type: "email" }], ["logout", { scope: "local" }]]);
  const page = readFileSync(new URL("../src/app/confirmer-email/page.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(page, /verifyOtp\(|confirmEmail\(/);
  assert.match(page, /referrer: "no-referrer"/);
});
