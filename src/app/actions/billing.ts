"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getBillingWorkspaceForAction } from "@/lib/supabase/workspace";

type StripeResult = {
  url?: string;
  error?: {
    type?: string;
    code?: string;
    param?: string;
    message?: string;
  };
};

async function getBillingBaseUrl() {
  const requestHeaders = await headers();

  const isPreview = process.env.VERCEL_ENV === "preview";

  if (isPreview && process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }

  const configured = process.env.APP_URL?.trim();

  if (configured) {
    return configured.replace(/\/$/, "");
  }

  const origin = requestHeaders.get("origin");

  if (origin) {
    return origin.replace(/\/$/, "");
  }

  const host = requestHeaders.get("host");

  if (host) {
    const protocol =
      requestHeaders.get("x-forwarded-proto") || "https";

    return `${protocol}://${host}`;
  }

  return "";
}

async function createStripeSession(
  endpoint: string,
  secret: string,
  body: URLSearchParams
): Promise<string | null> {
  try {
    const response = await fetch(
      `https://api.stripe.com/v1/${endpoint}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secret}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body,
        cache: "no-store",
      }
    );

    const result = (await response.json()) as StripeResult;

    if (!response.ok || !result.url) {
      console.error("DASH_FLASH_STRIPE_ERROR", {
        endpoint,
        status: response.status,
        type: result.error?.type,
        code: result.error?.code,
        param: result.error?.param,
        message: result.error?.message,
        requestId: response.headers.get("request-id"),
      });

      return null;
    }

    return result.url;
  } catch (error) {
    console.error("DASH_FLASH_STRIPE_NETWORK_ERROR", {
      endpoint,
      error:
        error instanceof Error ? error.name : "UnknownError",
    });

    return null;
  }
}

export async function startCheckoutAction() {
  const workspace = await getBillingWorkspaceForAction();

  if ("error" in workspace) {
    redirect("/connexion?erreur=auth");
  }

  const secret = process.env.STRIPE_SECRET_KEY?.trim();
  const price = process.env.STRIPE_PRICE_ID?.trim();

  if (!secret || !price) {
    console.error("DASH_FLASH_STRIPE_CONFIGURATION_ERROR", {
      missingSecret: !secret,
      missingPrice: !price,
    });

    redirect("/abonnement?erreur=configuration");
  }

  if (!secret.startsWith("sk_") || !price.startsWith("price_")) {
    console.error("DASH_FLASH_STRIPE_INVALID_CONFIGURATION");

    redirect("/abonnement?erreur=configuration");
  }

  const isPreview = process.env.VERCEL_ENV === "preview";

  if (isPreview && !secret.startsWith("sk_test_")) {
    console.error("DASH_FLASH_STRIPE_TEST_KEY_REQUIRED");

    redirect("/abonnement?erreur=configuration");
  }

  const [
    { data: subscription, error: subscriptionError },
    { data: company, error: companyError },
    { data: auth },
  ] = await Promise.all([
    workspace.supabase
      .from("billing_subscriptions")
      .select("stripe_customer_id,stripe_subscription_id,trial_ends_at,status")
      .eq("company_id", workspace.companyId)
      .maybeSingle(),

    workspace.supabase
      .from("companies")
      .select("name,email")
      .eq("id", workspace.companyId)
      .maybeSingle(),

    workspace.supabase.auth.getUser(),
  ]);

  if (
    subscriptionError ||
    companyError ||
    !subscription ||
    !company
  ) {
    console.error("DASH_FLASH_BILLING_PROFILE_ERROR", {
      subscriptionCode: subscriptionError?.code,
      companyCode: companyError?.code,
    });

    redirect("/abonnement?erreur=profil");
  }

  if (subscription.stripe_subscription_id && ["trialing", "active", "past_due", "unpaid", "paused", "incomplete"].includes(subscription.status)) {
    redirect("/abonnement?erreur=existant");
  }

  const baseUrl = await getBillingBaseUrl();

  if (!baseUrl) {
    redirect("/abonnement?erreur=configuration");
  }

  const body = new URLSearchParams({
    mode: "subscription",
    "line_items[0][price]": price,
    "line_items[0][quantity]": "1",
    success_url: `${baseUrl}/abonnement?paiement=retour`,
    cancel_url: `${baseUrl}/abonnement?paiement=annule`,
    "metadata[company_id]": workspace.companyId,
    "subscription_data[metadata][company_id]":
      workspace.companyId,
    allow_promotion_codes: "true",
  });

  const existingCustomer = subscription.stripe_customer_id;

  if (existingCustomer) {
    body.set("customer", existingCustomer);
  } else {
    const email = auth.user?.email || company.email;

    if (email) {
      body.set("customer_email", email);
    }
  }

  if (subscription.status === "trialing" && !subscription.stripe_subscription_id && subscription.trial_ends_at) {
    const trialEnd = new Date(
      subscription.trial_ends_at
    ).getTime();

    if (Number.isFinite(trialEnd) && trialEnd > Date.now()) {
      body.set(
        "subscription_data[trial_end]",
        String(Math.floor(trialEnd / 1000))
      );
    }
  }

  const checkoutUrl = await createStripeSession(
    "checkout/sessions",
    secret,
    body
  );

  if (!checkoutUrl) {
    redirect("/abonnement?erreur=stripe");
  }

  redirect(checkoutUrl);
}

export async function openBillingPortalAction() {
  const workspace = await getBillingWorkspaceForAction();

  if ("error" in workspace) {
    redirect("/connexion?erreur=auth");
  }

  const secret = process.env.STRIPE_SECRET_KEY?.trim();

  if (!secret || !secret.startsWith("sk_")) {
    redirect("/abonnement?erreur=configuration");
  }

  if (
    process.env.VERCEL_ENV === "preview" &&
    !secret.startsWith("sk_test_")
  ) {
    redirect("/abonnement?erreur=configuration");
  }

  const { data: subscription, error } =
    await workspace.supabase
      .from("billing_subscriptions")
      .select("stripe_customer_id")
      .eq("company_id", workspace.companyId)
      .maybeSingle();

  if (error || !subscription?.stripe_customer_id) {
    redirect("/abonnement?erreur=portail");
  }

  const baseUrl = await getBillingBaseUrl();

  if (!baseUrl) {
    redirect("/abonnement?erreur=configuration");
  }

  const body = new URLSearchParams({
    customer: subscription.stripe_customer_id,
    return_url: `${baseUrl}/abonnement`,
  });

  const portalUrl = await createStripeSession(
    "billing_portal/sessions",
    secret,
    body
  );

  if (!portalUrl) {
    redirect("/abonnement?erreur=portail");
  }

  redirect(portalUrl);
}
