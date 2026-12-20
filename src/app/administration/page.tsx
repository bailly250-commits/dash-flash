import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@supabase/supabase-js";
import { connection } from "next/server";
import { BrandLogo } from "@/components/brand-logo";
import { canAccessAdministration } from "@/lib/admin-access";
import { getSupabaseServiceEnvironment } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

export const instant = false;
export const metadata: Metadata = {
  title: "Administration",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function AdministrationPage() {
  await connection();
  const client = await createSupabaseServerClient();
  if (!client) notFound();
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !canAccessAdministration(user, process.env.DASH_FLASH_ADMIN_USER_ID)) notFound();

  // Access to a service role client is granted only after verifying the configured owner.
  // Never send that client, secrets, customer identities or other tenants' records to the browser.
  const env = getSupabaseServiceEnvironment();
  if (!env) notFound();
  const admin = createClient<Database>(env.url, env.serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const result = await Promise.all([
    admin.from("billing_subscriptions").select("id", { count: "exact", head: true }),
    ...(["trialing", "active", "past_due", "canceled", "incomplete", "unpaid", "paused"] as const).map(status =>
      admin.from("billing_subscriptions").select("id", { count: "exact", head: true }).eq("status", status),
    ),
  ]);
  if (result.some(r => r.error || typeof r.count !== "number")) {
    throw new Error("Impossible de charger les compteurs d’administration.");
  }
  const names = ["Espaces enregistrés", "Statut essai", "Statut actif", "Paiement à régulariser", "Résiliés", "À configurer", "Impayés", "En pause"];

  return (
    <main className="mx-auto max-w-4xl px-5 py-8">
      <BrandLogo className="h-10 w-auto" />
      <h1 className="mt-7 text-3xl font-bold text-slate-950">Administration</h1>
      <p className="mt-2 text-sm text-slate-600">Vue d’ensemble des statuts d’abonnement enregistrés. Les dates d’échéance sont contrôlées séparément avant tout accès aux outils.</p>
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {result.map((item, index) => (
          <section key={names[index]} className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-medium text-slate-600">{names[index]}</h2>
            <p className="mt-2 text-3xl font-bold text-slate-950">{item.count}</p>
          </section>
        ))}
      </div>
      <p className="mt-6 text-sm text-slate-600">Lecture seule. La gestion des paiements et des comptes reste dans Stripe et Supabase.</p>
      <Link href="/abonnement" className="mt-5 inline-block text-sm font-semibold text-blue-800">Retour à mon compte</Link>
    </main>
  );
}
