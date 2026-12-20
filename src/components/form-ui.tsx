"use client";

import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { useFormStatus } from "react-dom";
import { euroField } from "@/lib/validation";

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
};

const inputClass =
  "mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-950 placeholder:text-slate-400";

export function TextField({ label, className = "", ...props }: FieldProps) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <input {...props} className={`${inputClass} ${className}`} />
    </label>
  );
}

export function SelectField({
  label,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <select {...props} className={inputClass}>
        {children}
      </select>
    </label>
  );
}

export function TextAreaField({
  label,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <textarea
        {...props}
        rows={4}
        className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-base text-slate-950"
      />
    </label>
  );
}

export function AmountFields({
  amountHtCents,
  vatAmountCents,
  totalAmountCents,
}: {
  amountHtCents?: number;
  vatAmountCents?: number;
  totalAmountCents?: number;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <TextField
        label="Montant HT (€)"
        name="amount_ht"
        type="number"
        min="0"
        step="0.01"
        inputMode="decimal"
        required
        defaultValue={amountHtCents === undefined ? "" : euroField(amountHtCents)}
      />
      <TextField
        label="TVA (€)"
        name="vat_amount"
        type="number"
        min="0"
        step="0.01"
        inputMode="decimal"
        required
        defaultValue={vatAmountCents === undefined ? "" : euroField(vatAmountCents)}
      />
      <TextField
        label="Montant TTC (€)"
        name="total_amount"
        type="number"
        min="0"
        step="0.01"
        inputMode="decimal"
        required
        defaultValue={
          totalAmountCents === undefined ? "" : euroField(totalAmountCents)
        }
      />
    </div>
  );
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">
      {message}
    </p>
  );
}

export function SubmitButton({ children, disabled = false }: { children: ReactNode; disabled?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending || disabled}
      className="min-h-12 rounded-xl bg-blue-800 px-5 font-semibold text-white transition hover:bg-blue-900 disabled:cursor-wait disabled:opacity-60"
    >
      {pending ? "Enregistrement…" : children}
    </button>
  );
}
