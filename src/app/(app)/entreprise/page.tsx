import { CompanyLogoForm } from "@/components/company-logo-form";
import { CompanyForm } from "@/components/company-form";
import { PageHeader, Surface } from "@/components/ui";
import { getMissingCompanyDetails, PRIVATE_COMPANY_NAME } from "@/lib/company-details";
import { getWorkspace } from "@/lib/supabase/workspace";

export default async function CompanyPage() {
  const workspace = await getWorkspace();
  if (workspace.status !== "ready") return null;

  const { data: company, error } = await workspace.supabase
    .from("companies")
    .select(
      "name, address, postal_code, city, phone, email, siret, siret_verified_at, siret_legal_name, vat_number, legal_information, logo_data_url, signature_data_url",
    )
    .eq("id", workspace.companyId)
    .maybeSingle();
  if (error) throw new Error("Impossible de charger les informations de l’entreprise.");
  if (!company) throw new Error("Votre entreprise est introuvable.");

  const missingDetails = getMissingCompanyDetails(company);

  return (
    <div>
      <PageHeader
        eyebrow="Votre espace"
        title="Mon entreprise"
        description="Enregistrez les coordonnées qui apparaîtront sur vos devis et factures."
      />
      <Surface className="mb-5">
        <h2 className="font-semibold text-slate-950">
          {missingDetails.length
            ? "Mentions à compléter ou à vérifier"
            : "Coordonnées professionnelles renseignées"}
        </h2>
        {missingDetails.length ? (
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-amber-900">
            {missingDetails.map((detail) => <li key={detail}>{detail}</li>)}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-slate-600">
            Vérifiez également les mentions obligatoires propres à votre activité avant émission.
          </p>
        )}
      </Surface>
      <Surface className="mb-5">
        <CompanyLogoForm savedLogo={company.logo_data_url}/>
      </Surface>
      <Surface className="mb-5">
        <CompanyLogoForm kind="signature" savedLogo={company.signature_data_url}/>
      </Surface>
      <Surface>
        <p className="mb-4 text-sm text-slate-600">{company.siret_verified_at ? (company.siret_legal_name === PRIVATE_COMPANY_NAME ? "SIRET actif vérifié. Le nom officiel n’est pas diffusé : renseignez vous-même le nom exact de votre entreprise." : `SIRET vérifié dans le registre public : ${company.siret_legal_name}.`) : "SIRET non encore vérifié. Renseignez-le puis enregistrez pour le contrôler."}</p>
        <CompanyForm company={company} />
      </Surface>
    </div>
  );
}
