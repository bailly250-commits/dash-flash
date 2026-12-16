"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getWorkspaceForAction } from "@/lib/supabase/workspace";

function billingBaseUrl(origin: string) {
  const configured = process.env.APP_URL?.trim();
  return (configured || origin).replace(/\/$/, "");
}

export async function startCheckoutAction() {
  const workspace = await getWorkspaceForAction();
  if ("error" in workspace) redirect("/connexion?erreur=auth");
  const secret = process.env.STRIPE_SECRET_KEY;
  const price = process.env.STRIPE_PRICE_ID;
  if (!secret || !price) redirect("/abonnement?erreur=configuration");
  const [{ data: subscription }, { data: company }, { data: auth }] = await Promise.all([
    workspace.supabase.from("billing_subscriptions").select("stripe_customer_id,trial_ends_at,status").eq("company_id", workspace.companyId).maybeSingle(),
    workspace.supabase.from("companies").select("name,email").eq("id", workspace.companyId).maybeSingle(),
    workspace.supabase.auth.getUser(),
  ]);
  if (!subscription || !company) redirect("/abonnement?erreur=profil");
  const origin = (await headers()).get("origin") || process.env.APP_URL || "";
  if (!origin) redirect("/abonnement?erreur=configuration");
  const baseUrl = billingBaseUrl(origin);
  const body = new URLSearchParams({
    mode: "subscription",
    "line_items[0][price]": price,
    "line_items[0][quantity]": "1",
    success_url: `${baseUrl}/abonnement?paiement=retour`,
    cancel_url: `${baseUrl}/abonnement?paiement=annule`,
    "metadata[company_id]": workspace.companyId,
    "subscription_data[metadata][company_id]": workspace.companyId,
    "allow_promotion_codes": "true",
  });
  if (subscription.stripe_customer_id) body.set("customer", subscription.stripe_customer_id);
  else {
    const email = auth.user?.email || company.email;
    if (email) body.set("customer_email", email);
  }
  const trialEnd = subscription.trial_ends_at
  ? new Date(subscription.trial_ends_at).getTime()
  : null;

if (trialEnd && trialEnd > Date.now()) {
  body.set(
    "subscription_data[trial_end]",
    String(Math.floor(trialEnd / 1000))
  );
} else if (
  !subscription.stripe_customer_id &&
  !subscription.trial_ends_at &&
  subscription.status !== "active"
) {
  body.set("subscription_data[trial_period_days]", "14");
    }
  
  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/x-www-form-urlencoded" },
    body,
    cache: "no-store",
  });
  const session = await response.json() as { url?: string; error?: { message?: string } };
  if (!response.ok || !session.url) redirect("/abonnement?erreur=stripe");
  redirect(session.url);
}

export async function openBillingPortalAction() {
  const workspace = await getWorkspaceForAction();
  if ("error" in workspace) redirect("/connexion?erreur=auth");
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) redirect("/abonnement?erreur=configuration");
  const { data: subscription } = await workspace.supabase.from("billing_subscriptions").select("stripe_customer_id").eq("company_id", workspace.companyId).maybeSingle();
  if (!subscription?.stripe_customer_id) redirect("/abonnement?erreur=portail");
  const origin = (await headers()).get("origin") || process.env.APP_URL || "";
  if (!origin) redirect("/abonnement?erreur=configuration");
  const body = new URLSearchParams({ customer: subscription.stripe_customer_id, return_url: `${billingBaseUrl(origin)}/abonnement` });
  const response = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
    method: "POST", headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/x-www-form-urlencoded" }, body, cache: "no-store",
  });
  const session = await response.json() as { url?: string };
  if (!response.ok || !session.url) redirect("/abonnement?erreur=portail");
  redirect(session.url);
}
