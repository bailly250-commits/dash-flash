
import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

type StripeObject = {
  id?: string;
  object?: string;
  customer?: string | { id?: string } | null;
  subscription?: string | { id?: string } | null;
  status?: string;
  metadata?: { company_id?: string };
  trial_end?: number | null;
  current_period_start?: number | null;
  current_period_end?: number | null;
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
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (
    !webhookSecret ||
    !stripeSecret ||
    !supabaseUrl ||
    !serviceKey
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

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  const { data: prior } = await admin
    .from("stripe_webhook_events")
    .select("processed_at")
    .eq("id", event.id)
    .maybeSingle();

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
    let companyId = object.metadata?.company_id;

    const subscriptionId =
      object.object === "subscription"
        ? object.id
        : idOf(object.subscription);

    let subscriptionObject =
      object.object === "subscription" ? object : null;

    if (
      event.type === "checkout.session.completed" &&
      subscriptionId
    ) {
      const response = await fetch(
        `https://api.stripe.com/v1/subscriptions/${encodeURIComponent(subscriptionId)}`,
        {
          headers: {
            Authorization: `Bearer ${stripeSecret}`,
          },
          cache: "no-store",
        }
      );

      if (!response.ok) {
        throw new Error(
          "Impossible de récupérer l'abonnement Stripe"
        );
      }

      subscriptionObject =
        (await response.json()) as StripeObject;

      companyId =
        companyId || subscriptionObject.metadata?.company_id;
    }

    if (!companyId && subscriptionId) {
      const { data } = await admin
        .from("billing_subscriptions")
        .select("company_id")
        .eq("stripe_subscription_id", subscriptionId)
        .maybeSingle();

      companyId = data?.company_id;
    }

    if (!companyId) {
      const customerId = idOf(object.customer);

      if (customerId) {
        const { data } = await admin
          .from("billing_subscriptions")
          .select("company_id")
          .eq("stripe_customer_id", customerId)
          .maybeSingle();

        companyId = data?.company_id;
      }
    }

    if (companyId) {
      if (
        event.type.startsWith("customer.subscription.") ||
        event.type === "checkout.session.completed"
      ) {
        const sub = subscriptionObject || object;

        const allowed = new Set([
          "trialing",
          "active",
          "past_due",
          "canceled",
          "incomplete",
          "unpaid",
          "paused",
        ]);

        const status = allowed.has(sub.status || "")
          ? sub.status
          : "incomplete";

        const item = sub.items?.data?.[0];

        const periodStart =
          item?.current_period_start ??
          sub.current_period_start;

        const periodEnd =
          item?.current_period_end ??
          sub.current_period_end;

        const { error } = await admin
          .from("billing_subscriptions")
          .upsert(
            {
              company_id: companyId,
              status,
              stripe_customer_id:
                idOf(sub.customer) || idOf(object.customer),
              stripe_subscription_id:
                subscriptionId || sub.id || null,
              stripe_price_id:
                item?.price?.id || null,
              trial_ends_at: iso(sub.trial_end),
              current_period_start: iso(periodStart),
              current_period_end: iso(periodEnd),
              cancel_at_period_end: Boolean(sub.cancel_at_period_end),
              canceled_at: iso(sub.canceled_at),
              updated_at: new Date().toISOString(),
            },
            { onConflict: "company_id" }
          );

        if (error) {
          console.error("Stripe subscription sync failed", {
            code: error.code,
            message: error.message,
            details: error.details,
            hint: error.hint,
          });

          throw new Error(
            `Échec de synchronisation de l’abonnement [${error.code}]: ${error.message}`
          );
        }
      } else if (event.type === "invoice.payment_failed") {
        const { error } = await admin
          .from("billing_subscriptions")
          .update({
            status: "past_due",
            updated_at: new Date().toISOString(),
          })
          .eq("company_id", companyId);

        if (error) {
          throw new Error(
            "Échec de mise à jour du paiement impayé"
          );
        }
      } else if (event.type === "invoice.payment_succeeded") {
        const { error } = await admin
          .from("billing_subscriptions")
          .update({
            status: "active",
            updated_at: new Date().toISOString(),
          })
          .eq("company_id", companyId);

        if (error) {
          throw new Error(
            "Échec de mise à jour du paiement confirmé"
          );
        }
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
      ignored: !companyId,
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
