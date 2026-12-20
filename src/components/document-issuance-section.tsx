import Link from "next/link";
import { needsCompanyName } from "@/lib/company-details";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { DocumentLineRow } from "@/lib/queries";
import { isCompanyLogo } from "@/lib/company-logo";
import { DocumentIssuanceForm } from "./document-issuance-form";

// Check requirements before asking the user to fill the finalisation form.
// The database repeats these checks at issuance, inside the transaction.
export async function DocumentIssuanceSection({supabase,companyId,clientId,kind,id,lines,today}: {
  supabase:SupabaseClient<Database>;
  companyId:string; clientId:string; kind:"invoice"|"quote"; id:string;
  lines:DocumentLineRow[]; today:string;
}) {
  const [company,client]=await Promise.all([
    supabase.from("companies").select("name,address,postal_code,city,siret,vat_number,signature_data_url").eq("id",companyId).maybeSingle(),
    supabase.from("clients").select("name,address").eq("company_id",companyId).eq("id",clientId).maybeSingle(),
  ]);
  if (company.error || client.error) return <p role="alert" className="text-sm text-red-800">Impossible de vérifier les coordonnées. Réessayez avant de remplir le formulaire.</p>;
  const c=company.data;
  const missingCompany=!c || needsCompanyName(c.name) || !c.address?.trim() || !c.postal_code?.trim() || !c.city?.trim() || !/^\d{14}$/.test((c.siret ?? "").replace(/[\s.-]/g,""));
  const missingClient=!client.data?.name?.trim() || !client.data.address?.trim();
  if (missingCompany || missingClient) return <div className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
    <p className="font-semibold">Complétez ces informations avant l’émission définitive.</p>
    {missingCompany && <p>Nom, adresse, code postal, ville et SIRET de l’entreprise (14 chiffres). <Link href="/entreprise" className="font-semibold underline">Compléter Mon entreprise</Link></p>}
    {missingClient && <p>Nom et adresse du client. <Link href={`/clients/${clientId}`} className="font-semibold underline">Compléter le client</Link></p>}
    <p>Votre devis ou facture reste enregistré en brouillon.</p>
  </div>;
  return <DocumentIssuanceForm key={id} kind={kind} id={id} lines={lines} today={today} companyVatNumber={c?.vat_number ?? null} hasCompanySignature={isCompanyLogo(c?.signature_data_url)}/>;
}
