"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "Flash", mark: "F" },
  { href: "/agenda", label: "Agenda", mark: "A" },
  { href: "/devis", label: "Devis", mark: "D" },
  { href: "/argent", label: "Argent", mark: "€" },
  { href: "/clients", label: "Clients", mark: "C" },
  { href: "/chantiers", label: "Chantiers", mark: "Ch" },
  { href: "/entreprise", label: "Mon entreprise", mark: "E" },
];

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 px-1 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgba(15,23,42,0.06)] backdrop-blur md:static md:mt-8 md:border-t-0 md:bg-transparent md:p-0 md:shadow-none"
    >
      <div className="mx-auto grid max-w-6xl grid-cols-7 md:flex md:flex-wrap md:justify-center md:gap-3">
        {links.map((link) => {
          const active =
            pathname === link.href ||
            (link.href !== "/" && pathname.startsWith(`${link.href}/`));
          return (
            <Link
              key={link.href}
              href={link.href}
              prefetch={false}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-[4.25rem] min-w-0 flex-col items-center justify-start gap-1 px-0.5 pt-2 text-[10px] font-semibold sm:text-xs md:min-h-11 md:flex-row md:justify-center md:gap-2 md:rounded-xl md:px-3 md:py-2 ${
                active
                  ? "text-blue-800 md:bg-blue-100"
                  : "text-slate-500 hover:text-blue-800"
              }`}
            >
              <span
                aria-hidden="true"
                className={`grid h-6 w-6 place-items-center rounded-lg text-xs font-bold md:hidden ${
                  active ? "bg-blue-100 text-blue-800" : "bg-slate-100"
                }`}
              >
                {link.mark}
              </span>
              <span className="flex min-h-7 min-w-0 max-w-full items-center justify-center text-center leading-tight [overflow-wrap:anywhere] md:min-h-0">
                {link.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
