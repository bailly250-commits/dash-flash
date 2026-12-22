import type { Metadata } from "next";
import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { WhatsAppSupport } from "@/components/whatsapp-support";
import { type MarketingPage, marketingPages, SITE_URL } from "@/lib/marketing-pages";

export function topicMetadata(page: MarketingPage): Metadata {
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: page.path },
    openGraph: {
      title: page.title + " | DASH FLASH",
      description: page.description,
      url: SITE_URL + page.path,
      siteName: "DASH FLASH",
      locale: "fr_FR",
      type: "website",
      images: [{ url: "/decouvrir/opengraph-image", width: 1200, height: 630, alt: "DASH FLASH — Devis, factures et gestion quotidienne" }],
    },
    twitter: {
      card: "summary_large_image",
      title: page.title + " | DASH FLASH",
      description: page.description,
      images: ["/decouvrir/opengraph-image"],
    },
  };
}

const primary = "inline-flex min-h-12 items-center justify-center rounded-xl bg-blue-700 px-5 py-3 text-center font-bold text-white hover:bg-blue-800";
const secondary = "inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-center font-semibold text-slate-900 hover:bg-slate-50";

export function MarketingTopicPage({ page }: { page: MarketingPage }) {
  return (
    <main className="min-h-screen bg-white text-slate-950">
      <header className="border-b border-slate-200">
        <nav aria-label="Navigation principale" className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link href="/decouvrir" aria-label="DASH FLASH, accueil"><BrandLogo className="h-10 w-auto" /></Link>
          <div className="flex flex-wrap items-center gap-4 text-sm font-semibold text-slate-700">
            <Link href="/decouvrir#fonctionnalites">Fonctionnalités</Link>
            <Link href="/decouvrir#tarif">Tarif</Link>
            <Link href="/connexion" className={secondary}>Connexion</Link>
          </div>
        </nav>
      </header>
      <section className="border-b border-slate-200 bg-slate-50">
        <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
          <Link href="/decouvrir" className="text-sm font-semibold text-blue-800 hover:underline">Accueil DASH FLASH</Link>
          <p className="mt-8 font-bold text-blue-700">{page.eyebrow}</p>
          <h1 className="mt-4 max-w-4xl text-4xl font-black leading-tight tracking-tight sm:text-5xl lg:text-6xl">{page.heading}</h1>
          <p className="mt-6 max-w-3xl text-lg leading-8 text-slate-600">{page.intro}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/connexion#inscription" className={primary}>Essayer gratuitement</Link>
            <Link href="/aide" className={secondary}>Voir la démonstration</Link>
          </div>
          <p className="mt-4 text-sm leading-6 text-slate-600">14 jours d’essai gratuit · Sans carte bancaire à l’inscription</p>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
        <h2 className="max-w-3xl text-3xl font-bold tracking-tight">{page.workflowTitle}</h2>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2">
          {page.workflow.map((step, index) => (
            <li key={step.title} className="rounded-2xl border border-slate-200 p-6">
              <span className="inline-grid h-10 w-10 place-items-center rounded-xl bg-blue-50 font-bold text-blue-800">{index + 1}</span>
              <h3 className="mt-4 text-lg font-bold">{step.title}</h3>
              <p className="mt-2 leading-7 text-slate-600">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="border-y border-slate-200 bg-slate-50">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 sm:px-8 md:grid-cols-[1.2fr_0.8fr]">
          <div>
            <h2 className="text-2xl font-bold">{page.exampleTitle}</h2>
            <p className="mt-4 leading-8 text-slate-600">{page.example}</p>
          </div>
          <div className="rounded-2xl bg-slate-900 p-6 text-white">
            <h3 className="text-lg font-bold">Bonnes habitudes</h3>
            <ul className="mt-4 space-y-3 text-sm leading-6 text-slate-200">
              {page.tips.map((tip) => <li key={tip} className="flex gap-3"><span aria-hidden="true" className="text-blue-300">✓</span>{tip}</li>)}
            </ul>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
        <h2 className="text-3xl font-bold">Questions fréquentes</h2>
        <div className="mt-6 grid gap-4">
          {page.questions.map((faq) => (
            <div key={faq.question} className="rounded-2xl border border-slate-200 p-5">
              <h3 className="font-bold">{faq.question}</h3>
              <p className="mt-2 leading-7 text-slate-600">{faq.answer}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="border-y border-slate-200 bg-slate-50">
        <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
          <h2 className="text-2xl font-bold">Essayez DASH FLASH</h2>
          <p className="mt-3 max-w-3xl leading-7 text-slate-600">14 jours d’essai gratuit. DASH FLASH Pro est réservé aux usages professionnels en France, avec un SIRET actif vérifié. La formule est proposée à 19,90 € par mois ; le montant et les éventuelles taxes sont affichés avant toute souscription.</p>
          <div className="mt-6 flex flex-wrap gap-3"><Link href="/connexion#inscription" className={primary}>Créer mon compte professionnel</Link><WhatsAppSupport /></div>
        </div>
      </section>
      <footer className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
        <p className="font-bold">Découvrir aussi</p>
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold text-blue-800">
          <Link href="/decouvrir">DASH FLASH — Toutes les fonctionnalités</Link>
          {marketingPages.filter((other) => other.path !== page.path).map((other) => <Link key={other.path} href={other.path}>{other.title}</Link>)}
          <Link href="/aide">Mode d’emploi</Link>
        </div>
      </footer>
    </main>
  );
}
