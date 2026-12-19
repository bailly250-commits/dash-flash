"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { textField } from "@/lib/format";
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
  const companyName = textField(formData, "company_name");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Saisissez une adresse e-mail valide." };
  }
  if (password.length < 12) {
    return { error: "Le mot de passe doit contenir au moins 12 caractères." };
  }
  if (companyName.length < 2 || companyName.length > 120) {
    return { error: "Le nom de l’entreprise doit contenir 2 à 120 caractères." };
  }

  const origin = (await headers()).get("origin");
  if (!origin) {
    return { error: "Impossible de déterminer l’adresse de retour sécurisée." };
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { company_name: companyName },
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
