import Link from "next/link";
import { PageHeader } from "@/components/ui";

export default function ChantiersPage() {
  return (
    <div>
      <PageHeader
        title="Chantier Flash"
        description="Organisez et suivez vos chantiers."
      />

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-xl font-bold text-slate-950">
          Mes chantiers
        </h2>

        <p className="mt-3 text-slate-600">
          Le suivi de chantier est en préparation.
        </p>

        <p className="mt-3 text-sm text-slate-600">
          Vous pourrez bientôt suivre les travaux,
          les dépenses, les étapes et les plannings.
        </p>

        <Link
          href="/"
          className="mt-6 inline-block rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white"
        >
          Retour à Flash Pilote
        </Link>
      </section>
    </div>
  );
}
