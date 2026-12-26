import Link from "next/link";
export function LegalLinks(){
 return <nav aria-label="Informations juridiques" className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-600">
  <Link href="/mentions-legales" className="underline underline-offset-2">Mentions légales</Link>
  <Link href="/conditions-utilisation" className="underline underline-offset-2">CGU</Link>
  <Link href="/conditions-vente" className="underline underline-offset-2">CGV</Link>
  <Link href="/confidentialite" className="underline underline-offset-2">Confidentialité</Link>
  <Link href="/aide/assistant" className="font-semibold text-blue-800 underline underline-offset-2">Assistant d’aide</Link>
 </nav>;
}
