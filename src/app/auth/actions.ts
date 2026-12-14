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
  const password = textField(formData, "password");
  if (!email || !password) {
    return { error: "Saisissez votre adresse e-mail et votre mot de passe." };
  }

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "E-mail ou mot de passe incorrect." };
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
  const password = textField(formData, "password");
  const companyName = textField(formData, "company_name");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Saisissez une adresse e-mail valide." };
  }
  if (password.length < 8) {
    return { error: "Le mot de passe doit contenir au moins 8 caractères." };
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
        error.code === "user_already_exists"
          ? "Un compte existe déjà avec cette adresse e-mail."
          : "La création du compte a échoué. Vérifiez les informations puis réessayez.",
    };
  }

  if (data.session) redirect("/");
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
