import type { Database } from "@/types/database";
import type { DocumentLineRow } from "@/lib/queries";

type Json = Database["public"]["Tables"]["document_issuances"]["Row"]["snapshot"];
export type IssuanceDetails = {
  issuer_identity: string; buyer_type: "individual"|"professional"; buyer_siren: string|null;
  company_signature_included?:boolean; tax_regime:"franchise"|"normal"; tax_mention?:string; operation:"services"|"goods"|"mixed"; performance_address:string;
  payment_terms:string; early_discount:string|null; late_penalty:string|null; other_mentions:string|null;
  performance_date:string|null; valid_until:string|null; execution_terms:string|null; quote_fee:string|null; labor_terms:string|null;
};
export type Issuance = {
  version:1; kind:"quote"|"invoice"; number:string; issue_date:string;
  company: {name:string;address:string|null;postal_code:string|null;city:string|null;phone:string|null;email:string|null;siret:string|null;vat_number:string|null;legal_information:string|null;logo_data_url?:string|null;signature_data_url?:string|null};
  client:{name:string;address:string|null;email:string|null;phone:string|null}; details:IssuanceDetails;
  lines:(DocumentLineRow & {unit:string})[];
  amount_ht_cents:number;vat_amount_cents:number;total_amount_cents:number;notes:string|null;due_date:string|null;
};
// Only the private SECURITY DEFINER issuance RPC can create snapshots.
// Fail closed if an unexpected snapshot version or kind is encountered.
export function readIssuance(snapshot: Json, kind: Issuance["kind"]): Issuance {
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot) || snapshot.version !== 1 || snapshot.kind !== kind || typeof snapshot.number !== "string" || !Array.isArray(snapshot.lines) || !snapshot.lines.length) throw new Error("Document définitif illisible.");
  return snapshot as unknown as Issuance;
}
