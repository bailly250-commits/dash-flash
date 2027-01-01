import {LegalLinks} from "@/components/legal-links";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { WhatsAppSupport } from "@/components/whatsapp-support";
import { marketingPages, SITE_URL } from "@/lib/marketing-pages";

const title = "Logiciel de devis et factures pour artisans";
const description = "Créez vos devis et factures PDF sur mobile, gérez vos chantiers, clients et rendez-vous. DASH FLASH : 14 jours d’essai gratuit, puis 19,90 €/mois.";

// Public brand and software information only; never use account or customer data.
const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", "@id": SITE_URL + "/#website", name: "DASH FLASH", alternateName: "DashFlash", url: SITE_URL + "/", inLanguage: "fr-FR", publisher: { "@id": SITE_URL + "/#organization" } },
    { "@type": "Organization", "@id": SITE_URL + "/#organization", name: "DASH FLASH", url: SITE_URL + "/", logo: { "@type": "ImageObject", url: SITE_URL + "/dash-flash-logo.svg" } },
    { "@type": "WebPage", "@id": SITE_URL + "/decouvrir#webpage", url: SITE_URL + "/decouvrir", name: title, description, inLanguage: "fr-FR", isPartOf: { "@id": SITE_URL + "/#website" }, mainEntity: { "@id": SITE_URL + "/#application" } },
    { "@type": "WebApplication", "@id": SITE_URL + "/#application", name: "DASH FLASH", url: SITE_URL + "/decouvrir", description, applicationCategory: "BusinessApplication", operatingSystem: "Web", browserRequirements: "Connexion Internet et navigateur web", inLanguage: "fr-FR", publisher: { "@id": SITE_URL + "/#organization" }, offers: { "@type": "Offer", price: "19.90", priceCurrency: "EUR", url: SITE_URL + "/decouvrir#tarif", description: "Abonnement mensuel, 14 jours d’essai gratuit. Montant et éventuelles taxes précisés avant souscription." } },
  ],
};

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/decouvrir" },
  openGraph: {
    title: "DASH FLASH — " + title,
    description,
    url: "/decouvrir",
    siteName: "DASH FLASH",
    locale: "fr_FR",
    type: "website",
    images: [{ url: "/decouvrir/opengraph-image", width: 1200, height: 630, alt: "DASH FLASH — Devis, factures et gestion quotidienne" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "DASH FLASH — " + title,
    description,
    images: ["/decouvrir/opengraph-image"],
  },
};

const features = [
  { icon: "D", title: "Devis", text: "Préparez vos propositions, exportez vos PDF et retrouvez les devis à relancer." },
  { icon: "€", title: "Factures et paiements", text: "Suivez vos factures, échéances, encaissements et montants restant à récupérer." },
  { icon: "C", title: "Clients", text: "Centralisez les coordonnées de vos clients professionnels et particuliers." },
  { icon: "A", title: "Agenda", text: "Planifiez vos interventions et retrouvez vos rendez-vous en un coup d’œil." },
  { icon: "Ch", title: "Chantiers", text: "Organisez les tâches, les dates et l’avancement de vos projets." },
  { icon: "F", title: "Flash Pilote", text: "Retrouvez les priorités du jour sur un tableau de bord unique." },
];

const primary = "inline-flex min-h-12 items-center justify-center rounded-xl bg-blue-700 px-5 py-3 text-center font-bold text-white transition-colors hover:bg-blue-800";
const secondary = "inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-center font-semibold text-slate-900 hover:bg-slate-50";

export default function DiscoveryPage() {
  return (
    <main className="min-h-screen bg-white text-slate-950">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <header className="border-b border-slate-200">
        <nav aria-label="Navigation principale" className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link href="/decouvrir" aria-label="DASH FLASH, accueil"><BrandLogo className="h-10 w-auto" /></Link>
          <div className="flex flex-wrap items-center gap-3 text-sm font-semibold text-slate-700 sm:gap-6">
            <a href="#fonctionnalites" className="hidden hover:text-blue-700 sm:inline">Fonctionnalités</a>
            <a href="#metiers" className="hover:text-blue-700">Métiers</a>
            <a href="#tarif" className="hover:text-blue-700">Tarif</a>
            <Link href="/connexion" className="rounded-xl border border-slate-300 px-4 py-2.5 text-slate-950 hover:bg-slate-50">Connexion</Link>
          </div>
        </nav>
      </header>

      <section className="overflow-hidden border-b border-slate-200 bg-slate-50">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-12 sm:px-8 sm:py-16 md:grid-cols-[1.15fr_0.85fr] lg:gap-16 lg:py-20">
          <div>
            <p className="font-bold text-blue-700">Pour les artisans et les indépendants</p>
            <h1 className="mt-4 text-4xl font-black leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">Logiciel de devis et factures<br/><span className="text-blue-700">pour artisans.</span></h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">Préparez vos devis et factures PDF depuis votre téléphone ou votre ordinateur, planifiez vos interventions et suivez vos chantiers. DASH FLASH réunit les outils de gestion dont les artisans, auto-entrepreneurs et petites entreprises de services ont besoin au quotidien.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/connexion#inscription" className={primary}>Essayer gratuitement</Link>
              <Link href="/aide" className={secondary}>Voir la démonstration</Link>
            </div>
            <p className="mt-4 text-sm leading-6 text-slate-600">14 jours d’essai gratuit · Sans carte bancaire à l’inscription</p>
          </div>
          <figure className="relative flex flex-col items-center overflow-hidden rounded-[2rem] bg-slate-900 px-6 pt-8 shadow-xl sm:px-10">
            <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-20 h-80 w-80 rounded-full bg-blue-600/30 blur-3xl" />
            <Image src="/decouvrir/flash-pilote-demo.png" alt="Capture de démonstration du tableau de bord Flash Pilote, avec les montants à récupérer et les devis à relancer" width={780} height={1520} priority sizes="(max-width: 768px) 260px, 310px" className="relative h-auto w-full max-w-[310px] rounded-[1.6rem] border-[7px] border-slate-700 shadow-2xl" />
            <figcaption className="relative py-4 text-center text-xs text-slate-300">Aperçu de l’application · Données fictives</figcaption>
          </figure>
        </div>
      </section>

      <section id="fonctionnalites" className="mx-auto max-w-6xl scroll-mt-6 px-5 py-16 sm:px-8">
        <h2 className="max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">Devis PDF, facturation et gestion de chantier</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <article key={feature.title} className="rounded-2xl border border-slate-200 bg-white p-6">
              <span aria-hidden="true" className="inline-grid h-11 w-11 place-items-center rounded-xl bg-blue-50 text-lg font-black text-blue-800">{feature.icon}</span>
              <h3 className="mt-4 text-lg font-bold">{feature.title}</h3>
              <p className="mt-2 leading-7 text-slate-600">{feature.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16 sm:px-8">
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Du devis au règlement : un exemple sur le terrain</h2>
        <p className="mt-4 max-w-3xl leading-7 text-slate-600">Un client vous appelle pour une intervention. Au lieu de disperser les informations entre carnet, messages et fichiers, regroupez votre suivi en trois étapes.</p>
        <div className="mt-7 grid gap-4 sm:grid-cols-3">
          <article className="rounded-2xl border border-slate-200 p-6"><h3 className="text-lg font-bold">Préparer le devis</h3><p className="mt-2 leading-7 text-slate-600">Créez la fiche client, détaillez matériel et main-d’œuvre, vérifiez vos montants et exportez votre devis en PDF.</p></article>
          <article className="rounded-2xl border border-slate-200 p-6"><h3 className="text-lg font-bold">Organiser l’intervention</h3><p className="mt-2 leading-7 text-slate-600">Notez la date dans l’agenda. Pour les travaux sur plusieurs jours, suivez les tâches et leur avancement dans Chantiers.</p></article>
          <article className="rounded-2xl border border-slate-200 p-6"><h3 className="text-lg font-bold">Facturer et suivre le paiement</h3><p className="mt-2 leading-7 text-slate-600">Établissez votre facture, renseignez son échéance et enregistrez le règlement reçu. Retrouvez les sommes restant à récupérer dans le tableau de bord.</p></article>
        </div>
      </section>

      <section id="metiers" className="mx-auto max-w-6xl scroll-mt-6 px-5 pb-16 sm:px-8">
        <h2 className="max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">Un logiciel de gestion adapté à votre métier</h2>
        <p className="mt-4 max-w-3xl leading-7 text-slate-600">Électricien, plombier, artisan du bâtiment ou indépendant : découvrez comment préparer vos devis, organiser vos interventions et suivre vos règlements. Chaque guide comprend un exemple de votre métier.</p>
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {marketingPages.map((page) => (
            <Link key={page.path} href={page.path} className="rounded-2xl border border-slate-200 p-6 transition-colors hover:border-blue-500 hover:bg-blue-50">
              <h3 className="text-lg font-bold">{page.navTitle}</h3>
              <p className="mt-2 leading-7 text-slate-600">{page.title}</p>
              <span className="mt-4 inline-block font-semibold text-blue-800">Découvrir →</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-12 sm:px-8"><Link href="/gestion-achats-fournitures-artisans" className="block rounded-2xl border border-blue-200 bg-blue-50 p-5 text-blue-950"><span className="font-bold">Matériel, fournitures et devis</span><p className="mt-1 text-sm leading-6">Découvrez comment chiffrer vos achats de matériel et organiser vos chantiers, quel que soit votre fournisseur. →</p></Link></section>
      <section id="tarif" className="scroll-mt-6 border-y border-slate-200 bg-slate-50">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-5 py-14 sm:px-8 md:grid-cols-2 lg:gap-16">
          <div>
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Combien coûte DASH FLASH ?</h2>
            <p className="mt-4 max-w-md text-lg leading-8 text-slate-600">Testez les outils avec vos propres données. À la fin de votre essai, choisissez de souscrire si DASH FLASH vous convient.</p>
            <p className="mt-4 text-sm leading-6 text-slate-600">DASH FLASH Pro est réservé aux usages professionnels en France, avec un SIRET actif vérifié. Vos devis et factures peuvent être destinés à des particuliers comme à des professionnels.</p>
          </div>
          <div className="rounded-3xl bg-slate-900 p-7 text-white shadow-xl sm:p-9">
            <h3 className="font-bold text-blue-200">DASH FLASH Pro</h3>
            <p className="mt-4 text-5xl font-black tracking-tight">19,90 € <span className="text-lg font-medium text-slate-300">/ mois</span></p>
            <p className="mt-4 text-lg font-semibold">14 jours d’essai gratuit</p>
            <ul className="mt-5 space-y-3 text-slate-200">
              {["Devis et factures avec PDF", "Clients, agenda et chantiers", "Suivi des relances et encaissements", "Gestion de l’abonnement en ligne"].map((item) => <li key={item} className="flex gap-3"><span aria-hidden="true" className="font-bold text-blue-300">✓</span>{item}</li>)}
            </ul>
            <Link href="/connexion#inscription" className={primary + " mt-7 w-full"}>Créer mon compte professionnel</Link>
            <p className="mt-4 text-xs leading-5 text-slate-300">Le montant, les éventuelles taxes et la date du premier paiement sont affichés avant toute souscription sur la page de paiement Stripe.</p>
          </div>
        </div>
      </section>

      <section className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-5 px-5 py-12 sm:flex-row sm:items-center sm:px-8">
        <div><h2 className="text-2xl font-bold">Besoin d’aide pour démarrer ?</h2><p className="mt-2 text-slate-600">Retrouvez le mode d’emploi et l’assistance technique.</p></div>
        <div className="flex flex-wrap gap-3"><Link href="/aide" className={secondary}>Mode d’emploi</Link><WhatsAppSupport /></div>
      </section>
      <footer className="border-t border-slate-200">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-6 text-sm text-slate-600 sm:px-8">
          <span className="font-bold text-slate-950">DASH FLASH</span>
          <LegalLinks/>
        </div>
      </footer>
    </main>
  );
}
