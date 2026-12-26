import {LegalLinks} from "@/components/legal-links";
import Link from "next/link";
import { signOutAction } from "@/app/auth/actions";
import { BrandLogo } from "./brand-logo";
import { BottomNav } from "./bottom-nav";
import { WhatsAppSupport } from "./whatsapp-support";

export function AppShell({ children, canAccess }: { children: React.ReactNode; canAccess: boolean }) {
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-5 sm:py-4">
          <Link href={canAccess ? "/" : "/abonnement"} prefetch={false} className="flex min-w-0 flex-col items-start gap-1">
            <BrandLogo className="h-8 w-auto sm:h-11" />
            <span className="hidden text-xs text-slate-500 sm:block">
              Ton entreprise. L’essentiel, maintenant.
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2"><Link href="/abonnement" className="min-h-10 inline-flex items-center rounded-xl border border-slate-200 px-2 text-xs font-semibold sm:px-3 sm:text-sm text-slate-700 hover:bg-slate-50">Abonnement</Link><form action={signOutAction}>
            <button
              type="submit"
              className="min-h-10 rounded-xl px-2 text-xs font-semibold text-slate-600 sm:px-3 sm:text-sm hover:bg-slate-100 hover:text-slate-950"
            >
              Déconnexion
            </button>
          </form></div>
        </div>
        <div className="mx-auto grid max-w-6xl grid-cols-2 items-stretch gap-2 px-3 pb-3 sm:flex sm:flex-wrap sm:items-center sm:justify-end sm:px-5">
          {canAccess && <Link href="/equipe" prefetch={false} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-blue-800 px-3 text-center text-xs font-semibold text-white sm:px-4 sm:text-sm">Flash Équipe</Link>}
          <Link href="/aide" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-2 text-center text-xs font-semibold text-slate-700 sm:px-3 sm:text-sm">Mode d’emploi</Link>
          <Link href="/aide/assistant" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-blue-50 px-3 text-center text-xs font-semibold text-blue-900 sm:text-sm">Assistant d’aide</Link><WhatsAppSupport className="text-center leading-tight" />
        </div>
      </header>
      <main className="mx-auto min-h-[calc(100vh-5rem)] max-w-6xl px-5 pb-28 pt-7 md:pb-8">
        {children}
        <footer className="mt-8"><LegalLinks/></footer>
        {canAccess ? <BottomNav /> : null}
      </main>
    </div>
  );
}
