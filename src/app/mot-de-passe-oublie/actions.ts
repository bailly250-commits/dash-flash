"use server";

import { createClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { getSupabaseEnvironment } from "@/lib/supabase/env";

export type RecoveryState = { error?: string; sent?: boolean };

// A short-lived client: recovery must not reuse or overwrite another browser session.
function recoveryClient() {
  const env = getSupabaseEnvironment();
  return env ? createClient(env.url, env.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  }) : null;
}

function read(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

export async function requestPasswordReset(
  _state: RecoveryState, form: FormData,
): Promise<RecoveryState> {
  const email = read(form, "email").trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Saisissez une adresse e-mail valide." };
  }
  const client = recoveryClient();
  if (!client) return { error: "Service temporairement indisponible." };

  // Supabase's rate limits apply. The generic result does not reveal account existence.
  const { error } = await client.auth.resetPasswordForEmail(email);
  if (error) console.warn("Password recovery request failed", error.code ?? error.status);
  return { sent: true };
}

export async function changeForgottenPassword(
  _state: RecoveryState, form: FormData,
): Promise<RecoveryState> {
  const password = read(form, "password");
  const confirmation = read(form, "confirmation");
  const tokenHash = read(form, "token_hash");
  if (password.length < 12 || password.length > 128) {
    return { error: "Choisissez un mot de passe de 12 à 128 caractères." };
  }
  if (password !== confirmation) return { error: "Les mots de passe ne correspondent pas." };
  if (tokenHash.length < 20 || tokenHash.length > 512) {
    return { error: "Lien invalide. Demandez un nouveau lien de réinitialisation." };
  }

  const client = recoveryClient();
  if (!client) return { error: "Service temporairement indisponible." };

  // The token is consumed only when submitting the form, never on a GET or email preview.
  const verified = await client.auth.verifyOtp({ token_hash: tokenHash, type: "recovery" });
  if (verified.error || !verified.data.session || !verified.data.user) {
    return { error: "Ce lien est invalide, expiré ou déjà utilisé. Demandez un nouveau lien." };
  }

  const changed = await client.auth.updateUser({ password });
  if (changed.error) {
    console.warn("Password recovery update failed", changed.error.code ?? changed.error.status);
    await client.auth.signOut({ scope: "local" });
    if (changed.error.code === "same_password") {
      return { error: "Ce mot de passe est identique à votre ancien mot de passe. Demandez un nouveau lien, puis choisissez un mot de passe différent." };
    }
    return { error: "Le mot de passe n’a pas pu être modifié. Demandez un nouveau lien et choisissez un mot de passe différent." };
  }

  const signedOut = await client.auth.signOut({ scope: "global" });
  if (signedOut.error) console.warn("Recovery session revocation failed", signedOut.error.code);
  redirect("/connexion?motdepasse=modifie");
}
