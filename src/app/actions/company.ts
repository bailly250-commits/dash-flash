"use server";

import { revalidatePath } from "next/cache";
import { needsCompanyName } from "@/lib/company-details";
import { textField } from "@/lib/format";
import { normalizeSiret, verifySiret } from "@/lib/siret-registry";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { validCompanyLogo } from "@/lib/company-logo-server";
import { getWorkspaceForAction } from "@/lib/supabase/workspace";
import type { FormState } from "@/types/forms";

export async function saveCompanyAction(
  _previousState: FormState,
  formData: FormData,
): Promise<FormState> {
  const workspace = await getWorkspaceForAction();
  if ("error" in workspace) return { error: workspace.error };

  const name = textField(formData, "name");
  const address = textField(formData, "address");
  const postalCode = textField(formData, "postal_code");
  const city = textField(formData, "city");
  const phone = textField(formData, "phone");
  const email = textField(formData, "email");
  const siret = normalizeSiret(textField(formData, "siret"));
  const vatNumber = textField(formData, "vat_number");
  const legalInformation = textField(formData, "legal_information");

  if (needsCompanyName(name) || name.length < 2 || name.length > 120) {
    return { error: "Le nom de l’entreprise est obligatoire (120 caractères maximum)." };
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Vérifiez le format de l’adresse e-mail professionnelle." };
  }
  if (siret && !/^\d{14}$/.test(siret)) {
    return { error: "Le SIRET doit contenir 14 chiffres." };
  }
  if (vatNumber && !/^[a-zA-Z0-9 ]{2,20}$/.test(vatNumber)) {
    return { error: "Vérifiez le format du numéro de TVA intracommunautaire." };
  }
  if (
    address.length > 300 ||
    postalCode.length > 20 ||
    city.length > 120 ||
    phone.length > 50 ||
    email.length > 320 ||
    siret.length > 25 ||
    vatNumber.length > 20 ||
    legalInformation.length > 3000
  ) {
    return { error: "Certaines informations dépassent la longueur autorisée." };
  }

  const details = {
    name, address:address || null, postal_code:postalCode || null, city:city || null,
    phone:phone || null, email:email || null, vat_number:vatNumber || null,
    legal_information:legalInformation || null,
  };
  const {data:current,error:currentError} = await workspace.supabase.from("companies")
    .select("siret,siret_verified_at").eq("id",workspace.companyId).maybeSingle();
  if (currentError || !current) return {error:"Impossible de vérifier les coordonnées actuelles."};
  if (!siret && current.siret) return {error:"Le SIRET existant ne peut pas être effacé. Contactez le support."};
  if (siret && (!current.siret_verified_at || siret !== current.siret)) {
    const verified = await verifySiret(siret);
    if (!verified.ok) return {error:verified.message};
    const service = createSupabaseServiceClient();
    const {data:auth,error:authError}=await workspace.supabase.auth.getUser();
    if (!service || authError || !auth.user?.email_confirmed_at) return {error:"La vérification professionnelle est indisponible."};
    const result = await service.rpc("save_verified_company",{
      p_user:auth.user.id,p_company:workspace.companyId,p_siret:verified.siret,
      p_legal_name:verified.legalName,p_details:details,
    });
    if (result.error || !result.data) return {error:"Impossible d’enregistrer le SIRET vérifié."};
  } else {
    const {data,error}=await workspace.supabase.from("companies").update(details)
      .eq("id",workspace.companyId).select("id").maybeSingle();
    if (error || !data) return {error:"Impossible d’enregistrer les informations de l’entreprise. Réessayez."};
  }

  revalidatePath("/entreprise");
  revalidatePath("/pdf/devis/[id]", "page");
  revalidatePath("/pdf/factures/[id]", "page");
  return { success: "Les informations de l’entreprise ont été enregistrées." };
}

export async function saveCompanyLogoAction(
  _previousState: FormState,
  formData: FormData,
): Promise<FormState> {
  const workspace=await getWorkspaceForAction();
  if ("error" in workspace) return {error:workspace.error};
  const intent=formData.get("intent");
  const kind=formData.get("image_kind");
  const candidate=formData.get("logo_data_url");
  if(kind!=="logo"&&kind!=="signature") return {error:"Type d’image invalide."};
  if (intent!=="remove" && (intent!=="save" || !validCompanyLogo(candidate))) {
    return {error:"Image invalide. Choisissez une image PNG, JPEG ou WebP, puis réessayez."};
  }
  const value=intent==="remove"?null:candidate as string;
  const {data,error}=await workspace.supabase.from("companies")
    .update(kind==="logo"?{logo_data_url:value}:{signature_data_url:value})
    .eq("id",workspace.companyId).select("id").maybeSingle();
  if(error || !data) return {error:"L’image n’a pas pu être enregistrée. Réessayez."};
  revalidatePath("/entreprise");
  revalidatePath("/pdf/devis/[id]","page");
  revalidatePath("/pdf/factures/[id]","page");
  return {success:intent==="remove"?"Image retirée.":kind==="logo"?"Logo enregistré. Il figurera sur vos nouveaux documents.":"Signature / cachet enregistré. Vous choisirez de l’ajouter lors de l’émission."};
}
