"use client";

import { useActionState } from "react";
import {LegalCheckboxes} from "@/components/legal-checkboxes";
import { signInAction, signUpAction } from "@/app/auth/actions";

function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">
      {message}
    </p>
  );
}

function AuthSubmit({ label,pending }: { label: string;pending:boolean }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="min-h-12 w-full rounded-xl bg-blue-800 px-4 font-semibold text-white transition hover:bg-blue-900 disabled:opacity-60"
    >
      {label}
    </button>
  );
}

export function SignInForm() {
  const [state, action, pending] = useActionState(signInAction, {});
  return (
    <form action={action} className="space-y-4">
      <label className="block text-sm font-medium text-slate-700">
        Adresse e-mail
        <input
          required
          type="email"
          name="email"
          autoComplete="email"
          className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 px-3 text-base"
        />
      </label>
      <label className="block text-sm font-medium text-slate-700">
        Mot de passe
        <input
          required
          type="password"
          name="password"
          autoComplete="current-password"
          className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 px-3 text-base"
        />
      </label>
      <FormError message={state.error} />
      <AuthSubmit pending={pending} label={pending ? "Connexion…" : "Se connecter"} />
    </form>
  );
}

export function SignUpForm() {
  const [state, action, pending] = useActionState(signUpAction, {});
  return (
    <form action={action} className="space-y-4">
      <label className="block text-sm font-medium text-slate-700">
        Numéro SIRET (14 chiffres)
        <input
          required
          minLength={14}
          maxLength={25}
          name="siret"
          inputMode="numeric"
          autoComplete="off"
          className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 px-3 text-base"
        />
        <span className="mt-1 block text-xs text-slate-600">Le SIRET est contrôlé dans le registre officiel. Si votre nom est non diffusé, vous pourrez le renseigner dans Mon entreprise après connexion.</span>
      </label>
      <label className="block text-sm font-medium text-slate-700">
        Adresse e-mail
        <input
          required
          type="email"
          name="email"
          autoComplete="email"
          className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 px-3 text-base"
        />
      </label>
      <label className="block text-sm font-medium text-slate-700">
        Mot de passe (12 caractères minimum)
        <input
          required
          minLength={12}
          maxLength={128}
          type="password"
          name="password"
          autoComplete="new-password"
          className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-3 text-base"
        />
      </label>
      <label className="flex items-start gap-3 text-sm leading-6 text-slate-700">
        <input required type="checkbox" name="professional_use" value="yes" className="mt-1 h-5 w-5 shrink-0 accent-blue-800" />
        <span>Je crée ce compte dans le cadre de mon activité professionnelle.</span>
      </label>
      <LegalCheckboxes/>
      <FormError message={state.error} />
      <AuthSubmit pending={pending} label={pending ? "Création…" : "Créer mon espace"} />
    </form>
  );
}
