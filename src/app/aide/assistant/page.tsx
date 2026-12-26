import Link from "next/link";
import {BrandLogo} from "@/components/brand-logo";
import {LegalLinks} from "@/components/legal-links";
import {WhatsAppSupport} from "@/components/whatsapp-support";
import {helpAiEnabled} from "@/lib/help-ai";
import {HelpAssistant} from "./help-assistant";
export const metadata={title:"Assistant d’aide"};
export default function Page(){return <main className="min-h-screen bg-slate-50 p-4 sm:p-8"><div className="mx-auto max-w-2xl space-y-5"><header className="flex items-center justify-between"><Link href="/"><BrandLogo className="h-10 w-auto"/></Link><Link href="/aide" className="font-semibold text-blue-800">Mode d’emploi</Link></header><div><h1 className="text-3xl font-bold">Assistant d’aide</h1><p className="mt-2 text-sm text-slate-600">Trouvez les réponses aux questions sur le fonctionnement de DASH FLASH.</p></div><HelpAssistant enabled={helpAiEnabled()}/><section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4"><h2 className="font-bold">Un problème persiste ?</h2><p className="my-2 text-sm">Contactez l’assistance technique, sans envoyer vos mots de passe ni vos informations bancaires.</p><WhatsAppSupport/></section><LegalLinks/></div></main>}
