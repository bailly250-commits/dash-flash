
import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { getSupabaseServiceEnvironment } from "@/lib/supabase/env";
import { isStripeKeyForEnvironment } from "@/lib/stripe-mode";

type StripeObject = {
  id?: string;
  object?: string;
  customer?: string | { id?: string } | null;
  subscription?: string | { id?: string } | null;
  status?: string;
  metadata?: { company_id?: string };
  trial_end?: number | null;
  ended_at?: number | null;
  livemode?: boolean;
  parent?: { subscription_details?: { subscription?: string | { id?: string } | null } | null } | null;
  current_period_start?: number | null;
  current_period_end?: number | null;
  cancel_at?: number | null;
  cancel_at_period_end?: boolean;
  canceled_at?: number | null;
  items?: {
    data?: Array<{
      price?: { id?: string };
      current_period_start?: number | null;
      current_period_end?: number | null;
    }>;
  };
};

type StripeEvent = {
  id: string;
  type: string;
  created: number;
  livemode?: boolean;
  data: { object: StripeObject };
};

function verifyStripeSignature(
  payload: string,
  header: string,
  secret: string
) {
  const parts = header.split(",").map((part) => part.split("="));
  const timestamp = parts.find(([key]) => key === "t")?.[1];
  const signatures = parts
    .filter(([key]) => key === "v1")
    .map(([, value]) => value);

  const timestampNumber = Number(timestamp);

  if (
    !timestamp ||
    !Number.isFinite(timestampNumber) ||
    signatures.length === 0 ||
    Math.abs(Date.now() / 1000 - timestampNumber) > 300
  ) {
    return false;
  }

  const expected = createHmac("sha256", secret)
    .update(`${timestamp}.${payload}`)
    .digest();

  return signatures.some((signature) => {
    try {
      const received = Buffer.from(signature, "hex");
      return (
        received.length === expected.length &&
        timingSafeEqual(received, expected)
      );
    } catch {
      return false;
    }
  });
}

function iso(seconds?: number | null) {
  return seconds
    ? new Date(seconds * 1000).toISOString()
    : null;
}

function idOf(
  value: string | { id?: string } | null | undefined
) {
  return typeof value === "string"
    ? value
    : value?.id ?? null;
}

export async function POST(request: Request) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const stripeSecret = process.env.STRIPE_SECRET_KEY;
  const supabaseEnvironment = getSupabaseServiceEnvironment();

  if (
    !webhookSecret ||
    !stripeSecret ||
    !supabaseEnvironment
  ) {
    return NextResponse.json(
      { error: "Webhook non configuré" },
      { status: 503 }
    );
  }

  const payload = await request.text();

  if (
    !verifyStripeSignature(
      payload,
      request.headers.get("stripe-signature") || "",
      webhookSecret
    )
  ) {
    return NextResponse.json(
      { error: "Signature invalide" },
      { status: 400 }
    );
  }

  let event: StripeEvent;

  try {
    event = JSON.parse(payload) as StripeEvent;
  } catch {
    return NextResponse.json(
      { error: "Payload invalide" },
      { status: 400 }
    );
  }

  if (!event.id || !event.type || !event.data?.object) {
    return NextResponse.json(
      { error: "Événement incomplet" },
      { status: 400 }
    );
  }

  const isLive = process.env.VERCEL_ENV === "production";
  if (!isStripeKeyForEnvironment(stripeSecret, process.env.VERCEL_ENV)) {
    return NextResponse.json({ error: "Clé Stripe incompatible avec l’environnement" }, { status: 503 });
  }
  if (typeof event.livemode !== "boolean" || event.livemode !== isLive) {
    return NextResponse.json({ error: "Mode Stripe incompatible" }, { status: 400 });
  }

  const admin = createClient(supabaseEnvironment.url, supabaseEnvironment.serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  const { data: prior, error: priorError } = await admin
    .from("stripe_webhook_events")
    .select("processed_at")
    .eq("id", event.id)
    .maybeSingle();

  if (priorError) return NextResponse.json({ error: "Journal webhook indisponible" }, { status: 500 });

  if (prior?.processed_at) {
    return NextResponse.json({
      received: true,
      duplicate: true,
    });
  }

  if (!prior) {
    const { error: logError } = await admin
      .from("stripe_webhook_events")
      .insert({
        id: event.id,
        event_type: event.type,
        event_created_at: iso(event.created),
      });

    if (logError && logError.code !== "23505") {
      return NextResponse.json(
        { error: "Journal webhook indisponible" },
        { status: 500 }
      );
    }
  }

  try {
    const object = event.data.object;
    let ignored = true;
    const relevant =
      event.type === "checkout.session.completed" ||
      event.type.startsWith("customer.subscription.") ||
      event.type === "invoice.payment_failed" ||
      event.type === "invoice.payment_succeeded" ||
      event.type === "invoice.paid";

    const subscriptionId = object.object === "subscription"
      ? object.id
      : idOf(object.subscription) || idOf(object.parent?.subscription_details?.subscription);

    // Invoices are not subscription states. Fetch the current authoritative
    // subscription for every relevant event, including delayed payment events.
    if (relevant && subscriptionId) {
      const companyHint = object.metadata?.company_id;
      const query = admin.from("billing_subscriptions")
        .select("company_id,status,stripe_customer_id,stripe_subscription_id,trial_ends_at,updated_at");
      const { data: initial, error: lookupError } = await (
        companyHint ? query.eq("company_id", companyHint) : query.eq("stripe_subscription_id", subscriptionId)
      ).maybeSingle();
      if (lookupError) throw new Error(`Lecture abonnement [${lookupError.code}]`);

      let existing = initial;
      const retrieve = async () => {
        const response = await fetch(
          `https://api.stripe.com/v1/subscriptions/${encodeURIComponent(subscriptionId)}`,
          { headers: { Authorization: `Bearer ${stripeSecret}` }, cache: "no-store" },
        );
        if (!response.ok) throw new Error("Impossible de récupérer l’abonnement Stripe");
        const sub = (await response.json()) as StripeObject;
        if (sub.id !== subscriptionId || sub.object !== "subscription" ||
            sub.livemode !== isLive || !sub.status) {
          throw new Error("Abonnement Stripe incohérent");
        }
        return { ...sub, status: sub.status };
      };
      let sub = await retrieve();
      if (!existing && sub.metadata?.company_id) {
        const result = await admin.from("billing_subscriptions")
          .select("company_id,status,stripe_customer_id,stripe_subscription_id,trial_ends_at,updated_at")
          .eq("company_id", sub.metadata.company_id).maybeSingle();
        if (result.error) throw new Error(`Lecture abonnement [${result.error.code}]`);
        existing = result.data;
        // Get a fresh snapshot after reading the row used for compare-and-swap.
        if (existing) sub = await retrieve();
      }
      if (!existing) throw new Error("Entreprise de l’abonnement introuvable");
      if (sub.metadata?.company_id && sub.metadata.company_id !== existing.company_id) {
        throw new Error("Entreprise Stripe incohérente");
      }
      const item = sub.items?.data?.[0];
      const customerId = idOf(sub.customer);
      if (!customerId || (existing.stripe_customer_id && existing.stripe_customer_id !== customerId)) {
        throw new Error("Client Stripe incompatible avec l’entreprise");
      }

      const differentSubscription = existing.stripe_subscription_id &&
        existing.stripe_subscription_id !== subscriptionId;
      // A late event from the previous subscription cannot overwrite a new
      // active subscription. A new subscription can replace an ended one.
      const canReplace = event.type === "checkout.session.completed" &&
        existing.status === "canceled" && ["trialing", "active", "incomplete", "past_due"].includes(sub.status);
      if (!differentSubscription || canReplace) {
        const allowed = new Set(["trialing", "active", "past_due", "canceled", "incomplete", "unpaid", "paused"]);
        const configuredPrice = process.env.STRIPE_PRICE_ID?.trim();
        if (!configuredPrice) throw new Error("Tarif Stripe non configuré");
        const priceMatches = sub.items?.data?.length === 1 && item?.price?.id === configuredPrice;
        const status = sub.status === "incomplete_expired" ? "canceled"
          : !priceMatches && ["trialing", "active"].includes(sub.status) ? "incomplete"
          : allowed.has(sub.status) ? sub.status : "incomplete";
        // Keep the correct item-based billing dates confirmed in the earlier tests.
        const periodStart = item?.current_period_start ?? sub.current_period_start;
        const periodEnd = item?.current_period_end ?? sub.current_period_end;
        // Flexible billing can schedule cancellation using cancel_at alone.
        // Never extend a paid period just because cancellation is scheduled later.
        const cancelAt = typeof sub.cancel_at === "number" && Number.isFinite(sub.cancel_at) && sub.cancel_at > 0
          ? sub.cancel_at : null;
        const effectivePeriodEnd = periodEnd && cancelAt !== null
          ? Math.min(periodEnd, cancelAt) : periodEnd;
        const effectiveTrialEnd = status === "trialing" && sub.trial_end && cancelAt !== null
          ? Math.min(sub.trial_end, cancelAt) : sub.trial_end;
        const cancellationScheduled = status !== "canceled" && (
          sub.cancel_at_period_end === true ||
          (cancelAt !== null && ((periodEnd != null && cancelAt <= periodEnd) ||
            (status === "trialing" && sub.trial_end != null && cancelAt <= sub.trial_end)))
        );
        const { data: updated, error } = await admin
          .from("billing_subscriptions")
          .update({
            status,
            stripe_customer_id: customerId,
            stripe_subscription_id: subscriptionId,
            stripe_price_id: item?.price?.id || null,
            trial_ends_at: iso(effectiveTrialEnd) ?? existing.trial_ends_at,
            current_period_start: iso(periodStart),
            current_period_end: iso(effectivePeriodEnd),
            cancel_at_period_end: cancellationScheduled,
            canceled_at: status === "canceled" ? iso(sub.ended_at ?? sub.canceled_at) : null,
            updated_at: new Date(Math.max(Date.now(), Date.parse(existing.updated_at) + 1)).toISOString(),
          })
          .eq("company_id", existing.company_id)
          .eq("updated_at", existing.updated_at)
          .select("company_id")
          .maybeSingle();
        if (error) {
          console.error("Stripe subscription sync failed", { code: error.code, message: error.message });
          throw new Error(`Échec de synchronisation de l’abonnement [${error.code}]: ${error.message}`);
        }
        // Concurrent writes lead to a retry instead of overwriting newer data.
        if (!updated) throw new Error("Abonnement modifié simultanément : réessayer");
        ignored = false;
      }
    }

    const { error: doneError } = await admin
      .from("stripe_webhook_events")
      .update({
        processed_at: new Date().toISOString(),
        last_error: null,
      })
      .eq("id", event.id);

    if (doneError) {
      throw new Error(
        "Impossible de marquer l'événement comme traité"
      );
    }

    return NextResponse.json({
      received: true,
      ignored,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Erreur webhook";

    await admin
      .from("stripe_webhook_events")
      .update({ last_error: message })
      .eq("id", event.id);

    return NextResponse.json(
      { error: "Traitement webhook à réessayer" },
      { status: 500 }
    );
  }
}
