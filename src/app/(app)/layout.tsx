import { redirect } from "next/navigation";
import Link from "next/link";
import { needsCompanyName } from "@/lib/company-details";
import { connection } from "next/server";
import { AppShell } from "@/components/app-shell";
import { WhatsAppSupport } from "@/components/whatsapp-support";
import { Notice } from "@/components/ui";
import { getBillingWorkspace, workspaceHasAccess } from "@/lib/supabase/workspace";

export const instant = false;

export default async function ProtectedLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await connection();
  const workspace = await getBillingWorkspace();
  if (workspace.status === "unconfigured") {
    redirect("/connexion?erreur=configuration");
  }
  if (workspace.status === "profile-missing") {
    return (
      <Notice title="Espace entreprise introuvable">
        Votre profil d’entreprise n’a pas été créé. Vérifiez la migration
        Supabase et le déclencheur d’inscription, puis reconnectez-vous.
        <div className="mt-4"><WhatsAppSupport /></div>
      </Notice>
    );
  }
  const [canAccess, companyResult] = await Promise.all([
    workspaceHasAccess(workspace),
    workspace.supabase.from("companies").select("name").eq("id", workspace.companyId).maybeSingle(),
  ]);
  const incompleteName = !companyResult.error && companyResult.data && needsCompanyName(companyResult.data.name);
  return (
    <AppShell canAccess={canAccess}>
      {canAccess && incompleteName ? (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          Le nom de votre entreprise n’est pas renseigné. <Link href="/entreprise" className="font-semibold underline">Compléter Mon entreprise</Link>
        </div>
      ) : null}
      {children}
    </AppShell>
  );
}
