import Link from "next/link";

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        {eyebrow ? (
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 max-w-2xl text-sm text-slate-600">{description}</p>
        ) : null}
      </div>
      {action ? (
        <Link
          href={action.href}
          className="flex min-h-11 shrink-0 items-center rounded-xl bg-blue-800 px-4 text-sm font-semibold text-white hover:bg-blue-900"
        >
          {action.label}
        </Link>
      ) : null}
    </div>
  );
}

export function Surface({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}
    >
      {children}
    </section>
  );
}

export function MetricCard({
  label,
  value,
  tone = "blue",
  href,
}: {
  label: string;
  value: string;
  tone?: "blue" | "orange" | "red" | "green";
  href: string;
}) {
  const tones = {
    blue: "border-blue-100 bg-blue-50 text-blue-950",
    orange: "border-orange-200 bg-orange-50 text-orange-950",
    red: "border-red-200 bg-red-50 text-red-950",
    green: "border-emerald-200 bg-emerald-50 text-emerald-950",
  };
  return (
    <Link
      href={href}
      className={`block min-h-32 rounded-2xl border p-5 transition hover:-translate-y-0.5 hover:shadow-md ${tones[tone]}`}
    >
      <p className="text-xs font-bold uppercase tracking-[0.13em] opacity-70">
        {label}
      </p>
      <p className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
        {value}
      </p>
      <span className="mt-2 inline-flex text-sm font-semibold">Voir le radar →</span>
    </Link>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center">
      <h2 className="font-semibold text-slate-900">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">
        {description}
      </p>
      {action ? (
        <Link
          href={action.href}
          className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-blue-800 px-4 text-sm font-semibold text-white hover:bg-blue-900"
        >
          {action.label}
        </Link>
      ) : null}
    </div>
  );
}

export function StatusBadge({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "blue" | "orange" | "red" | "green";
}) {
  const tones = {
    neutral: "bg-slate-100 text-slate-700",
    blue: "bg-blue-100 text-blue-800",
    orange: "bg-orange-100 text-orange-900",
    red: "bg-red-100 text-red-800",
    green: "bg-emerald-100 text-emerald-800",
  };
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function Notice({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-5">
      <section className="max-w-lg rounded-3xl border border-orange-200 bg-white p-7 shadow-sm">
        <p className="text-xs font-black tracking-[0.18em] text-blue-900">DASH FLASH</p>
        <h1 className="mt-4 text-xl font-bold text-slate-950">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">{children}</p>
      </section>
    </main>
  );
}
