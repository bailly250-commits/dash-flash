import Link from "next/link";
import { signOutAction } from "@/app/auth/actions";
import { BrandLogo } from "./brand-logo";
import { BottomNav } from "./bottom-nav";
import { WhatsAppSupport } from "./whatsapp-support";

export function AppShell({ children, canAccess }: { children: React.ReactNode; canAccess: boolean }) {
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
          <Link href={canAccess ? "/" : "/abonnement"} prefetch={false} className="flex min-w-0 flex-col items-start gap-1">
            <BrandLogo className="h-11 w-auto" />
            <span className="hidden text-xs text-slate-500 sm:block">
              Ton entreprise. L’essentiel, maintenant.
            </span>
          </Link>
          <div className="flex items-center gap-2"><Link href="/abonnement" className="min-h-10 inline-flex items-center rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">Abonnement</Link><form action={signOutAction}>
            <button
              type="submit"
              className="min-h-10 rounded-xl px-3 text-sm font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-950"
            >
              Déconnexion
            </button>
          </form></div>
        </div>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-end gap-2 px-5 pb-3">
          <Link href="/aide" className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700">Mode d’emploi</Link>
          <WhatsAppSupport />
        </div>
      </header>
      <main className="mx-auto min-h-[calc(100vh-5rem)] max-w-6xl px-5 pb-28 pt-7 md:pb-8">
        {children}
        {canAccess ? <BottomNav /> : null}
      </main>
    </div>
  );
}
