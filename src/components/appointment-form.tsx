"use client";

import { useActionState } from "react";
import { AddressField } from "./address-field";
import { saveAppointmentAction } from "@/app/actions/appointments";
import {
  FormError,
  SelectField,
  SubmitButton,
  TextAreaField,
  TextField,
} from "./form-ui";

type AppointmentFormValues = {
  id?: string;
  client_id?: string;
  appointment_date?: string;
  appointment_time?: string;
  address?: string | null;
  notes?: string | null;
};

export function AppointmentForm({
  appointment,
  clients,
  defaultDate,
}: {
  appointment?: AppointmentFormValues;
  clients: { id: string; name: string }[];
  defaultDate: string;
}) {
  const [state, action] = useActionState(saveAppointmentAction, {});

  return (
    <form action={action} className="space-y-5">
      {appointment?.id ? (
        <input type="hidden" name="id" value={appointment.id} />
      ) : null}
      <SelectField
        label="Client"
        name="client_id"
        required
        defaultValue={appointment?.client_id ?? ""}
      >
        <option value="" disabled>
          Choisir un client
        </option>
        {clients.map((client) => (
          <option key={client.id} value={client.id}>
            {client.name}
          </option>
        ))}
      </SelectField>
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          label="Date"
          name="appointment_date"
          type="date"
          required
          defaultValue={appointment?.appointment_date ?? defaultDate}
        />
        <TextField
          label="Heure"
          name="appointment_time"
          type="time"
          required
          defaultValue={appointment?.appointment_time?.slice(0, 5) ?? ""}
        />
      </div>
      <AddressField
        label="Adresse du rendez-vous"
        name="address"
        maxLength={1000}
        defaultValue={appointment?.address ?? ""}
      />
      <TextAreaField
        label="Notes"
        name="notes"
        maxLength={2000}
        defaultValue={appointment?.notes ?? ""}
      />
      <FormError message={state.error} />
      <SubmitButton>
        {appointment ? "Enregistrer les modifications" : "Créer le rendez-vous"}
      </SubmitButton>
    </form>
  );
}
