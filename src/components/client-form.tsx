"use client";

import { useActionState } from "react";
import { AddressField } from "./address-field";
import { saveClientAction } from "@/app/actions/clients";
import { FormError, SubmitButton, TextAreaField, TextField } from "./form-ui";

type ClientFormValues = {
  id?: string;
  name?: string;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  notes?: string | null;
};

export function ClientForm({ client }: { client?: ClientFormValues }) {
  const [state, action] = useActionState(saveClientAction, {});
  return (
    <form action={action} className="space-y-5">
      {client?.id ? <input type="hidden" name="id" value={client.id} /> : null}
      <TextField
        label="Nom du client"
        name="name"
        required
        maxLength={180}
        defaultValue={client?.name ?? ""}
        autoComplete="organization"
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          label="E-mail"
          name="email"
          type="email"
          defaultValue={client?.email ?? ""}
          autoComplete="email"
        />
        <TextField
          label="Téléphone"
          name="phone"
          type="tel"
          defaultValue={client?.phone ?? ""}
          autoComplete="tel"
        />
      </div>
      <AddressField
        label="Adresse"
        name="address"
        maxLength={1000}
        defaultValue={client?.address ?? ""}
      />
      <TextAreaField
        label="Notes"
        name="notes"
        maxLength={2000}
        defaultValue={client?.notes ?? ""}
      />
      <FormError message={state.error} />
      <SubmitButton>{client ? "Enregistrer les modifications" : "Créer le client"}</SubmitButton>
    </form>
  );
}
