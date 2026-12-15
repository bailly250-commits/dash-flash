import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { PrintDocumentButton } from "@/components/print-document-button";
import { formatDate, formatMoney } from "@/lib/format";
import { calculateLineTotals, formatScaledDecimal } from "@/lib/document-lines";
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
  };
  client: {
    name: string;
    email: string | null;
    phone: string | null;
    address: string | null;
  };
  dates: { label: string; value: string | null }[];
  amountHtCents: number;
  vatAmountCents: number;
  totalAmountCents: number;
  lines: DocumentLineRow[];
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
}: PdfDocumentProps) {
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
        <p>
          Cet aperçu n’est pas un devis ou une facture définitif. Des mentions
          obligatoires ou propres à votre activité peuvent manquer. Vérifiez-les
          et complétez-les avant toute émission.
        </p>
        <ul>
          {warnings.map((warning) => <li key={warning}>{warning}</li>)}
        </ul>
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
        <div className="pdf-document-notice">
          APERÇU — NON DESTINÉ À ÊTRE ÉMIS COMME DOCUMENT DÉFINITIF
        </div>
        <header className="pdf-document-header">
          <BrandLogo className="pdf-document-logo" />
          <div className="pdf-document-heading">
            <p>{kind}</p>
            <h2>{number}</h2>
            <span>Statut enregistré : {status}</span>
          </div>
        </header>

        <section className="pdf-party-grid" aria-label="Coordonnées">
          <div className="pdf-party">
            <h3>Entreprise</h3>
            <p className="pdf-party-name">{company.name}</p>
            {company.address ? <p>{company.address}</p> : null}
            {[company.postal_code, company.city].filter(Boolean).length ? (
              <p>{[company.postal_code, company.city].filter(Boolean).join(" ")}</p>
            ) : null}
            {company.phone ? <p className="pdf-no-wrap">{company.phone}</p> : null}
            {company.email ? <p>{company.email}</p> : null}
            {company.siret ? <p className="pdf-no-wrap">SIRET : {company.siret}</p> : null}
            {company.vat_number ? <p className="pdf-no-wrap">N° TVA : {company.vat_number}</p> : null}
            {company.legal_information ? (
              <p className="pdf-preserve-lines">{company.legal_information}</p>
            ) : null}
          </div>
          <div className="pdf-party">
            <h3>Client</h3>
            <p className="pdf-party-name">{client.name}</p>
            {client.address ? <p className="pdf-preserve-lines">{client.address}</p> : <p>Adresse non renseignée</p>}
            {client.email ? <p>{client.email}</p> : null}
            {client.phone ? <p className="pdf-no-wrap">{client.phone}</p> : null}
          </div>
        </section>

        <section className="pdf-dates" aria-label="Dates du document">
          {dates.map(({ label, value }) => (
            <div key={label}>
              <span>{label}</span>
              <strong>{formatDate(value)}</strong>
            </div>
          ))}
        </section>

        {lines.length ? (
          <section className="pdf-lines">
            <h3>Détail des prestations</h3>
            <table>
              <thead>
                <tr>
                  <th>Désignation</th>
                  <th>Qté</th>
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
                      <td>{formatScaledDecimal(Math.round(line.quantity * 1000), 3)}</td>
                      <td>{formatMoney(line.unit_price_ht_cents)}</td>
                      <td>{formatScaledDecimal(line.vat_rate_basis_points, 2)} %</td>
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
            <span>TVA enregistrée</span>
            <strong>{formatMoney(vatAmountCents)}</strong>
          </p>
          <p className="pdf-total">
            <span>Total toutes taxes comprises (TTC)</span>
            <strong>{formatMoney(totalAmountCents)}</strong>
          </p>
          {!lines.length ? (
            <p className="pdf-amounts-note">
              Aucune ligne détaillée n’est enregistrée pour ce document.
            </p>
          ) : null}
        </section>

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

        <footer className="pdf-document-footer">
          <p>
            Document préparatoire généré avec les seules informations
            enregistrées dans Dash Flash.
          </p>
          <p>
            Les mentions applicables doivent être vérifiées avant émission.
            Ce PDF ne vaut pas facturation électronique réglementaire.
          </p>
        </footer>
      </article>
    </main>
  );
}
