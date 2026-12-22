import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { hasSubscriptionAccess } from "../subscription-access";
import { createSupabaseServerClient } from "./server";

// Authentication only: reserved for shell and subscription management.
export async function getBillingWorkspace() {
  await connection();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { status: "unconfigured" as const };

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user || !user.email_confirmed_at) redirect("/connexion");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("company_id")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    throw new Error("Impossible de charger votre espace entreprise.");
  }

  if (!profile) {
    const employee = await supabase.from("team_members").select("user_id").eq("user_id",user.id).maybeSingle();
    if (!employee.error && employee.data) redirect("/mon-planning");
    return { status: "profile-missing" as const, supabase };
  }

  return {
    status: "ready" as const,
    supabase,
    user,
    companyId: profile.company_id,
  };
}

// Billing and authentication must remain available after expiration.
export async function getBillingWorkspaceForAction() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { error: "Configuration Supabase absente ou invalide." } as const;
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user || !user.email_confirmed_at) {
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

// Shared server-side guard. A failed or missing billing lookup denies access.
export async function workspaceHasAccess(
  workspace: { supabase: NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>; companyId: string },
) {
  const { data, error } = await workspace.supabase
    .from("billing_subscriptions")
    .select("status,trial_ends_at,current_period_end")
    .eq("company_id", workspace.companyId)
    .maybeSingle();
  return !error && hasSubscriptionAccess(data, Date.now());
}

// Every business page (including PDFs) already calls this function.
export async function getWorkspace() {
  const workspace = await getBillingWorkspace();
  if (workspace.status === "ready" && !(await workspaceHasAccess(workspace))) {
    redirect("/abonnement?erreur=acces");
  }
  return workspace;
}

// Every business mutation already calls this function, including stale forms.
export async function getWorkspaceForAction() {
  const workspace = await getBillingWorkspaceForAction();
  if ("error" in workspace) return workspace;
  if (!(await workspaceHasAccess(workspace))) {
    redirect("/abonnement?erreur=acces");
  }
  return workspace;
}
