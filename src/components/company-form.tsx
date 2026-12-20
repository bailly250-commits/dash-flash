"use client";

import { useActionState, useState } from "react";
import { AddressField } from "./address-field";
import { needsCompanyName } from "@/lib/company-details";
import { saveCompanyAction } from "@/app/actions/company";
import { FormError, SubmitButton, TextAreaField, TextField } from "./form-ui";

type CompanyFormValues = {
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

export function CompanyForm({ company }: { company: CompanyFormValues }) {
  const [state, action] = useActionState(saveCompanyAction, {});
  const [postalCode,setPostalCode]=useState(company.postal_code??"");
  const [city,setCity]=useState(company.city??"");

  return (
    <form action={action} className="space-y-5">
      <TextField
        label="Nom de l’entreprise"
        name="name"
        required
        minLength={2}
        maxLength={120}
        defaultValue={needsCompanyName(company.name) ? "" : company.name}
        autoComplete="organization"
      />
      <AddressField
        streetOnly
        onSelect={item=>{setPostalCode(item.postalCode);setCity(item.city);}}
        label="Adresse professionnelle"
        name="address"
        maxLength={300}
        defaultValue={company.address ?? ""}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          label="Code postal"
          name="postal_code"
          maxLength={20}
          value={postalCode}
          onChange={event=>setPostalCode(event.target.value)}
          autoComplete="postal-code"
        />
        <TextField
          label="Ville"
          name="city"
          maxLength={120}
          value={city}
          onChange={event=>setCity(event.target.value)}
          autoComplete="address-level2"
        />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          label="Téléphone professionnel"
          name="phone"
          type="tel"
          maxLength={50}
          defaultValue={company.phone ?? ""}
          autoComplete="tel"
        />
        <TextField
          label="E-mail professionnel"
          name="email"
          type="email"
          maxLength={320}
          defaultValue={company.email ?? ""}
          autoComplete="email"
        />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          label="SIRET"
          name="siret"
          maxLength={25}
          defaultValue={company.siret ?? ""}
          inputMode="numeric"
        />
        <TextField
          label="N° de TVA intracommunautaire (si applicable)"
          name="vat_number"
          maxLength={20}
          defaultValue={company.vat_number ?? ""}
        />
      </div>
      <TextAreaField
        label="Informations légales pour les devis et factures"
        name="legal_information"
        maxLength={3000}
        defaultValue={company.legal_information ?? ""}
        placeholder="Par exemple : forme juridique, capital social, RCS/RM, conditions et mentions propres à votre activité."
      />
      <p className="text-sm text-slate-600">
        N’indiquez que des informations vérifiées. Les champs laissés vides ne
        sont pas complétés automatiquement.
      </p>
      <FormError message={state.error} />
      {state.success ? (
        <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {state.success}
        </p>
      ) : null}
      <SubmitButton>Enregistrer les coordonnées</SubmitButton>
    </form>
  );
}
