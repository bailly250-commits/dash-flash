import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AppShell } from "@/components/app-shell";
import { Notice } from "@/components/ui";
import { getWorkspace } from "@/lib/supabase/workspace";

export const instant = false;

export default async function ProtectedLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await connection();
  const workspace = await getWorkspace();
  if (workspace.status === "unconfigured") {
    redirect("/connexion?erreur=configuration");
  }
  if (workspace.status === "profile-missing") {
    return (
      <Notice title="Espace entreprise introuvable">
        Votre profil d’entreprise n’a pas été créé. Vérifiez la migration
        Supabase et le déclencheur d’inscription, puis reconnectez-vous.
      </Notice>
    );
  }
  return <AppShell>{children}</AppShell>;
}
