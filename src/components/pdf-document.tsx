import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import Image from "next/image";
import { isCompanyLogo } from "@/lib/company-logo";
import { PrintDocumentButton } from "@/components/print-document-button";
import { formatDate, formatDocumentDateTime, formatMoney } from "@/lib/format";
import { calculateLineTotals, formatScaledDecimal } from "@/lib/document-lines";
import type { IssuanceDetails } from "@/lib/document-issuance";
import type { DocumentLineRow } from "@/lib/queries";

type PdfDocumentProps = {
  kind: "Devis" | "Facture";
  number: string;
  status: string;
  company: {
    name: string;
    address: string | null;
    postal_code: string | null;
    city: string | null;
    phone: string | null;
    email: string | null;
    siret: string | null;
    vat_number: string | null;
    legal_information: string | null;
    logo_data_url?: string | null;
    signature_data_url?: string | null;
  };
  client: {
    name: string;
    email: string | null;
    phone: string | null;
    address: string | null;
  };
  dates: { label: string; value: string | null; withTime?: boolean }[];
  amountHtCents: number;
  vatAmountCents: number;
  totalAmountCents: number;
  lines: (DocumentLineRow & { unit?: string })[];
  issuance?: IssuanceDetails;
  notes: string | null;
  warnings: string[];
  backHref: string;
  payments?: {
    paidCents: number;
    balanceCents: number;
    entries: { paidAt: string; amountCents: number }[];
  };
};

export function PdfDocument({
  kind,
  number,
  status,
  company,
  client,
  dates,
  amountHtCents,
  vatAmountCents,
  totalAmountCents,
  lines,
  notes,
  warnings,
  backHref,
  payments,
  issuance,
}: PdfDocumentProps) {
  const signature=issuance?.company_signature_included && isCompanyLogo(company.signature_data_url) ? company.signature_data_url : null;
  return (
    <main className="pdf-preview-page">
      <div className="pdf-preview-toolbar">
        <Link href={backHref} className="text-sm font-semibold text-blue-800">
          ← Retour à la fiche
        </Link>
        <PrintDocumentButton />
      </div>
      <section className="pdf-preview-warning" aria-labelledby="pdf-warning-title">
        <h1 id="pdf-warning-title">Avant de télécharger</h1>
        {!issuance ? <>
        <p>
          Cet aperçu n’est pas un devis ou une facture définitif. Des mentions
          obligatoires ou propres à votre activité peuvent manquer. Vérifiez-les
          et complétez-les avant toute émission.
        </p>
        <ul>
          {warnings.map((warning) => <li key={warning}>{warning}</li>)}
        </ul>
        </> : <p>Document émis : les données de facturation sont figées.</p>}
        <p>
          L’impression ou l’enregistrement en PDF ne constitue pas une
          facturation électronique réglementaire.
        </p>
        <p>
          Pour obtenir le fichier, cliquez sur « Imprimer / enregistrer en PDF »
          puis choisissez l’enregistrement au format PDF dans la fenêtre
          d’impression de votre navigateur.
        </p>
      </section>

      <article className="pdf-document">
        {!issuance && <div className="pdf-document-notice">
          APERÇU — NON DESTINÉ À ÊTRE ÉMIS COMME DOCUMENT DÉFINITIF
        </div>}
        <header className="pdf-document-header">
          {isCompanyLogo(company.logo_data_url) ? <Image unoptimized loading="eager" src={company.logo_data_url} alt={`Logo ${company.name}`} width={600} height={600} className="pdf-document-logo pdf-company-logo"/> : <BrandLogo className="pdf-document-logo" />}
          <div className="pdf-document-heading">
            <p>{kind}</p>
            <h2>{number}</h2>
            {!issuance && <span>Statut enregistré : {status}</span>}
          </div>
        </header>

        <section className="pdf-party-grid" aria-label="Coordonnées">
          <div className="pdf-party">
            <h3>Entreprise</h3>
            <p className="pdf-party-name">{issuance?.issuer_identity ?? company.name}</p>
            {issuance && issuance.issuer_identity !== company.name && <p>Nom commercial : {company.name}</p>}
            {company.address ? <p>{company.address}</p> : null}
            {[company.postal_code, company.city].filter(Boolean).length ? (
              <p>{[company.postal_code, company.city].filter(Boolean).join(" ")}</p>
            ) : null}
            {company.phone ? <p className="pdf-no-wrap">{company.phone}</p> : null}
            {company.email ? <p>{company.email}</p> : null}
            {company.siret ? <p className="pdf-no-wrap">SIRET : {company.siret}</p> : null}
            {issuance && company.siret && <p>SIREN : {company.siret.slice(0,9)}</p>}
            {company.vat_number && issuance?.tax_regime !== "franchise" ? <p className="pdf-no-wrap">N° TVA : {company.vat_number}</p> : null}
            {company.legal_information ? (
              <p className="pdf-preserve-lines">{company.legal_information}</p>
            ) : null}
          </div>
          <div className="pdf-party">
            <h3>Client</h3>
            <p className="pdf-party-name">{client.name}</p>
            {client.address ? <p className="pdf-preserve-lines">{client.address}</p> : <p>Adresse non renseignée</p>}
            {issuance?.buyer_type === "professional" && <p>SIREN : {issuance.buyer_siren}</p>}
            {client.email ? <p>{client.email}</p> : null}
            {client.phone ? <p className="pdf-no-wrap">{client.phone}</p> : null}
          </div>
        </section>

        <section className="pdf-dates" aria-label="Dates du document">
          {dates.map(({ label, value, withTime }) => (
            <div key={label}>
              <span>{label}</span>
              <strong>{withTime ? formatDocumentDateTime(value) : formatDate(value)}</strong>
            </div>
          ))}
        </section>

        {issuance && <section className="pdf-notes">
          <h3>Opération</h3>
          <p>{({services:"Prestations de services",goods:"Livraison de biens",mixed:"Livraison de biens et prestations de services"})[issuance.operation]}</p>
          <p className="pdf-preserve-lines">Lieu d’exécution / livraison : {issuance.performance_address}</p>
        </section>}

        {lines.length ? (
          <section className="pdf-lines">
            <h3>Détail des prestations</h3>
            <table>
              <thead>
                <tr>
                  <th>Désignation</th>
                  <th>Qté / unité</th>
                  <th>Prix unitaire HT</th>
                  <th>TVA</th>
                  <th>Total HT</th>
                  <th>Total TTC</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line) => {
                  const totals = calculateLineTotals(
                    Math.round(line.quantity * 1000),
                    line.unit_price_ht_cents,
                    line.vat_rate_basis_points,
                  );
                  if (!totals) {
                    throw new Error("Une ligne du document dépasse la limite de calcul.");
                  }
                  return (
                    <tr key={line.id}>
                      <td>{line.description}</td>
                      <td>{formatScaledDecimal(Math.round(line.quantity * 1000), 3)}{line.unit ? ` ${line.unit}` : ""}</td>
                      <td>{formatMoney(line.unit_price_ht_cents)}</td>
                      <td>{issuance?.tax_regime === "franchise" ? "Non applicable" : `${formatScaledDecimal(line.vat_rate_basis_points, 2)} %`}</td>
                      <td>{formatMoney(totals.amountHtCents)}</td>
                      <td>{formatMoney(totals.totalAmountCents)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        ) : null}

        <section className="pdf-amounts">
          <h3>Récapitulatif des montants</h3>
          <p>
            <span>Total hors taxes (HT)</span>
            <strong>{formatMoney(amountHtCents)}</strong>
          </p>
          <p>
            <span>{issuance?.tax_regime === "franchise" ? "TVA non applicable" : "TVA"}</span>
            <strong>{formatMoney(vatAmountCents)}</strong>
          </p>
          {issuance?.tax_regime === "normal" && [...new Set(lines.map(line=>line.vat_rate_basis_points))].sort((a,b)=>a-b).map(rate=>{
            const group = lines.filter(line=>line.vat_rate_basis_points===rate).map(line=>calculateLineTotals(Math.round(line.quantity*1000),line.unit_price_ht_cents,rate));
            return <p key={rate}><span>Base HT {formatMoney(group.reduce((sum,t)=>sum+(t?.amountHtCents??0),0))} · TVA {formatScaledDecimal(rate,2)} %</span><strong>{formatMoney(group.reduce((sum,t)=>sum+(t?.vatAmountCents??0),0))}</strong></p>;
          })}
          {issuance?.tax_regime === "franchise" && <p className="pdf-amounts-note">{issuance.tax_mention}</p>}
          <p className="pdf-total">
            <span>{issuance?.tax_regime === "franchise" ? "Total à payer" : "Total toutes taxes comprises (TTC)"}</span>
            <strong>{formatMoney(totalAmountCents)}</strong>
          </p>
          {!lines.length ? (
            <p className="pdf-amounts-note">
              Aucune ligne détaillée n’est enregistrée pour ce document.
            </p>
          ) : null}
        </section>

        {issuance && <section className="pdf-notes">
          <h3>Conditions et mentions</h3>
          {issuance.execution_terms && <p className="pdf-preserve-lines">Exécution : {issuance.execution_terms}</p>}
          {issuance.quote_fee && <p>Coût du devis : {issuance.quote_fee}</p>}
          {issuance.labor_terms && <p className="pdf-preserve-lines">Main-d’œuvre et déplacement : {issuance.labor_terms}</p>}
          <p className="pdf-preserve-lines">Paiement : {issuance.payment_terms}</p>
          {issuance.buyer_type === "professional" && <><p className="pdf-preserve-lines">Escompte : {issuance.early_discount}</p><p className="pdf-preserve-lines">Pénalités de retard : {issuance.late_penalty}</p><p>Indemnité forfaitaire pour frais de recouvrement en cas de retard de paiement : 40 €.</p></>}
          {issuance.other_mentions && <p className="pdf-preserve-lines">{issuance.other_mentions}</p>}
        </section>}

        {payments ? (
          <section className="pdf-payments">
            <h3>Règlements et solde</h3>
            {payments.entries.length ? (
              <ul>
                {payments.entries.map((payment, index) => (
                  <li key={`${payment.paidAt}-${index}`}>
                    <span>Règlement du {formatDate(payment.paidAt)}</span>
                    <strong>{formatMoney(payment.amountCents)}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p>Aucun règlement enregistré.</p>
            )}
            <p>
              <span>Total encaissé</span>
              <strong>{formatMoney(payments.paidCents)}</strong>
            </p>
            <p className="pdf-total">
              <span>Restant dû</span>
              <strong>{formatMoney(payments.balanceCents)}</strong>
            </p>
            <p className="pdf-amounts-note">
              Moyen et coordonnées de paiement non enregistrés.
            </p>
          </section>
        ) : null}

        {notes ? (
          <section className="pdf-notes">
            <h3>Notes</h3>
            <p className="pdf-preserve-lines">{notes}</p>
          </section>
        ) : null}

        {issuance && (kind === "Devis" || signature) && <section className={`pdf-notes pdf-signature ${kind==="Devis"?"pdf-signature-grid":""}`}>
          <div><h3>Signature / cachet de l’entreprise</h3>{signature?<Image unoptimized loading="eager" src={signature} alt="Signature ou cachet de l’entreprise" width={600} height={600} className="pdf-company-signature"/>:<div className="pdf-signature-space"/>}</div>
          {kind==="Devis" && <div><h3>Accord du client</h3><p>Date et signature précédées de « Bon pour accord »</p><div className="pdf-signature-space"/></div>}
        </section>}
        {!issuance && <footer className="pdf-document-footer">
          <p>
            Document préparatoire généré avec les seules informations
            enregistrées dans Dash Flash.
          </p>
          <p>
            Les mentions applicables doivent être vérifiées avant émission.
            Ce PDF ne vaut pas facturation électronique réglementaire.
          </p>
        </footer>}
      </article>
    </main>
  );
}
