"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { formatDate, formatMoney } from "@/lib/format";
import type { DailyAction } from "@/lib/daily-actions";

function actionLabel(action: DailyAction) {
  if (action.type === "invoice") return `Facture en retard · ${action.reference}`;
  if (action.type === "quote") return `Devis à relancer · ${action.reference}`;
  return "Rendez-vous à venir";
}

function actionHref(action: DailyAction) {
  if (action.type === "invoice") return `/argent/${action.id}`;
  if (action.type === "quote") return `/devis/${action.id}`;
  return `/agenda/${action.id}/modifier`;
}

function createMessage(action: Extract<DailyAction, { type: "invoice" | "quote" }>) {
  if (action.type === "invoice") {
    return `Bonjour ${action.clientName},\n\nSauf erreur de notre part, la facture ${action.reference}, d’un montant restant dû de ${formatMoney(action.amountCents)}, arrivée à échéance le ${formatDate(action.dueDate)}, reste à régler. Pourriez-vous nous indiquer la date prévue de règlement ?\n\nCordialement,`;
  }
  return `Bonjour ${action.clientName},\n\nJe me permets de revenir vers vous au sujet du devis ${action.reference}, d’un montant de ${formatMoney(action.amountCents)}, pour lequel une réponse était attendue le ${formatDate(action.followUpDate)}. Avez-vous pu l’étudier ?\n\nCordialement,`;
}

function mailtoHref(
  action: Extract<DailyAction, { type: "invoice" | "quote" }>,
  message: string,
) {
  const subject =
    action.type === "invoice"
      ? `Relance facture ${action.reference}`
      : `Relance devis ${action.reference}`;
  return `mailto:${encodeURIComponent(action.clientEmail ?? "")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
}

export function DailyActions({ actions }: { actions: DailyAction[] }) {
  const [selectedAction, setSelectedAction] = useState<DailyAction | null>(null);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">("idle");
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (selectedAction && !dialog.open) dialog.showModal();
    if (!selectedAction && dialog.open) dialog.close();
  }, [selectedAction]);

  async function copyMessage(message: string) {
    try {
      await navigator.clipboard.writeText(message);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("error");
    }
  }

  const selectedMessage =
    selectedAction?.type === "invoice" || selectedAction?.type === "quote"
      ? createMessage(selectedAction)
      : null;

  return (
    <>
      {actions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center">
          <h3 className="font-semibold text-slate-900">Aucune action urgente</h3>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">
            Les factures en retard, devis à relancer et rendez-vous à venir apparaîtront ici.
          </p>
        </div>
      ) : (
        <ol className="space-y-3">
          {actions.map((action, index) => (
            <li
              key={`${action.type}-${action.id}`}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-blue-800">
                    Priorité {index + 1} · {actionLabel(action)}
                  </p>
                  <p className="mt-1 truncate text-base font-semibold text-slate-950">
                    {action.clientName}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">{action.reason}</p>
                  {action.type === "appointment" ? (
                    <p className="mt-1 text-sm font-medium text-slate-700">
                      {formatDate(action.appointmentDate)} · {action.appointmentTime.slice(0, 5)}
                    </p>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center justify-between gap-4 sm:justify-end">
                  {action.type !== "appointment" ? (
                    <p className="text-lg font-bold tabular-nums text-slate-950">
                      {formatMoney(action.amountCents)}
                    </p>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      setCopyStatus("idle");
                      setSelectedAction(action);
                    }}
                    className="flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-blue-800 px-4 text-sm font-semibold text-white hover:bg-blue-900"
                  >
                    Occupe-toi de ça
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}

      <dialog
        ref={dialogRef}
        aria-labelledby="daily-action-title"
        onClose={() => setSelectedAction(null)}
        className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-xl rounded-2xl border border-slate-200 bg-white p-0 text-slate-950 shadow-xl backdrop:bg-slate-950/40"
      >
        {selectedAction ? (
          <div className="p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-blue-800">
                  {actionLabel(selectedAction)}
                </p>
                <h2 id="daily-action-title" className="mt-1 text-xl font-bold">
                  {selectedAction.clientName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                aria-label="Fermer"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-xl text-slate-500 hover:bg-slate-100"
              >
                ×
              </button>
            </div>

            {selectedAction.type === "appointment" ? (
              <div className="mt-5 space-y-3 text-sm text-slate-700">
                <p>
                  <span className="font-semibold">Date et heure · </span>
                  {formatDate(selectedAction.appointmentDate)} à{" "}
                  {selectedAction.appointmentTime.slice(0, 5)}
                </p>
                {selectedAction.address ? (
                  <p><span className="font-semibold">Adresse · </span>{selectedAction.address}</p>
                ) : null}
                {selectedAction.clientEmail ? (
                  <p><span className="font-semibold">E-mail · </span>{selectedAction.clientEmail}</p>
                ) : null}
                {selectedAction.notes ? (
                  <p className="whitespace-pre-wrap">
                    <span className="font-semibold">Notes · </span>{selectedAction.notes}
                  </p>
                ) : null}
                <Link
                  href={actionHref(selectedAction)}
                  className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Ouvrir le rendez-vous
                </Link>
              </div>
            ) : (
              <div className="mt-5">
                <label htmlFor="daily-action-message" className="text-sm font-semibold text-slate-700">
                  Brouillon de relance
                </label>
                <textarea
                  id="daily-action-message"
                  readOnly
                  value={selectedMessage ?? ""}
                  rows={7}
                  className="mt-2 w-full resize-y rounded-xl border border-slate-300 p-3 text-sm leading-6 text-slate-800"
                />
                <p className="mt-2 text-sm text-slate-600">
                  {selectedAction.clientEmail
                    ? `Destinataire · ${selectedAction.clientEmail}`
                    : "Aucune adresse e-mail n’est renseignée pour ce client."}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => selectedMessage && void copyMessage(selectedMessage)}
                    className="min-h-11 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Copier le message
                  </button>
                  {selectedAction.clientEmail && selectedMessage ? (
                    <a
                      href={mailtoHref(selectedAction, selectedMessage)}
                      className="flex min-h-11 items-center rounded-xl bg-blue-800 px-4 text-sm font-semibold text-white hover:bg-blue-900"
                    >
                      Ouvrir l’e-mail
                    </a>
                  ) : null}
                  <Link
                    href={actionHref(selectedAction)}
                    className="flex min-h-11 items-center rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Voir le document
                  </Link>
                </div>
                {copyStatus === "copied" ? (
                  <p role="status" className="mt-3 text-sm text-emerald-800">Message copié.</p>
                ) : null}
                {copyStatus === "error" ? (
                  <p role="alert" className="mt-3 text-sm text-red-700">
                    Copie indisponible. Sélectionnez le texte pour le copier manuellement.
                  </p>
                ) : null}
              </div>
            )}

            <p className="mt-5 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              Rien n’est envoyé ni modifié ici. Vérifiez le contenu et validez vous-même toute action.
            </p>
          </div>
        ) : null}
      </dialog>
    </>
  );
}
