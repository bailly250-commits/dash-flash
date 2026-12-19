"use client";

import { useActionState } from "react";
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
        Nom de l’entreprise
        <input
          required
          minLength={2}
          maxLength={120}
          name="company_name"
          autoComplete="organization"
          className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 px-3 text-base"
        />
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
          type="password"
          name="password"
          autoComplete="new-password"
          className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-3 text-base"
        />
      </label>
      <FormError message={state.error} />
      <AuthSubmit pending={pending} label={pending ? "Création…" : "Créer mon espace"} />
    </form>
  );
}
