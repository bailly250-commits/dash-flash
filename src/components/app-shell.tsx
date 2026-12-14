import Link from "next/link";
import { signOutAction } from "@/app/auth/actions";
import { BottomNav } from "./bottom-nav";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
          <Link href="/" className="min-w-0">
            <span className="block text-sm font-black tracking-[0.2em] text-blue-950">
              DASH FLASH
            </span>
            <span className="hidden text-xs text-slate-500 sm:block">
              Ton entreprise. L’essentiel, maintenant.
            </span>
          </Link>
          <form action={signOutAction}>
            <button
              type="submit"
              className="min-h-10 rounded-xl px-3 text-sm font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-950"
            >
              Déconnexion
            </button>
          </form>
        </div>
      </header>
      <main className="mx-auto min-h-[calc(100vh-5rem)] max-w-6xl px-5 pb-28 pt-7 md:pb-8">
        {children}
        <BottomNav />
      </main>
    </div>
  );
}
