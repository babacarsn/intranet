import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, Inbox, Plus, Search } from "lucide-react";
import clsx from "clsx";
import { getModule } from "@/lib/modules";
import { canManage, requireModule } from "@/lib/session";
import { formatDate } from "@/lib/format";
import type { CourrierDirection, CourrierStatus } from "@/db/schema";
import { ModuleHero } from "@/components/module-hero";
import { StatCard } from "@/components/stat-card";
import { countByStatus, getCourrier, listCourriers, listOrgUsers, STATUS_META, STATUSES } from "./data";
import { CourrierDetail } from "./courrier-detail";
import { StatusBadge } from "./status-badge";

export const metadata: Metadata = { title: "Gestion des courriers" };

type SP = { statut?: string; sens?: string; q?: string; id?: string };

function hrefWith(base: SP, patch: Partial<SP>) {
  const p = new URLSearchParams();
  const merged = { ...base, ...patch };
  for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `/courriers?${s}` : "/courriers";
}

export default async function CourriersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const { user } = await requireModule("courriers");
  const sp = await searchParams;
  const status = STATUSES.includes(sp.statut as CourrierStatus) ? (sp.statut as CourrierStatus) : undefined;
  const direction = sp.sens === "ENTRANT" || sp.sens === "SORTANT" ? (sp.sens as CourrierDirection) : undefined;
  const q = sp.q?.trim() || undefined;
  const filters: SP = { statut: status, sens: direction, q };

  const [rows, counts, users] = await Promise.all([
    listCourriers(user, { status, direction, q }),
    countByStatus(user, direction),
    listOrgUsers(user.orgId),
  ]);
  const selectedId = sp.id ?? rows[0]?.id;
  const selected = selectedId ? await getCourrier(user, selectedId) : undefined;
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const mod = getModule("courriers")!;

  return (
    <>
      <ModuleHero
        module={mod}
        action={
          <Link href="/courriers/nouveau" className="btn min-h-12 bg-white px-5 text-[15px] text-brand-900 hover:bg-brand-50">
            <Plus className="size-[18px]" strokeWidth={2.4} aria-hidden />
            Enregistrer un courrier
          </Link>
        }
      />

      <section aria-label="Indicateurs" className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        <StatCard label={canManage(user) ? "Courriers au total" : "Mes courriers"} value={total} />
        <StatCard label="À traiter" value={counts.A_TRAITER} tone={counts.A_TRAITER > 0 ? "warn" : undefined} />
        <StatCard label="En cours" value={counts.EN_COURS} />
        <StatCard label="Traités" value={counts.TRAITE} />
      </section>

      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:gap-[22px]">
        {/* Liste */}
        <section className={clsx("card min-w-0 flex-[999_1_620px] py-5", sp.id && "hidden lg:block")}>
          <div className="flex flex-col gap-3 px-5 md:px-[22px]">
            <div role="tablist" aria-label="Filtrer par statut" className="flex flex-wrap gap-2">
              {[{ key: undefined, label: "Tous", n: total }, ...STATUSES.map((s) => ({ key: s, label: STATUS_META[s].label, n: counts[s] }))].map((t) => {
                const active = t.key === status;
                return (
                  <Link
                    key={t.label}
                    role="tab"
                    aria-selected={active}
                    href={hrefWith(filters, { statut: t.key, id: undefined })}
                    className={clsx(
                      "flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-[13px] font-bold transition-colors",
                      active ? "border-brand-600 bg-brand-600 text-white" : "border-line-strong bg-white text-ink hover:bg-soft",
                    )}
                  >
                    {t.label} <span className="opacity-75">{t.n}</span>
                  </Link>
                );
              })}
            </div>
            <form action="/courriers" className="flex flex-wrap gap-2">
              {status && <input type="hidden" name="statut" value={status} />}
              <label className="flex min-h-[42px] flex-1 basis-56 items-center gap-2 rounded-xl bg-page px-3.5 text-muted">
                <Search className="size-[17px]" aria-hidden />
                <span className="sr-only">Rechercher</span>
                <input name="q" defaultValue={q} placeholder="Référence, correspondant, objet…" className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none" />
              </label>
              <label className="sr-only" htmlFor="sens">Sens</label>
              <select id="sens" name="sens" defaultValue={direction ?? ""} className="min-h-[42px] rounded-xl border border-line-strong bg-white px-3 text-sm font-semibold">
                <option value="">Entrants et sortants</option>
                <option value="ENTRANT">Entrants</option>
                <option value="SORTANT">Sortants</option>
              </select>
              <button type="submit" className="btn-secondary min-h-[42px]">Filtrer</button>
            </form>
          </div>

          {rows.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-6 py-14 text-center text-muted">
              <Inbox className="size-10 text-line-strong" aria-hidden />
              <p>Aucun courrier ne correspond à ces critères.</p>
            </div>
          ) : (
            <>
              {/* Tableau (tablette et ordinateur) */}
              <div className="mt-4 hidden overflow-x-auto md:block">
                <table className="w-full min-w-[640px] border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#F8FAFC] text-left text-xs font-bold uppercase tracking-wide text-muted">
                      <th className="px-[22px] py-3">Référence</th>
                      <th className="px-[22px] py-3">Correspondant</th>
                      <th className="px-[22px] py-3">Objet</th>
                      <th className="px-[22px] py-3">Date</th>
                      <th className="px-[22px] py-3">Statut</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => {
                      const active = r.id === selected?.id;
                      return (
                        <tr key={r.id} className={clsx("border-t border-[#EEF1F6] transition-colors hover:bg-[#F6F8FB]", active && "bg-[#EEF8F3] shadow-[inset_3px_0_0_var(--color-brand-600)]")}>
                          <td className="whitespace-nowrap px-[22px] py-[15px] font-bold">
                            <Link href={hrefWith(filters, { id: r.id })} className="hover:text-brand-700" aria-current={active ? "true" : undefined}>
                              {r.reference}
                            </Link>
                            {r.priority === "URGENTE" && <span className="ml-2 rounded-md bg-[#FDECEC] px-1.5 py-0.5 text-[11px] font-bold text-[#B42318]">Urgent</span>}
                          </td>
                          <td className="px-[22px] py-[15px] text-body">{r.correspondent}</td>
                          <td className="px-[22px] py-[15px] text-body">{r.subject}</td>
                          <td className="whitespace-nowrap px-[22px] py-[15px] text-muted">{formatDate(r.receivedAt)}</td>
                          <td className="px-[22px] py-[15px]"><StatusBadge status={r.status} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Cartes (mobile) */}
              <ul className="mt-4 flex flex-col md:hidden">
                {rows.map((r) => (
                  <li key={r.id} className="border-t border-[#EEF1F6]">
                    <Link href={hrefWith(filters, { id: r.id })} className="flex flex-col gap-1.5 px-5 py-4 active:bg-soft">
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold">{r.reference}</span>
                        <StatusBadge status={r.status} />
                      </span>
                      <span className="text-[15px] font-semibold leading-snug">{r.subject}</span>
                      <span className="text-[13px] text-muted">{r.correspondent} · {formatDate(r.receivedAt)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        {/* Détail */}
        {selected && (
          <div className={clsx("min-w-0 flex-[1_1_340px]", !sp.id && "hidden lg:block")}>
            {sp.id && (
              <Link href={hrefWith(filters, { id: undefined })} className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-brand-700 lg:hidden">
                <ChevronLeft className="size-4" strokeWidth={2.2} aria-hidden />
                Tous les courriers
              </Link>
            )}
            <CourrierDetail courrier={selected} user={user} users={users} />
          </div>
        )}
      </div>
    </>
  );
}
