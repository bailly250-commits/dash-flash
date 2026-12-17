"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getWorkspaceForAction } from "@/lib/supabase/workspace";

function billingBaseUrl(origin: string) {
  const configured = process.env.APP_URL?.trim();

  const previewUrl = process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "";

  const isPreview =
    process.env.VERCEL_ENV === "preview";

  return (
    isPreview ? previewUrl || origin : configured || origin
  ).replace(/\/$/, "");
}

type StripeResponse = {
  url?: string;
  error?: {
    type?: string;
    code?: string;
    param?: string;
  };
};

function logStripeError(
  operation: string,
  status: number,
  result: StripeResponse,
  requestId: string | null
) {
  console.error("DASH_FLASH_STRIPE_ERROR", {
    operation,
    status,
    type: result.error?.type,
    code: result.error?.code,
    param: result.error?.param,
    requestId,
  });
}

export async function startCheckoutAction() {
  const workspace = await getWorkspaceForAction();

  if ("error" in workspace) {
    redirect("/connexion?erreur=auth");
  }

  const secret = process.env.STRIPE_SECRET_KEY;
  const price = process.env.STRIPE_PRICE_ID;

  if (
    !secret ||
    !price ||
    !price.startsWith("price_") ||
    !secret.startsWith("sk_")
  ) {
    console.error("DASH_FLASH_STRIPE_CONFIGURATION_ERROR");
    redirect("/abonnement?erreur=configuration");
  }

  const [
    { data: subscription },
    { data: company },
    { data: auth },
  ] = await Promise.all([
    workspace.supabase
      .from("billing_subscriptions")
      .select(
        "stripe_customer_id,trial_ends_at,status"
      )
      .eq("company_id", workspace.companyId)
      .maybeSingle(),

    workspace.supabase
      .from("companies")
      .select("name,email")
      .eq("id", workspace.companyId)
      .maybeSingle(),

    workspace.supabase.auth.getUser(),
  ]);

  if (!subscription || !company) {
    redirect("/abonnement?erreur=profil");
  }

  const requestHeaders = await headers();

  const origin =
    requestHeaders.get("origin") ||
    process.env.APP_URL ||
    "";

  const baseUrl = billingBaseUrl(origin);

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

  if (subscription.stripe_customer_id) {
    body.set(
      "customer",
      subscription.stripe_customer_id
    );
  } else {
    const email = auth.user?.email || company.email;

    if (email) {
      body.set("customer_email", email);
    }
  }

  if (subscription.trial_ends_at) {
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

  let checkoutUrl: string | undefined;

  try {
    const response = await fetch(
      "https://api.stripe.com/v1/checkout/sessions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secret}`,
          "Content-Type":
            "application/x-www-form-urlencoded",
        },
        body,
        cache: "no-store",
      }
    );

    const result =
      (await response.json()) as StripeResponse;

    if (!response.ok || !result.url) {
      logStripeError(
        "checkout",
        response.status,
        result,
        response.headers.get("request-id")
      );
    } else {
      checkoutUrl = result.url;
    }
  } catch {
    console.error(
      "DASH_FLASH_STRIPE_NETWORK_ERROR",
      { operation: "checkout" }
    );
  }

  if (!checkoutUrl) {
    redirect("/abonnement?erreur=stripe");
  }

  redirect(checkoutUrl);
}

export async function openBillingPortalAction() {
  const workspace = await getWorkspaceForAction();

  if ("error" in workspace) {
    redirect("/connexion?erreur=auth");
  }

  const secret = process.env.STRIPE_SECRET_KEY;

  if (!secret) {
    redirect("/abonnement?erreur=configuration");
  }

  const { data: subscription } =
    await workspace.supabase
      .from("billing_subscriptions")
      .select("stripe_customer_id")
      .eq("company_id", workspace.companyId)
      .maybeSingle();

  if (!subscription?.stripe_customer_id) {
    redirect("/abonnement?erreur=portail");
  }

  const requestHeaders = await headers();

  const origin =
    requestHeaders.get("origin") ||
    process.env.APP_URL ||
    "";

  const baseUrl = billingBaseUrl(origin);

  if (!baseUrl) {
    redirect("/abonnement?erreur=configuration");
  }

  const body = new URLSearchParams({
    customer: subscription.stripe_customer_id,
    return_url: `${baseUrl}/abonnement`,
  });

  let portalUrl: string | undefined;

  try {
    const response = await fetch(
      "https://api.stripe.com/v1/billing_portal/sessions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secret}`,
          "Content-Type":
            "application/x-www-form-urlencoded",
        },
        body,
        cache: "no-store",
      }
    );

    const result =
      (await response.json()) as StripeResponse;

    if (!response.ok || !result.url) {
      logStripeError(
        "billing_portal",
        response.status,
        result,
        response.headers.get("request-id")
      );
    } else {
      portalUrl = result.url;
    }
  } catch {
    console.error(
      "DASH_FLASH_STRIPE_NETWORK_ERROR",
      { operation: "billing_portal" }
    );
  }

  if (!portalUrl) {
    redirect("/abonnement?erreur=portail");
  }

  redirect(portalUrl);
}
