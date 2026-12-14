export default function AppLoading() {
  return (
    <div role="status" aria-label="Chargement de Dash Flash" className="space-y-4">
      <div className="h-8 w-48 animate-pulse rounded-lg bg-slate-200" />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="h-32 animate-pulse rounded-2xl bg-slate-200" />
        <div className="h-32 animate-pulse rounded-2xl bg-slate-200" />
        <div className="h-32 animate-pulse rounded-2xl bg-slate-200" />
      </div>
      <div className="h-24 animate-pulse rounded-2xl bg-slate-200" />
    </div>
  );
}
