import { CompanyForm } from "@/components/company-form";
import { PageHeader, Surface } from "@/components/ui";
import { getMissingCompanyDetails } from "@/lib/company-details";
import { getWorkspace } from "@/lib/supabase/workspace";

export default async function CompanyPage() {
  const workspace = await getWorkspace();
  if (workspace.status !== "ready") return null;

  const { data: company, error } = await workspace.supabase
    .from("companies")
    .select(
      "name, address, postal_code, city, phone, email, siret, vat_number, legal_information",
    )
    .eq("id", workspace.companyId)
    .maybeSingle();
  if (error) throw new Error("Impossible de charger les informations de l’entreprise.");
  if (!company) throw new Error("Votre entreprise est introuvable.");

  const formCompany =
    company.name === "Alarme & Réseau"
      ? {
          ...company,
          address: company.address ?? "43B rue Saint-Laurent",
          city: company.city ?? "Lagny-sur-Marne",
          phone: company.phone ?? "+33 7 52 97 23 46",
        }
      : company;
  const missingDetails = getMissingCompanyDetails(formCompany);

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
      <Surface>
        {company.name === "Alarme & Réseau" ? (
          <p className="mb-5 text-sm text-slate-600">
            Les coordonnées connues d’Alarme &amp; Réseau sont proposées sans
            modifier les données enregistrées. Enregistrez le formulaire pour
            les réutiliser dans les PDF.
          </p>
        ) : null}
        <CompanyForm company={formCompany} />
      </Surface>
    </div>
  );
}
