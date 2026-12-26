import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { LegalLinks } from "@/components/legal-links";
import { LEGAL_VERSION, legalApproved } from "@/lib/legal";
export function LegalPage({title,children}:{title:string;children:React.ReactNode}){
 return <main className="min-h-screen bg-slate-50 p-4 sm:p-8"><article className="mx-auto max-w-3xl space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8"><header className="flex items-center justify-between gap-3"><Link href="/decouvrir"><BrandLogo className="h-10 w-auto"/></Link><Link href="/connexion" className="text-sm font-bold text-blue-800">Connexion</Link></header><h1 className="text-3xl font-bold">{title}</h1><p className="text-sm text-slate-600">Version {LEGAL_VERSION}</p>{!legalApproved()&&<p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Version de test : informations juridiques à compléter et textes à valider avant ouverture commerciale.</p>}<div className="space-y-5 text-sm leading-7 text-slate-700 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-slate-950 [&_a]:text-blue-800 [&_a]:underline">{children}</div><footer className="border-t border-slate-200 pt-4"><LegalLinks/></footer></article></main>;
}
export function Missing({value}:{value:string}){return <>{value||"À compléter avant publication"}</>}
