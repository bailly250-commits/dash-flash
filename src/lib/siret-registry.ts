import "server-only";
import { PRIVATE_COMPANY_NAME } from "./company-details";

export type RegistryResult =
  | { ok: true; siret: string; legalName: string }
  | { ok: false; message: string };

export const normalizeSiret = (value: string) => value.replace(/[\s.-]/g, "");

type Establishment = { siret?: unknown; etat_administratif?: unknown };
type LegalUnit = {
  siren?: unknown; etat_administratif?: unknown; statut_diffusion?: unknown; nom_raison_sociale?: unknown; nom_complet?: unknown;
  siege?: Establishment; matching_etablissements?: Establishment[];
};

export async function verifySiret(value: string): Promise<RegistryResult> {
  const siret = normalizeSiret(value);
  if (!/^\d{14}$/.test(siret)) return { ok:false, message:"Le numéro SIRET doit contenir exactement 14 chiffres." };
  const unavailable = {ok:false, message:"La vérification officielle est temporairement indisponible. Réessayez plus tard."} as const;
  const unknown = {ok:false, message:"SIRET introuvable, fermé ou non vérifiable publiquement. Vérifiez le numéro ou contactez le support."} as const;
  try {
    const url = new URL("https://recherche-entreprises.api.gouv.fr/search");
    url.searchParams.set("q",siret);
    const response = await fetch(url,{
      cache:"no-store", signal:AbortSignal.timeout(6000),
      headers:{Accept:"application/json","User-Agent":"DashFlash/1.0 (verification SIRET; https://dashflash.fr)"},
    });
    if (!response.ok) return unavailable;
    const body = await response.json() as {results?: LegalUnit[]};
    if (!Array.isArray(body.results)) return unavailable;
    for (const result of body.results) {
      if (result.siren !== siret.slice(0,9) || result.etat_administratif !== "A") continue;
      const establishments = [result.siege,...(Array.isArray(result.matching_etablissements) ? result.matching_etablissements : [])];
      if (!establishments.some(e=>e?.siret===siret && e.etat_administratif==="A")) continue;
      // Exact active establishment is verified even when the legal name is not public.
      // Preserve the registry marker; never invent or claim to verify a hidden name.
      if (result.statut_diffusion === "P") return {ok:true,siret,legalName:PRIVATE_COMPANY_NAME};
      const name = result.nom_raison_sociale || result.nom_complet;
      if (typeof name !== "string" || name.trim().length<2 || name.trim().length>120 || /protégé|non.diffusible/i.test(name)) return unknown;
      return {ok:true,siret,legalName:name.trim()};
    }
    return unknown;
  } catch { return unavailable; }
}
