/** Mirrors the existing ordinary French document issuance rules.
 *  This is guidance only; the transaction remains the final authority.
 */
const ordinaryRates = new Set([210, 550, 1000, 2000]);

export function documentTaxProblem(regime: string, savedRates: readonly number[], vatNumber: string | null) {
  if (regime !== "franchise" && regime !== "normal") return null;
  if (!savedRates.length) return "Enregistrez au moins une prestation dans le brouillon.";
  if (regime === "normal" && !/^FR[A-Z0-9]{2}[0-9]{9}$/.test(vatNumber ?? "")) {
    return "Renseignez le véritable numéro de TVA dans Mon entreprise avant de finaliser.";
  }
  const bad = savedRates.flatMap((rate, index) =>
    (regime === "franchise" ? rate !== 0 : !ordinaryRates.has(rate)) ? [index + 1] : []);
  if (!bad.length) return null;
  return regime === "franchise"
    ? "TVA incompatible : ligne(s) " + bad.join(", ") + ". Revenez au brouillon, mettez ces taux à 0 % et enregistrez."
    : "TVA incompatible : ligne(s) " + bad.join(", ") + ". Vérifiez les taux applicables (2,1 %, 5,5 %, 10 % ou 20 %) puis enregistrez le brouillon.";
}
