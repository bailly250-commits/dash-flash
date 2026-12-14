"use client";

export default function AppError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto max-w-xl rounded-2xl border border-red-200 bg-white p-6 text-center">
      <h1 className="text-xl font-bold text-slate-950">Impossible de charger cette page</h1>
      <p className="mt-2 text-sm text-slate-600">
        Vérifiez votre connexion puis réessayez. Aucune donnée n’a été modifiée.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-5 min-h-11 rounded-xl bg-blue-800 px-4 font-semibold text-white"
      >
        Réessayer
      </button>
    </main>
  );
}
