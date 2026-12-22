import type {Metadata} from "next";
import Link from "next/link";
import {BrandLogo} from "@/components/brand-logo";
import {JoinForm} from "./join-form";
export const metadata:Metadata={title:"Rejoindre une équipe",robots:{index:false,follow:false},referrer:"no-referrer"};
export const instant=false;
export default async function JoinPage({searchParams}:{searchParams:Promise<{token?:string}>}){const {token}=await searchParams;return <main className="flex min-h-screen items-center justify-center p-5"><section className="w-full max-w-md space-y-5 rounded-3xl border border-slate-200 bg-white p-6"><BrandLogo className="h-10 w-auto"/><h1 className="text-2xl font-bold">Rejoindre mon équipe</h1>{token&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)?<><p className="text-sm text-slate-600">Utilisez l’adresse e-mail choisie par votre employeur. Vous aurez votre propre accès au planning.</p><JoinForm token={token}/></>:<p role="alert">Lien incomplet. Demandez une nouvelle invitation à votre employeur.</p>}<Link className="text-sm font-bold text-blue-800" href="/connexion">J’ai déjà un compte</Link></section></main>}
