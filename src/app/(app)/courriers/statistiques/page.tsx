import type { Metadata } from "next";
import Link from "next/link";
import clsx from "clsx";
import { and, count, eq, gte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { getModule } from "@/lib/modules";
import { requireModule } from "@/lib/session";
import { ModuleHero } from "@/components/module-hero";
import { StatCard } from "@/components/stat-card";
import { OPEN_STATUSES, visibilityFilter } from "../data";
import { STATUS_META, TYPE_LABEL } from "../status-meta";
import type { CourrierType } from "@/db/schema";

export const metadata: Metadata = { title: "Statistiques des courriers" };

const PERIODS = {
  "30j": { label: "30 derniers jours", days: 30 },
  "90j": { label: "3 derniers mois", days: 90 },
  "12m": { label: "12 derniers mois", days: 365 },
} as const;
type PeriodKey = keyof typeof PERIODS;

const c = schema.courriers;
const MONTHS_SHORT = ["jan", "fév", "mar", "avr", "mai", "juin", "juil", "aoû", "sep", "oct", "nov", "déc"];
const nf = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

/** Barres horizontales simples (une seule série : le titre la nomme, pas de légende). */
function HBars({ title, rows, unit = "courrier" }: { title: string; rows: { label: string; value: number }[]; unit?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <section className="card flex flex-col gap-4 p-5 md:p-6">
      <h2 className="text-lg font-extrabold">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">Pas de données sur la période.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((r) => (
            <li key={r.label} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-sm" title={`${r.label} : ${r.value} ${unit}${r.value > 1 ? "s" : ""}`}>
              <span className="truncate text-body">{r.label}</span>
              <span className="h-3 rounded-full bg-soft">
                <span className="block h-3 rounded-full bg-brand-600" style={{ width: `${(r.value / max) * 100}%`, minWidth: r.value ? 6 : 0 }} />
              </span>
              <span className="w-8 text-right font-bold tabular-nums">{r.value}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default async function StatsPage({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const { user } = await requireModule("courriers");
  const sp = await searchParams;
  const period: PeriodKey = sp.periode && sp.periode in PERIODS ? (sp.periode as PeriodKey) : "12m";
  const since = new Date(Date.now() - PERIODS[period].days * 86400_000);
  const scope = and(visibilityFilter(user), gte(c.receivedAt, since))!;

  // Date de passage en « Traité » : premier événement correspondant.
  const treatedAt = sql<Date | null>`(select min(e.created_at) from ${schema.courrierEvents} e where e.courrier_id = ${c.id} and e.type = 'STATUS_CHANGED' and e.message = ${`Statut : ${STATUS_META.TRAITE.label}`})`;

  const [byDirection, [delay], [late], byMonth, byService, byType] = await Promise.all([
    db.select({ direction: c.direction, n: count() }).from(c).where(scope).groupBy(c.direction),
    db
      .select({
        treated: sql<number>`count(*) filter (where ${c.status} in ('TRAITE','ARCHIVE'))`,
        avgDays: sql<number | null>`avg(extract(epoch from (${treatedAt} - ${c.createdAt})) / 86400)`,
        withDue: sql<number>`count(*) filter (where ${c.dueAt} is not null and ${treatedAt} is not null)`,
        onTime: sql<number>`count(*) filter (where ${c.dueAt} is not null and ${treatedAt} <= ${c.dueAt})`,
      })
      .from(c)
      .where(scope),
    db
      .select({ n: count() })
      .from(c)
      .where(and(visibilityFilter(user), sql`${c.status} in (${sql.join(OPEN_STATUSES.map((s) => sql`${s}`), sql`, `)})`, sql`${c.dueAt} < now()`)),
    db
      .select({ month: sql<string>`to_char(date_trunc('month', ${c.receivedAt}), 'YYYY-MM')`, n: count() })
      .from(c)
      .where(scope)
      .groupBy(sql`1`)
      .orderBy(sql`1`),
    db
      .select({ name: sql<string>`coalesce(${schema.departments.name}, 'Sans service')`, n: count() })
      .from(c)
      .leftJoin(schema.departments, eq(schema.departments.id, c.departmentId))
      .where(scope)
      .groupBy(sql`1`)
      .orderBy(sql`2 desc`),
    db.select({ type: c.type, n: count() }).from(c).where(scope).groupBy(c.type).orderBy(sql`2 desc`),
  ]);

  const entrants = Number(byDirection.find((d) => d.direction === "ENTRANT")?.n ?? 0);
  const sortants = Number(byDirection.find((d) => d.direction === "SORTANT")?.n ?? 0);
  const avg = delay?.avgDays != null ? Number(delay.avgDays) : null;
  const withDue = Number(delay?.withDue ?? 0);
  const onTimeRate = withDue ? Math.round((Number(delay.onTime) / withDue) * 100) : null;

  // Mois de la période, y compris ceux sans courrier.
  const months: { key: string; label: string; value: number }[] = [];
  const nMonths = period === "12m" ? 12 : period === "90j" ? 3 : 1;
  const now = new Date();
  for (let i = nMonths - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = d.toISOString().slice(0, 7);
    const label = MONTHS_SHORT[d.getUTCMonth()];
    months.push({ key, label, value: Number(byMonth.find((m) => m.month === key)?.n ?? 0) });
  }
  const maxMonth = Math.max(1, ...months.map((m) => m.value));

  return (
    <>
      <ModuleHero module={getModule("courriers")!} trail={[{ label: "Gestion des courriers", href: "/courriers" }, { label: "Statistiques" }]} />

      <nav aria-label="Période" className="flex flex-wrap gap-2">
        {(Object.keys(PERIODS) as PeriodKey[]).map((k) => (
          <Link
            key={k}
            href={`/courriers/statistiques?periode=${k}`}
            aria-current={k === period ? "page" : undefined}
            className={clsx(
              "flex min-h-10 items-center rounded-full border px-4 text-[13px] font-bold",
              k === period ? "border-brand-900 bg-brand-900 text-white shadow-card" : "border-line-strong bg-white text-ink hover:bg-soft",
            )}
          >
            {PERIODS[k].label}
          </Link>
        ))}
      </nav>

      <section aria-label="Indicateurs" className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        <StatCard label="Courriers entrants" value={entrants} />
        <StatCard label="Courriers sortants" value={sortants} />
        <StatCard label="Délai moyen de traitement" value={avg == null ? "—" : `${nf.format(avg)} j`} />
        <StatCard label="Traités dans les délais" value={onTimeRate == null ? "—" : `${onTimeRate} %`} />
      </section>
      <p className="-mt-2 text-sm text-muted">
        {Number(delay?.treated ?? 0)} courrier(s) traité(s) sur la période · {Number(late?.n ?? 0)} en retard aujourd’hui ·
        délai mesuré entre l’enregistrement et le passage en « Traité ».
      </p>

      {/* Volume par mois : une seule série, barres verticales */}
      <section className="card flex flex-col gap-4 p-5 md:p-6">
        <h2 className="text-lg font-extrabold">Courriers par mois (entrants et sortants)</h2>
        <div className="flex h-56 items-end gap-1 border-b sm:gap-2 border-line-strong pb-px" role="img" aria-label={months.map((m) => `${m.label} : ${m.value}`).join(", ")}>
          {months.map((m) => (
            <div key={m.key} className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5" title={`${m.label} : ${m.value} courrier(s)`}>
              <span className="text-xs font-bold tabular-nums text-ink">{m.value || ""}</span>
              <span
                className="w-full max-w-12 rounded-t-[4px] bg-brand-600 transition-colors group-hover:bg-brand-800"
                style={{ height: `${(m.value / maxMonth) * 78}%`, minHeight: m.value ? 4 : 0 }}
              />
            </div>
          ))}
        </div>
        <div className="flex gap-1 sm:gap-2" aria-hidden>
          {months.map((m) => (
            <span key={m.key} className="min-w-0 flex-1 text-center text-[10px] text-muted sm:text-xs">{m.label}</span>
          ))}
        </div>
        <details className="text-sm">
          <summary className="cursor-pointer font-semibold text-brand-700">Voir les données</summary>
          <table className="mt-2 w-full max-w-sm text-left">
            <thead><tr className="text-muted"><th className="py-1">Mois</th><th className="py-1 text-right">Courriers</th></tr></thead>
            <tbody>{months.map((m) => <tr key={m.key} className="border-t border-line"><td className="py-1">{m.key}</td><td className="py-1 text-right font-semibold">{m.value}</td></tr>)}</tbody>
          </table>
        </details>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <HBars title="Courriers par service" rows={byService.map((r) => ({ label: r.name, value: Number(r.n) }))} />
        <HBars title="Courriers par type" rows={byType.map((r) => ({ label: TYPE_LABEL[r.type as CourrierType], value: Number(r.n) }))} />
      </div>
    </>
  );
}
