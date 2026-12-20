import Link from "next/link";
import type { Metadata } from "next";
import { BrandLogo } from "@/components/brand-logo";
import { ConfirmationForm } from "./confirmation-form";

export const instant = false;
export const metadata: Metadata = {
  title: "Confirmation de votre adresse e-mail",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default async function ConfirmationPage({ searchParams }: {
  searchParams: Promise<{ token_hash?: string | string[] }>;
}) {
  const { token_hash: token } = await searchParams;
  const tokenHash = typeof token === "string" && token.length >= 20 && token.length <= 512
    ? token : undefined;
  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-12">
      <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
        <BrandLogo className="h-12 w-auto" />
        <h1 className="mt-8 text-3xl font-bold tracking-tight text-slate-950">
          {tokenHash ? "Confirmez votre adresse e-mail" : "Renvoyer le lien de confirmation"}
        </h1>
        <p className="mb-6 mt-2 text-sm text-slate-600">
          {tokenHash ? "Confirmez votre adresse pour terminer votre inscription, puis connectez-vous." :
            "Indiquez l’adresse utilisée lors de votre inscription à DASH FLASH."}
        </p>
        {token !== undefined && !tokenHash &&
          <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">
            Lien invalide. Demandez un nouveau lien.
          </p>}
        <ConfirmationForm tokenHash={tokenHash} />
        {tokenHash && <Link href="/confirmer-email" className="mt-5 block text-center text-sm font-semibold text-blue-800">
          Demander un nouveau lien
        </Link>}
        <Link href="/connexion" className="mt-5 block text-center text-sm font-semibold text-blue-800">
          Retour à la connexion
        </Link>
        <Link href="/mot-de-passe-oublie" className="mt-4 block text-center text-sm font-semibold text-blue-800">
          Mot de passe oublié ?
        </Link>
      </section>
    </main>
  );
}
