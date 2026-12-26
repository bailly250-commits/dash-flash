import {LegalLinks} from "@/components/legal-links";
import type { Metadata } from "next";
import Link from "next/link";
import { getSupabaseConfigurationIssue } from "@/lib/supabase/env";
import { BrandLogo } from "@/components/brand-logo";
import { WhatsAppSupport } from "@/components/whatsapp-support";
import { SignInForm, SignUpForm } from "@/components/auth-forms";

export const instant = false;
export const metadata: Metadata = { title: "Connexion et inscription", robots: { index: false, follow: true } };

type ConnectionPageProps = {
  searchParams: Promise<{ erreur?: string; inscription?: string; motdepasse?: string; email?: string }>;
};

const errorMessages: Record<string, string> = {
  auth: "Connectez-vous pour accéder à votre espace.",
  configuration: "L’accès à l’application est fermé tant que Supabase n’est pas configuré.",
};

export default async function ConnectionPage({
  searchParams,
}: ConnectionPageProps) {
  const [params, configurationIssue] = await Promise.all([
    searchParams,
    Promise.resolve(getSupabaseConfigurationIssue()),
  ]);
  const message = configurationIssue
    ? configurationIssue === "missing"
      ? "Configuration Supabase absente ou incomplète. Ajoutez les variables indiquées dans .env.example pour activer Dash Flash."
      : "Configuration Supabase invalide. Vérifiez l’URL du projet et la clé publishable."
    : params.erreur
      ? errorMessages[params.erreur] ?? "La connexion a échoué. Réessayez."
      : null;

  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-12">
      <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
        <Link href="/" aria-label="Retour à l’accueil">
          <BrandLogo className="h-12 w-auto" />
        </Link>
        <h1 className="mt-8 text-3xl font-bold tracking-tight text-slate-950">
          Connexion
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Devis, factures, clients et gestion quotidienne pour les indépendants et les entreprises.
        </p>
        {message ? (
          <div
            role="alert"
            className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950"
          >
            {message}
          </div>
        ) : null}
        {!configurationIssue ? (
          <div className="mt-8 space-y-8">
            {params.inscription === "confirmee" ? (
              <p
                role="status"
                className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-900"
              >
                Si votre inscription nécessite une confirmation, un e-mail vous sera envoyé. Si vous avez déjà un compte, connectez-vous ou réinitialisez votre mot de passe.
              </p>
            ) : null}
            {params.email === "confirme" && (
              <p role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-900">
                Adresse e-mail confirmée. Vous pouvez maintenant vous connecter.
              </p>
            )}
            {params.motdepasse === "modifie" && (
              <p role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-900">
                Mot de passe modifié. Connectez-vous avec votre nouveau mot de passe.
              </p>
            )}
            <section>
              <h2 className="mb-4 text-lg font-semibold">Se connecter</h2>
              <SignInForm />
              <Link href="/mot-de-passe-oublie" className="mt-4 block text-center text-sm font-semibold text-blue-800">
                Mot de passe oublié ?
              </Link>
              <Link href="/confirmer-email" className="mt-3 block text-center text-sm font-semibold text-blue-800">
                Renvoyer l’e-mail de confirmation
              </Link>
            </section>
            <section id="inscription" className="scroll-mt-6 border-t border-slate-200 pt-7">
              <h2 className="mb-1 text-lg font-semibold">Créer un compte</h2>
              <p className="mb-4 text-sm text-slate-600">
                DASH FLASH Pro est réservé aux usages professionnels en France, avec un SIRET actif vérifié. Gérez votre activité et établissez des devis et factures pour vos clients, professionnels ou particuliers.
              </p>
              <p className="mb-4 rounded-xl bg-blue-50 p-3 text-sm leading-6 text-blue-950">
                14 jours d’essai gratuit, sans carte bancaire à l’inscription.
                Ensuite, souscrivez si vous le souhaitez à la formule à 19,90 € par mois.
              </p>
              <SignUpForm />
            </section>
          </div>
        ) : null}
        <div className="mt-7 border-t border-slate-200 pt-5">
          <Link href="/aide" className="mb-3 inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-slate-300 px-4 text-sm font-semibold text-blue-800">Découvrir Dash Flash · Mode d’emploi</Link>
          <WhatsAppSupport className="w-full" /><div className="mt-4"><LegalLinks/></div>
        </div>
      </section>
    </main>
  );
}
