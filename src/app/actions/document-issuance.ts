"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { needsCompanyName } from "@/lib/company-details";
import { textField } from "@/lib/format";
import { getWorkspaceForAction } from "@/lib/supabase/workspace";
import type { FormState } from "@/types/forms";

const fields = ["issuer_identity", "buyer_type", "buyer_siren", "tax_regime", "operation", "performance_address", "payment_terms", "early_discount", "late_penalty", "other_mentions", "performance_date", "valid_until", "execution_terms", "quote_fee", "labor_terms"] as const;
export async function issueDocumentAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const workspace = await getWorkspaceForAction();
  if ("error" in workspace) return { error: workspace.error };
  const kind = textField(formData, "kind");
  const id = textField(formData, "id");
  if (!["quote","invoice"].includes(kind) || !/^[0-9a-f-]{36}$/i.test(id)) return {error: "Document invalide."};
  const values = Object.fromEntries(fields.map((field) => [field, textField(formData, field)]));
  if (Object.values(values).some((value) => value.length > 4000)) return {error:"Une mention est trop longue."};
  const units: Record<string,string> = {};
  for (const [key,value] of formData) {
    if (/^unit_[0-9a-f-]{36}$/i.test(key) && typeof value === "string") units[key.slice(5)] = value.trim();
  }
  const company = await workspace.supabase.from("companies").select("name").eq("id",workspace.companyId).maybeSingle();
  if (company.error || !company.data || needsCompanyName(company.data.name)) return {error:"Renseignez le nom de votre entreprise dans Mon entreprise avant l’émission."};
  const {error} = await workspace.supabase.rpc("issue_document", {
    p_kind: kind, p_id: id, p_details: {...values,units,confirmed:formData.get("confirmed")==="on",series_confirmed:formData.get("series_confirmed")==="on",include_company_signature:formData.get("include_company_signature")==="on"},
  });
  if (error) return {error: error.code === "P0001" ? error.message : "L’émission a échoué. Vérifiez les informations, puis réessayez. Aucun numéro définitif n’a été attribué."};
  const base = kind === "invoice" ? "/argent" : "/devis";
  revalidatePath(base);
  revalidatePath("/");
  redirect(`${base}/${id}`);
}
