import {LegalLinks} from "@/components/legal-links";
import type { Metadata } from "next";
import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { WhatsAppSupport } from "@/components/whatsapp-support";

export const metadata: Metadata = {
  title: "Mode d’emploi et démonstration",
  description: "Découvrez comment créer vos devis et factures, gérer vos clients et organiser vos chantiers avec DASH FLASH.",
  alternates: { canonical: "/aide" },
};

const steps = [
  { title: "Configurez votre entreprise", detail: "Dans Mon entreprise, renseignez vos coordonnées, SIRET et informations de facturation. Ajoutez votre logo et, si vous le souhaitez, une signature ou un cachet.", href: "/entreprise", button: "Mon entreprise" },
  { title: "Enregistrez votre premier client", detail: "Ouvrez Clients, créez un client, puis renseignez son nom et ses coordonnées. Vous pourrez le réutiliser dans vos devis, factures et rendez-vous.", href: "/clients/nouveau", button: "Créer un client" },
  { title: "Préparez un devis", detail: "Dans Devis, choisissez votre client, indiquez un numéro et ajoutez vos prestations, quantités, prix et TVA. Enregistrez le devis, puis ouvrez-le pour accéder au PDF et suivre son statut.", href: "/devis/nouveau", button: "Créer un devis" },
  { title: "Suivez vos factures et encaissements", detail: "Ouvrez Argent pour créer une facture, préciser sa date d’échéance et enregistrer les paiements reçus. Retrouvez les sommes restant à récupérer.", href: "/argent/nouveau", button: "Créer une facture" },
  { title: "Planifiez vos rendez-vous", detail: "Dans Agenda, créez un rendez-vous en choisissant le client, le jour, l’heure et l’adresse d’intervention.", href: "/agenda/nouveau", button: "Créer un rendez-vous" },
  { title: "Organisez vos projets et chantiers", detail: "Dans Chantiers, créez un chantier associé à un client. Suivez son statut, son avancement, ses dates et ses tâches.", href: "/chantiers/nouveau", button: "Créer un chantier" },
  { title: "Organisez votre équipe", detail: "Dans Flash Équipe, invitez vos salariés, planifiez leurs interventions et retrouvez les comptes rendus et photos transmis depuis leur planning.", href: "/equipe", button: "Ouvrir Flash Équipe" },
  { title: "Pilotez votre activité", detail: "La page Flash regroupe les actions prioritaires, notamment les relances, les factures à suivre et vos rendez-vous. La rubrique Abonnement vous permet de gérer votre formule.", href: "/", button: "Ouvrir Flash" },
];

export default function HelpPage() {
  return (
    <main className="min-h-screen bg-slate-50 px-5 py-6 sm:py-10">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <Link href="/" aria-label="Retour à Dash Flash"><BrandLogo className="h-11 w-auto" /></Link>
          <Link href="/connexion" className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold">Connexion</Link>
        </header>
        <section className="overflow-hidden rounded-3xl bg-slate-900 p-6 text-white sm:p-8">
          <div className="grid items-center gap-8 md:grid-cols-[1fr_0.8fr]">
            <div>
              <p className="mb-3 text-sm font-semibold text-sky-300">PRISE EN MAIN</p>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Comment utiliser Dash Flash ?</h1>
              <p className="mt-4 max-w-md text-base leading-7 text-slate-200">Découvrez les principales fonctionnalités, de votre premier client au suivi des interventions de votre équipe.</p>
              <p className="mt-4 text-sm text-slate-300">Démonstration avec des données fictives. Vidéo avec textes explicatifs et musique.</p>
              <div className="mt-6"><WhatsAppSupport /></div>
            </div>
            <video
              className="mx-auto max-h-[480px] w-full max-w-[270px] rounded-2xl bg-black object-contain shadow-xl"
              controls playsInline preload="metadata"
              poster="/tutoriel/apercu.jpg"
              aria-label="Vidéo de prise en main de Dash Flash"
            >
              <source src="/tutoriel/dash-flash-demonstration.mp4" type="video/mp4" />
              Votre navigateur ne prend pas en charge la vidéo. Retrouvez le guide détaillé ci-dessous.
            </video>
          </div>
        </section>

        <section className="mt-9">
          <h2 className="text-2xl font-bold text-slate-950">Votre premier jour, étape par étape</h2>
          <p className="mt-2 text-sm text-slate-600">Connectez-vous pour ouvrir les outils. Les fonctionnalités métier restent soumises à votre abonnement ou à votre essai en cours.</p>
          <ol className="mt-6 grid gap-4 sm:grid-cols-2">
            {steps.map((step, index) => (
              <li key={step.href} className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-start gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blue-100 font-bold text-blue-900">{index + 1}</span>
                  <div className="min-w-0">
                    <h3 className="text-lg font-bold text-slate-900">{step.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{step.detail}</p>
                    <Link prefetch={false} href={step.href} className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-blue-800">{step.button} →</Link>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-8 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <h2 className="text-lg font-bold text-slate-950">Besoin d’aide ?</h2>
          <p className="my-3 text-sm leading-6 text-slate-700">Contactez le service technique sur WhatsApp. Décrivez le problème rencontré sans envoyer de mot de passe ni de coordonnées bancaires.</p>
          <div className="flex flex-wrap gap-3"><Link href="/aide/assistant" className="inline-flex min-h-11 items-center rounded-xl bg-blue-800 px-4 font-semibold text-white">Assistant d’aide</Link><WhatsAppSupport /></div>
        </section>
        <footer className="mt-8"><LegalLinks/></footer>
      </div>
    </main>
  );
}
