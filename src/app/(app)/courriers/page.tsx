import type { Metadata } from "next";
import Link from "next/link";
import { AlarmClock, BarChart3, BookOpen, ChevronLeft, ChevronRight, Inbox, Paperclip, Plus, Search, SlidersHorizontal } from "lucide-react";
import clsx from "clsx";
import { getModule } from "@/lib/modules";
import { canManage, requireModule } from "@/lib/session";
import { formatDate } from "@/lib/format";
import { ModuleHero } from "@/components/module-hero";
import { StatCard } from "@/components/stat-card";
import { countByStatus, getCourrier, isOverdue, listCourriers, listDepartments, listOrgUsers, PAGE_SIZE, STATUS_META, STATUSES } from "./data";
import { parseFilters, toQuery, type SearchParams } from "./filters";
import { TYPE_LABEL, TYPES } from "./status-meta";
import { CourrierDetail } from "./courrier-detail";
import { StatusBadge } from "./status-badge";

export const metadata: Metadata = { title: "Gestion des courriers" };

type SP = SearchParams;

function hrefWith(base: SP, patch: Partial<SP>) {
  return `/courriers${toQuery(base, patch)}`;
}

export default async function CourriersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const { user } = await requireModule("courriers");
  const sp = await searchParams;
  const { filters: f, params: filters, page } = parseFilters(sp);
  const { status, direction, q, overdue } = f;
  const pageParams: SP = { ...filters, page: page > 1 ? String(page) : undefined };

  const [{ rows, total: matching }, counts, users, departments] = await Promise.all([
    listCourriers(user, f, page),
    countByStatus(user, direction),
    listOrgUsers(user.orgId),
    listDepartments(user.orgId),
  ]);
  const pages = Math.max(1, Math.ceil(matching / PAGE_SIZE));
  const advanced = !!(f.type || f.departmentId || filters.du || filters.au);
  const selectedId = sp.id ?? rows[0]?.id;
  const selected = selectedId ? await getCourrier(user, selectedId) : undefined;
  const total = STATUSES.reduce((a, s) => a + counts[s], 0);
  const now = new Date();
  const mod = getModule("courriers")!;

  return (
    <>
      <ModuleHero
        module={mod}
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/courriers/nouveau" className="btn min-h-12 bg-white px-5 text-[15px] text-brand-900 hover:bg-brand-50">
              <Plus className="size-[18px]" strokeWidth={2.4} aria-hidden />
              Enregistrer un courrier
            </Link>
            <Link href={`/courriers/registre${toQuery({ sens: filters.sens, type: filters.type, service: filters.service, du: filters.du, au: filters.au })}`} className="btn min-h-12 border border-white/30 bg-white/10 px-4 text-white hover:bg-white/20">
              <BookOpen className="size-[18px]" aria-hidden />
              Registre
            </Link>
            <Link href="/courriers/statistiques" className="btn min-h-12 border border-white/30 bg-white/10 px-4 text-white hover:bg-white/20">
              <BarChart3 className="size-[18px]" aria-hidden />
              Statistiques
            </Link>
          </div>
        }
      />

      <section aria-label="Indicateurs" className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        <StatCard label={canManage(user) ? "Courriers au total" : "Mes courriers"} value={total} />
        <StatCard label="À traiter" value={counts.A_TRAITER} tone={counts.A_TRAITER > 0 ? "warn" : undefined} />
        <StatCard label="En cours" value={counts.EN_COURS} />
        <StatCard label="En retard" value={counts.overdue} tone={counts.overdue > 0 ? "warn" : undefined} />
      </section>

      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:gap-[22px]">
        {/* Liste */}
        <section className={clsx("card min-w-0 flex-[999_1_620px] py-5", sp.id && "hidden lg:block")}>
          <div className="flex flex-col gap-3 px-5 md:px-[22px]">
            <div role="tablist" aria-label="Filtrer par statut" className="flex flex-wrap gap-2">
              {[
                { key: "tous", label: "Tous", n: total, patch: { statut: undefined, retard: undefined }, active: !status && !overdue },
                ...STATUSES.map((st) => ({ key: st, label: STATUS_META[st].label, n: counts[st], patch: { statut: st, retard: undefined }, active: st === status })),
                { key: "retard", label: "En retard", n: counts.overdue, patch: { statut: undefined, retard: "1" }, active: overdue },
              ].map((t) => (
                <Link
                  key={t.key}
                  role="tab"
                  aria-selected={t.active}
                  href={hrefWith(filters, { ...t.patch, id: undefined })}
                  className={clsx(
                    "flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-[13px] font-bold transition-colors",
                    t.active
                      ? t.key === "retard" ? "border-[#B42318] bg-[#B42318] text-white" : "border-brand-600 bg-brand-600 text-white"
                      : t.key === "retard" && t.n > 0 ? "border-[#F3C7C7] bg-white text-[#B42318] hover:bg-[#FDECEC]" : "border-line-strong bg-white text-ink hover:bg-soft",
                  )}
                >
                  {t.key === "retard" && <AlarmClock className="size-3.5" aria-hidden />}
                  {t.label} <span className="opacity-75">{t.n}</span>
                </Link>
              ))}
            </div>
            <form action="/courriers" className="flex flex-col gap-2">
              {status && <input type="hidden" name="statut" value={status} />}
              {overdue && <input type="hidden" name="retard" value="1" />}
              <div className="flex flex-wrap gap-2">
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
              </div>
              <details open={advanced} className="group">
                <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-lg py-1 text-[13px] font-bold text-brand-700 hover:text-brand-900">
                  <SlidersHorizontal className="size-4" aria-hidden />
                  Plus de filtres{advanced ? " (actifs)" : ""}
                </summary>
                <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                  <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Type
                    <select name="type" defaultValue={f.type ?? ""} className="min-h-[42px] rounded-xl border border-line-strong bg-white px-3 text-sm font-semibold text-ink">
                      <option value="">Tous les types</option>
                      {TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Service
                    <select name="service" defaultValue={f.departmentId ?? ""} className="min-h-[42px] rounded-xl border border-line-strong bg-white px-3 text-sm font-semibold text-ink">
                      <option value="">Tous les services</option>
                      {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Du
                    <input type="date" name="du" defaultValue={filters.du} className="min-h-[42px] rounded-xl border border-line-strong bg-white px-3 text-sm text-ink" />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Au
                    <input type="date" name="au" defaultValue={filters.au} className="min-h-[42px] rounded-xl border border-line-strong bg-white px-3 text-sm text-ink" />
                  </label>
                </div>
                {advanced && (
                  <Link href={hrefWith({ statut: status, retard: overdue ? "1" : undefined }, {})} className="mt-2 inline-block text-[13px] font-semibold text-muted underline hover:text-ink">
                    Effacer les filtres
                  </Link>
                )}
              </details>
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
                <table className="w-full min-w-[680px] border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#F8FAFC] text-left text-xs font-bold uppercase tracking-wide text-muted">
                      <th className="px-[22px] py-3">Référence</th>
                      <th className="px-[22px] py-3">Objet</th>
                      <th className="px-[22px] py-3">Service</th>
                      <th className="px-[22px] py-3">Échéance</th>
                      <th className="px-[22px] py-3">Statut</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => {
                      const active = r.id === selected?.id;
                      const late = isOverdue(r, now);
                      return (
                        <tr key={r.id} className={clsx("border-t border-[#EEF1F6] transition-colors hover:bg-[#F6F8FB]", active && "bg-[#EEF8F3] shadow-[inset_3px_0_0_var(--color-brand-600)]")}>
                          <td className="whitespace-nowrap px-[22px] py-[15px] align-top">
                            <Link href={hrefWith(pageParams, { id: r.id })} className="font-bold hover:text-brand-700" aria-current={active ? "true" : undefined}>
                              {r.reference}
                            </Link>
                            <span className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                              {formatDate(r.receivedAt)}
                              {r.attachments.length > 0 && (
                                <span className="flex items-center gap-0.5" title={`${r.attachments.length} pièce(s) jointe(s)`}>
                                  <Paperclip className="size-3" aria-hidden />
                                  {r.attachments.length}
                                  <span className="sr-only">pièce(s) jointe(s)</span>
                                </span>
                              )}
                            </span>
                          </td>
                          <td className="px-[22px] py-[15px] align-top">
                            <span className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-ink">{r.subject}</span>
                              {r.priority === "URGENTE" && <span className="rounded-md bg-[#FDECEC] px-1.5 py-0.5 text-[11px] font-bold text-[#B42318]">Urgent</span>}
                            </span>
                            <span className="mt-0.5 block text-[13px] text-muted">{r.correspondent}</span>
                          </td>
                          <td className="px-[22px] py-[15px] align-top text-body">{r.department?.name ?? "—"}</td>
                          <td className={clsx("whitespace-nowrap px-[22px] py-[15px] align-top", late ? "font-bold text-[#B42318]" : "text-muted")}>
                            {r.dueAt ? formatDate(r.dueAt) : "—"}
                            {late && <span className="mt-1 flex items-center gap-1 text-xs"><AlarmClock className="size-3" aria-hidden />En retard</span>}
                          </td>
                          <td className="px-[22px] py-[15px] align-top"><StatusBadge status={r.status} /></td>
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
                    <Link href={hrefWith(pageParams, { id: r.id })} className="flex flex-col gap-1.5 px-5 py-4 active:bg-soft">
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold">{r.reference}</span>
                        <StatusBadge status={r.status} />
                      </span>
                      <span className="text-[15px] font-semibold leading-snug">{r.subject}</span>
                      <span className="text-[13px] text-muted">{r.correspondent} · {formatDate(r.receivedAt)}</span>
                      {(isOverdue(r, now) || r.attachments.length > 0 || r.priority === "URGENTE") && (
                        <span className="flex flex-wrap items-center gap-2 text-xs font-bold">
                          {r.priority === "URGENTE" && <span className="rounded-md bg-[#FDECEC] px-1.5 py-0.5 text-[#B42318]">Urgent</span>}
                          {isOverdue(r, now) && <span className="flex items-center gap-1 text-[#B42318]"><AlarmClock className="size-3.5" aria-hidden />En retard</span>}
                          {r.attachments.length > 0 && <span className="flex items-center gap-1 text-muted"><Paperclip className="size-3.5" aria-hidden />{r.attachments.length}</span>}
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}

          {matching > 0 && (
            <nav aria-label="Pagination" className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#EEF1F6] px-5 pt-4 md:px-[22px]">
              <span className="text-sm text-muted">
                {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, matching)} sur {matching}
              </span>
              {pages > 1 && (
                <span className="flex items-center gap-2">
                  {page > 1 ? (
                    <Link href={hrefWith(filters, { page: page - 1 > 1 ? String(page - 1) : undefined })} className="btn-secondary min-h-10 px-3" rel="prev">
                      <ChevronLeft className="size-4" aria-hidden />Précédent
                    </Link>
                  ) : (
                    <span className="btn-secondary min-h-10 px-3 opacity-50" aria-disabled="true"><ChevronLeft className="size-4" aria-hidden />Précédent</span>
                  )}
                  <span className="text-sm font-semibold">Page {page} / {pages}</span>
                  {page < pages ? (
                    <Link href={hrefWith(filters, { page: String(page + 1) })} className="btn-secondary min-h-10 px-3" rel="next">
                      Suivant<ChevronRight className="size-4" aria-hidden />
                    </Link>
                  ) : (
                    <span className="btn-secondary min-h-10 px-3 opacity-50" aria-disabled="true">Suivant<ChevronRight className="size-4" aria-hidden /></span>
                  )}
                </span>
              )}
            </nav>
          )}
        </section>

        {/* Détail */}
        {selected && (
          <div className={clsx("min-w-0 flex-[1_1_340px]", !sp.id && "hidden lg:block")}>
            {sp.id && (
              <Link href={hrefWith(pageParams, { id: undefined })} className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-brand-700 lg:hidden">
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
