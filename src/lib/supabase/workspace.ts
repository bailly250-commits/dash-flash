import "server-only";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "./server";

export async function getWorkspace() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { status: "unconfigured" as const };

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) redirect("/connexion");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("company_id")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    throw new Error("Impossible de charger votre espace entreprise.");
  }

  if (!profile) {
    return { status: "profile-missing" as const, supabase };
  }

  return {
    status: "ready" as const,
    supabase,
    user,
    companyId: profile.company_id,
  };
}

export async function getWorkspaceForAction() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { error: "Configuration Supabase absente ou invalide." } as const;
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "Votre session a expiré. Connectez-vous de nouveau." } as const;
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("company_id")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    return { error: "Impossible de vérifier votre espace entreprise." } as const;
  }
  if (!profile) {
    return { error: "Votre profil d’entreprise est introuvable." } as const;
  }

  return { supabase, companyId: profile.company_id } as const;
}
