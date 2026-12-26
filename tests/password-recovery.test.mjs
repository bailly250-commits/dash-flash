import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
const require = createRequire(import.meta.url);
const Module = require("node:module");
const file = new URL("../src/app/mot-de-passe-oublie/actions.ts", import.meta.url).pathname;

test("password recovery uses a one-time recovery token, not an existing session", async () => {
  const calls = [];
  let invalidToken = true;
  let updateError = null;
  let requestError = false;
  const auth = {
    async resetPasswordForEmail(email) {
      calls.push(["request", email]);
      return { error: requestError ? { code: "over_email_send_rate_limit" } : null };
    },
    async verifyOtp(params) {
      calls.push(["verify", params]);
      return { error: invalidToken ? { code: "otp_expired" } : null,
        data: invalidToken ? { session: null, user: null } : { session: {}, user: { id: "fake" } } };
    },
    async updateUser(params) {
      calls.push(["update", params]);
      return { error: updateError ? { code: updateError } : null };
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
  const { requestPasswordReset, changeForgottenPassword } = mod.exports;
  const form = entries => {
    const f = new FormData();
    for (const [k,v] of Object.entries(entries)) f.set(k,v);
    return f;
  };
  assert.ok((await requestPasswordReset({}, form({ email: "not-an-email" }))).error);
  assert.deepEqual(calls, []);
  assert.deepEqual(await requestPasswordReset({}, form({ email: "test@example.invalid" })), { sent: true });
  requestError = true;
  assert.deepEqual(await requestPasswordReset({}, form({ email: "test@example.invalid" })), { sent: true });
  calls.length = 0;
  const token_hash = "fake-token-hash".repeat(4);
  const password = "An example password! ";
  assert.ok((await changeForgottenPassword({}, form({ password: "short", confirmation: "short", token_hash }))).error);
  assert.ok((await changeForgottenPassword({}, form({ password, confirmation: "different", token_hash }))).error);
  assert.ok((await changeForgottenPassword({}, form({ password, confirmation: password, token_hash: "" }))).error);
  assert.deepEqual(calls, []);
  const validForm = form({ password, confirmation: password, token_hash });
  assert.ok((await changeForgottenPassword({}, validForm)).error);
  assert.deepEqual(calls, [["verify", { token_hash, type: "recovery" }]]);
  calls.length = 0;
  invalidToken = false;
  updateError = "weak_password";
  assert.ok((await changeForgottenPassword({}, validForm)).error);
  assert.deepEqual(calls, [["verify", { token_hash, type: "recovery" }], ["update", { password }], ["logout", { scope: "local" }]]);
  calls.length = 0;
  updateError = "same_password";
  const reusedPassword = await changeForgottenPassword({}, validForm);
  assert.equal(reusedPassword.error, "Ce mot de passe est identique à votre ancien mot de passe. Demandez un nouveau lien, puis choisissez un mot de passe différent.");
  assert.deepEqual(calls, [["verify", { token_hash, type: "recovery" }], ["update", { password }], ["logout", { scope: "local" }]]);
  calls.length = 0;
  updateError = null;
  await assert.rejects(changeForgottenPassword({}, validForm), /REDIRECT:\/connexion\?motdepasse=modifie/);
  assert.deepEqual(calls, [["verify", { token_hash, type: "recovery" }], ["update", { password }], ["logout", { scope: "global" }]]);
});
