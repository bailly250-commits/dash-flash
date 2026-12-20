"use client";

import { useActionState } from "react";
import { changeForgottenPassword, requestPasswordReset } from "./actions";

const fieldClass = "mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 px-3 text-base";

export function RecoveryForm({ tokenHash }: { tokenHash?: string }) {
  const [state, action, pending] = useActionState(
    tokenHash ? changeForgottenPassword : requestPasswordReset, {},
  );

  if (state.sent) {
    return <p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm leading-6 text-emerald-900">
      Si un compte correspond à cette adresse, un lien de réinitialisation vous sera envoyé.
      Consultez votre boîte de réception et vos courriers indésirables.
    </p>;
  }

  return (
    <form action={action} className="space-y-4">
      {tokenHash ? <>
        <input type="hidden" name="token_hash" value={tokenHash} />
        <label className="block text-sm font-medium text-slate-700">
          Nouveau mot de passe (12 caractères minimum)
          <input required type="password" name="password" autoComplete="new-password"
            minLength={12} maxLength={128} className={fieldClass} />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Confirmez le nouveau mot de passe
          <input required type="password" name="confirmation" autoComplete="new-password"
            minLength={12} maxLength={128} className={fieldClass} />
        </label>
      </> : <label className="block text-sm font-medium text-slate-700">
        Adresse e-mail
        <input required type="email" name="email" autoComplete="email" maxLength={254}
          className={fieldClass} />
      </label>}
      {state.error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p>}
      <button type="submit" disabled={pending}
        className="min-h-12 w-full rounded-xl bg-blue-800 px-4 font-semibold text-white hover:bg-blue-900 disabled:opacity-60">
        {pending ? "Veuillez patienter…" : tokenHash ? "Enregistrer mon mot de passe" : "Envoyer le lien"}
      </button>
    </form>
  );
}
