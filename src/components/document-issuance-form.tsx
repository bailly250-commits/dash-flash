"use client";
import { useActionState, useState, type ChangeEvent } from "react";
import { issueDocumentAction } from "@/app/actions/document-issuance";
import { AddressField } from "./address-field";
import { documentTaxProblem } from "@/lib/document-tax-preflight";
import type { DocumentLineRow } from "@/lib/queries";
import { FormError, SelectField, SubmitButton, TextAreaField, TextField } from "./form-ui";

export function DocumentIssuanceForm({kind,id,lines,today,companyVatNumber=null,hasCompanySignature=false}: {kind:"invoice"|"quote";id:string;lines:DocumentLineRow[];today:string;companyVatNumber?:string|null;hasCompanySignature?:boolean}) {
  const [state,action] = useActionState(issueDocumentAction,{});
  // Controlled inputs retain their values when a server action returns a validation error.
  const [draft,setDraft] = useState<Record<string,string>>({});
  const [showServerError,setShowServerError] = useState(false);
  const field = (name:string) => ({
    name, value:draft[name] ?? "",
    onChange:(event:ChangeEvent<HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement>) => {
      const value=event.currentTarget.value;
      setDraft(previous=>({...previous,[name]:value}));
    },
  });
  const checkbox = (name:string) => ({
    name, checked:draft[name]==="on",
    onChange:(event:ChangeEvent<HTMLInputElement>) => {
      const value=event.currentTarget.checked ? "on" : "";
      setDraft(previous=>({...previous,[name]:value}));
    },
  });
  const buyer=draft.buyer_type ?? "";
  const regime=draft.tax_regime ?? "";
  const savedRates=lines.map(line=>line.vat_rate_basis_points);
  const taxProblem=documentTaxProblem(regime,savedRates,companyVatNumber);
  const [open,setOpen] = useState(false);
  const invoice = kind === "invoice";
  if (!lines.length) return <p className="text-sm text-slate-600">Enregistrez au moins une ligne détaillée avant l’émission définitive.</p>;
  return <section className="space-y-3">
    {!open ? <button type="button" className="min-h-12 rounded-xl bg-emerald-700 px-5 text-sm font-semibold text-white" onClick={()=>{setShowServerError(false);setOpen(true);}}>Préparer l’émission définitive</button> : <form action={action} onReset={event=>event.preventDefault()} onChange={()=>setShowServerError(false)} onSubmit={event=>{if (!regime || taxProblem) event.preventDefault(); else setShowServerError(true);}} className="space-y-4">
      <input type="hidden" name="kind" value={kind}/><input type="hidden" name="id" value={id}/>
      <p className="text-sm text-slate-700">Réservé aux opérations courantes en France en euros (hors acomptes, avoirs, autoliquidation, export et régimes particuliers). Les informations client et entreprise enregistrées seront figées avec le document.</p>
      <SelectField label="Régime de TVA de votre entreprise" {...field("tax_regime")} required><option value="">Sélectionner</option><option value="franchise">Franchise en base (TVA non applicable)</option><option value="normal">TVA applicable — taux français usuels</option></SelectField>
      {regime === "franchise" && <p className="text-sm text-slate-600">Toutes les lignes doivent être à 0 % ; la mention de franchise remplacera le taux dans le PDF.</p>}
      {regime === "normal" && <p className="text-sm text-slate-600">Vérifiez votre numéro de TVA dans Entreprise et les taux de chaque ligne.</p>}
      <p className="text-sm font-medium text-slate-700">Taux enregistrés dans le brouillon : {savedRates.map(rate=>(rate/100).toLocaleString("fr-FR")+" %").join(" · ")}</p>
      {taxProblem && <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
        <p>{taxProblem}</p>
        <a href="#brouillon" className="mt-2 inline-block font-semibold underline" onClick={()=>{setShowServerError(false);setOpen(false);}}>Retour aux montants du brouillon</a>
        {regime === "normal" && <a className="mt-2 block font-semibold underline" href="/entreprise">Vérifier Mon entreprise</a>}
      </div>}
      {regime && !taxProblem && <>
      <TextField label="Identité juridique exacte de l’émetteur (nom et prénom + EI, ou raison sociale et forme juridique)" {...field("issuer_identity")} required maxLength={300}/>
      <SelectField label="Type de client" {...field("buyer_type")} required><option value="">Sélectionner</option><option value="individual">Particulier</option><option value="professional">Professionnel français</option></SelectField>
      {buyer==="professional" && <><TextField label="SIREN du client (9 chiffres)" {...field("buyer_siren")} required pattern="[0-9]{9}" inputMode="numeric" maxLength={9}/><TextAreaField label="Conditions d’escompte (ou absence d’escompte)" {...field("early_discount")} required maxLength={1000}/><TextAreaField label="Taux et conditions des pénalités de retard applicables" {...field("late_penalty")} required maxLength={1000}/><p className="text-sm text-slate-600">La mention de l’indemnité forfaitaire de 40 € pour frais de recouvrement sera ajoutée pour les clients professionnels.</p></>}
      <SelectField label="Nature de l’opération" {...field("operation")} required><option value="">Sélectionner</option><option value="services">Prestations de services</option><option value="goods">Livraison de biens</option><option value="mixed">Biens et services</option></SelectField>
      <AddressField label="Adresse de réalisation des travaux / livraison" name="performance_address" value={draft.performance_address??""} onValueChange={value=>{setShowServerError(false);setDraft(previous=>({...previous,performance_address:value}));}} required maxLength={1000}/>
      {invoice ? <TextField label="Date effective de la prestation terminée ou de la livraison" {...field("performance_date")} type="date" max={today} required/> : <><TextField label="Devis valable jusqu’au" {...field("valid_until")} type="date" required min={today}/><TextAreaField label="Délais et modalités d’exécution" {...field("execution_terms")} required maxLength={2000}/><TextField label="Coût du devis (gratuit ou montant TTC exact)" {...field("quote_fee")} required maxLength={200}/><TextAreaField label="Modalités de main-d’œuvre (taux horaire TTC, temps estimé, décompte), frais de déplacement ; préciser si non concernés" {...field("labor_terms")} required maxLength={2000}/></>}
      <fieldset className="space-y-3"><legend className="font-semibold text-sm">Unités des lignes détaillées</legend>{lines.map(line=><TextField key={line.id} label={`${line.description} — unité (heure, mètre, pièce…)`} {...field(`unit_${line.id}`)} maxLength={50} required />)}</fieldset>
      <TextAreaField label="Moyens et conditions de paiement" {...field("payment_terms")} required maxLength={2000}/>
      <TextAreaField label="Mentions spécifiques à votre activité et au client (assurance, garanties, déchets, adresse de facturation distincte, numéro de commande, TVA sur les débits, etc.). Renseignez toutes celles qui s’appliquent." {...field("other_mentions")} maxLength={4000}/>
      {hasCompanySignature && <label className="flex gap-2 text-sm"><input type="checkbox" {...checkbox("include_company_signature")}/>Ajouter ma signature ou mon cachet enregistré à ce document. Je confirme être autorisé à l’utiliser.</label>}
      {invoice && <label className="flex gap-2 text-sm"><input type="checkbox" required {...checkbox("series_confirmed")}/>J’autorise la série dédiée DF-F- (numéro automatique continu). Je vérifie qu’elle est compatible avec ma numérotation comptable et justifiée si je facture également ailleurs.</label>}
      <label className="flex gap-2 text-sm"><input type="checkbox" {...checkbox("confirmed")} required/>J’ai relu le brouillon, vérifié l’identité, les dates, les montants, la TVA et toutes les mentions légales et professionnelles applicables. Je confirme l’émission : les données du document seront figées.</label>
      </>}
      <FormError message={showServerError && state.error ? state.error + " Vos réponses sont conservées dans ce formulaire." : undefined}/>
      <div className="flex flex-wrap gap-2"><SubmitButton disabled={!regime || Boolean(taxProblem)}>{invoice?"Émettre définitivement la facture":"Établir le devis définitif"}</SubmitButton><button type="button" onClick={()=>{setShowServerError(false);setOpen(false);}} className="rounded-xl border px-4 text-sm">Retour au brouillon</button></div>
    </form>}
  </section>;
}
