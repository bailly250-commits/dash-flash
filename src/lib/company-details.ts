export const PRIVATE_COMPANY_NAME = "[NON-DIFFUSIBLE]";
export function needsCompanyName(name: string | null | undefined) {
  return !name?.trim() || name.trim() === PRIVATE_COMPANY_NAME;
}

type CompanyDetails = {
  name: string;
  address: string | null;
  postal_code: string | null;
  city: string | null;
  phone: string | null;
  email: string | null;
  siret: string | null;
  vat_number: string | null;
  legal_information: string | null;
};

export function getMissingCompanyDetails(company: CompanyDetails) {
  return [
    ...(needsCompanyName(company.name) ? ["Nom de l’entreprise non renseigné."] : []),
    ...(company.address ? [] : ["Adresse professionnelle non renseignée."]),
    ...(company.postal_code ? [] : ["Code postal non renseigné."]),
    ...(company.city ? [] : ["Ville non renseignée."]),
    ...(company.phone ? [] : ["Téléphone professionnel non renseigné."]),
    ...(company.email ? [] : ["Adresse e-mail professionnelle non renseignée."]),
    ...(company.siret ? [] : ["SIRET non renseigné."]),
    ...(company.vat_number
      ? []
      : [
          "Numéro de TVA intracommunautaire à renseigner s’il est applicable, ou vérifier la mention d’exonération correspondante.",
        ]),
    ...(company.legal_information
      ? []
      : [
          "Autres informations et mentions légales requises selon votre situation et votre activité non renseignées.",
        ]),
  ];
}
