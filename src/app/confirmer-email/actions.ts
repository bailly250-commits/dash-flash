"use server";

import { createClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { getSupabaseEnvironment } from "@/lib/supabase/env";

export type ConfirmationState = { error?: string; sent?: boolean };

function confirmationClient() {
  const env = getSupabaseEnvironment();
  return env ? createClient(env.url, env.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  }) : null;
}

function read(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

export async function resendConfirmation(
  _state: ConfirmationState, form: FormData,
): Promise<ConfirmationState> {
  const email = read(form, "email").trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Saisissez une adresse e-mail valide." };
  }
  const client = confirmationClient();
  if (!client) return { error: "Service temporairement indisponible." };

  // Same response for existing, confirmed and unknown addresses. Supabase provides rate limits.
  const { error } = await client.auth.resend({ type: "signup", email });
  if (error) console.warn("Confirmation resend failed", error.code ?? error.status);
  return { sent: true };
}

export async function confirmEmail(
  _state: ConfirmationState, form: FormData,
): Promise<ConfirmationState> {
  const tokenHash = read(form, "token_hash");
  if (tokenHash.length < 20 || tokenHash.length > 512) {
    return { error: "Ce lien est invalide. Demandez un nouveau lien de confirmation." };
  }
  const client = confirmationClient();
  if (!client) return { error: "Service temporairement indisponible." };

  // Explicit form submission, not a GET: automated email previews do not consume the link.
  const { data, error } = await client.auth.verifyOtp({ token_hash: tokenHash, type: "email" });
  if (error || !data.user?.email_confirmed_at || !data.session) {
    return { error: "Ce lien est invalide, expiré ou déjà utilisé. Demandez un nouveau lien ou connectez-vous si votre compte est déjà confirmé." };
  }
  const signedOut = await client.auth.signOut({ scope: "local" });
  if (signedOut.error) console.warn("Confirmation session revocation failed", signedOut.error.code);
  redirect("/connexion?email=confirme");
}
