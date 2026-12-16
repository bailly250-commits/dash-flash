import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

type StripeObject = {
  id?: string; object?: string; customer?: string | { id?: string } | null;
  subscription?: string | { id?: string } | null; status?: string;
  metadata?: { company_id?: string }; trial_end?: number | null;
  current_period_start?: number | null; current_period_end?: number | null;
  cancel_at_period_end?: boolean; canceled_at?: number | null; items?: { data?: Array<{ price?: { id?: string } }> };
};
type StripeEvent = { id: string; type: string; data: { object: StripeObject } };

function verifyStripeSignature(payload: string, header: string, secret: string) {
  const parts = header.split(",").map((part) => part.split("="));
  const timestamp = parts.find(([key]) => key === "t")?.[1];
  const signatures = parts.filter(([key]) => key === "v1").map(([, value]) => value);
  const timestampNumber = Number(timestamp);
  if (!timestamp || !Number.isFinite(timestampNumber) || signatures.length === 0 || Math.abs(Date.now() / 1000 - timestampNumber) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest();
  return signatures.some((signature) => {
    try { const received = Buffer.from(signature, "hex"); return received.length === expected.length && timingSafeEqual(received, expected); }
    catch { return false; }
  });
}

function iso(seconds?: number | null) { return seconds ? new Date(seconds * 1000).toISOString() : null; }
function idOf(value: string | { id?: string } | null | undefined) { return typeof value === "string" ? value : value?.id ?? null; }

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const stripeSecret = process.env.STRIPE_SECRET_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret || !stripeSecret || !supabaseUrl || !serviceKey) return NextResponse.json({ error: "Webhook non configuré" }, { status: 503 });
  const payload = await request.text();
  const signature = request.headers.get("stripe-signature") || "";
  if (!verifyStripeSignature(payload, signature, secret)) return NextResponse.json({ error: "Signature invalide" }, { status: 400 });
  let event: StripeEvent;
  try { event = JSON.parse(payload) as StripeEvent; } catch { return NextResponse.json({ error: "Payload invalide" }, { status: 400 }); }
  const admin = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const object = event.data.object;
  let companyId = object.metadata?.company_id;
  let subscriptionId = object.object === "subscription" ? object.id : idOf(object.subscription);
  let subscriptionObject = object.object === "subscription" ? object : null;
  if (event.type === "checkout.session.completed" && subscriptionId) {
    const response = await fetch(`https://api.stripe.com/v1/subscriptions/${subscriptionId}`, { headers: { Authorization: `Bearer ${stripeSecret}` }, cache: "no-store" });
    if (!response.ok) return NextResponse.json({ error: "Impossible de récupérer l'abonnement Stripe" }, { status: 502 });
    subscriptionObject = await response.json() as StripeObject;
    companyId = companyId || subscriptionObject.metadata?.company_id;
  }
  if (!companyId && subscriptionId) {
    const { data } = await admin.from("billing_subscriptions").select("company_id").eq("stripe_subscription_id", subscriptionId).maybeSingle();
    companyId = data?.company_id;
  }
  if (!companyId) {
    const customerId = idOf(object.customer);
    if (customerId) {
      const { data } = await admin.from("billing_subscriptions").select("company_id").eq("stripe_customer_id", customerId).maybeSingle();
      companyId = data?.company_id;
    }
  }
  if (!companyId) return NextResponse.json({ received: true, ignored: true });

  if (event.type.startsWith("customer.subscription.") || event.type === "checkout.session.completed") {
    const sub = subscriptionObject || object;
    const statusMap: Record<string, string> = { trialing: "trialing", active: "active", past_due: "past_due", canceled: "canceled", incomplete: "incomplete", unpaid: "unpaid", paused: "paused" };
    const stripeStatus = statusMap[sub.status || ""] || "incomplete";
    const customerId = idOf(sub.customer) || idOf(object.customer);
    const priceId = sub.items?.data?.[0]?.price?.id || null;
    const { error } = await admin.from("billing_subscriptions").upsert({
      company_id: companyId,
      status: stripeStatus,
      stripe_customer_id: customerId,
      stripe_subscription_id: subscriptionId || sub.id || null,
      stripe_price_id: priceId,
      trial_ends_at: iso(sub.trial_end),
      current_period_start: iso(sub.current_period_start),
      current_period_end: iso(sub.current_period_end),
      cancel_at_period_end: Boolean(sub.cancel_at_period_end),
      canceled_at: iso(sub.canceled_at),
      updated_at: new Date().toISOString(),
    }, { onConflict: "company_id" });
    if (error) return NextResponse.json({ error: "Échec de synchronisation de l'abonnement" }, { status: 500 });
  } else if (event.type === "invoice.payment_failed") {
    await admin.from("billing_subscriptions").update({ status: "past_due", updated_at: new Date().toISOString() }).eq("company_id", companyId);
  } else if (event.type === "invoice.payment_succeeded") {
    await admin.from("billing_subscriptions").update({ status: "active", updated_at: new Date().toISOString() }).eq("company_id", companyId);
  }
  return NextResponse.json({ received: true });
}
