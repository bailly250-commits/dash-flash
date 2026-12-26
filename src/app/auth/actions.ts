"use server";

import { LEGAL_VERSION,legalAcknowledged,legalSignupAllowed } from "@/lib/legal";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { textField } from "@/lib/format";
import { verifySiret } from "@/lib/siret-registry";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AuthFormState = { error?: string };

export async function signInAction(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { error: "Configuration Supabase absente ou invalide." };
  }

  const email = textField(formData, "email");
  const rawPassword=formData.get("password");
  const password=typeof rawPassword==="string"?rawPassword:"";
  if (!email || !password) {
    return { error: "Saisissez votre adresse e-mail et votre mot de passe." };
  }

  const { data,error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "E-mail ou mot de passe incorrect." };
  if(!data.user?.email_confirmed_at){ await supabase.auth.signOut({scope:"local"}); return {error:"Confirmez votre adresse e-mail avant de vous connecter."}; }
  redirect("/");
}

export async function signUpAction(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { error: "Configuration Supabase absente ou invalide." };
  }

  const email = textField(formData, "email");
  const rawPassword=formData.get("password");
  const password=typeof rawPassword==="string"?rawPassword:"";
  const siret = textField(formData, "siret");
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Saisissez une adresse e-mail valide." };
  }
  if (password.length < 12 || password.length > 128) {
    return { error: "Le mot de passe doit contenir de 12 à 128 caractères." };
  }

  if (formData.get("professional_use") !== "yes") {
    return { error: "Confirmez que vous créez ce compte pour votre activité professionnelle." };
  }

  if (!legalAcknowledged(formData)) return {error:"Acceptez les conditions et prenez connaissance de la confidentialité."};
  if (!legalSignupAllowed()) return {error:"Les inscriptions ne sont pas encore ouvertes. Revenez après la validation des informations juridiques."};

  const origin = (await headers()).get("origin");
  if (!origin) {
    return { error: "Impossible de déterminer l’adresse de retour sécurisée." };
  }

  const verified = await verifySiret(siret);
  if (!verified.ok) return { error: verified.message };
  const service = createSupabaseServiceClient();
  if (!service) return { error: "La vérification professionnelle est temporairement indisponible." };
  const { data: ticket, error: ticketError } = await service.rpc("create_professional_signup_ticket", {
    p_email:email, p_siret:verified.siret, p_legal_name:verified.legalName,
  });
  if (ticketError || !ticket) return { error: "La vérification professionnelle est temporairement indisponible." };
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { company_name: verified.legalName, professional_use: true, professional_signup_ticket: ticket, legal_terms_version:LEGAL_VERSION, legal_privacy_version:LEGAL_VERSION },
      emailRedirectTo: new URL("/auth/callback", origin).toString(),
    },
  });
  if (error) {
    return {
      error:
        "La création du compte a échoué. Vérifiez les informations puis réessayez.",
    };
  }

  if (data.session && data.user?.email_confirmed_at) redirect("/");
  if (data.session) await supabase.auth.signOut({scope:"local"});
  redirect("/connexion?inscription=confirmee");
}

export async function signOutAction() {
  const supabase = await createSupabaseServerClient();
  if (supabase) {
    const { error } = await supabase.auth.signOut();
    if (error) redirect("/connexion?erreur=deconnexion");
  }
  redirect("/connexion");
}
