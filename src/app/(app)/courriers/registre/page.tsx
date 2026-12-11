import type { Metadata } from "next";
import Link from "next/link";
import { FileSpreadsheet } from "lucide-react";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getModule } from "@/lib/modules";
import { requireModule } from "@/lib/session";
import { formatDate, formatLongDate } from "@/lib/format";
import { ModuleHero } from "@/components/module-hero";
import { PrintButton } from "@/components/print-button";
import { listDepartments, listForRegister } from "../data";
import { parseFilters, toQuery, type SearchParams } from "../filters";
import { CHANNEL_LABEL, STATUS_META, TYPE_LABEL, TYPES } from "../status-meta";

export const metadata: Metadata = { title: "Registre des courriers" };

const iso = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Dakar" }).format(d);

export default async function RegistrePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { user } = await requireModule("courriers");
  const sp = await searchParams;
  // Par défaut : courriers entrants du mois en cours.
  const now = new Date();
  const withDefaults: SearchParams = {
    ...sp,
    sens: sp.sens ?? "ENTRANT",
    du: sp.du ?? iso(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))),
    au: sp.au ?? iso(now),
  };
  const { filters, params } = parseFilters(withDefaults);
  const [rows, departments, org] = await Promise.all([
    listForRegister(user, { ...filters, status: undefined, overdue: false }),
    listDepartments(user.orgId),
    db.query.organizations.findFirst({ where: eq(schema.organizations.id, user.orgId), columns: { name: true } }),
  ]);
  const exportParams = { sens: params.sens ?? "TOUS", type: params.type, service: params.service, du: params.du, au: params.au, q: params.q };
  const title = params.sens === "SORTANT" ? "Registre des courriers sortants" : params.sens === "ENTRANT" ? "Registre des courriers entrants" : "Registre des courriers";

  return (
    <>
      <div className="print:hidden">
        <ModuleHero module={getModule("courriers")!} trail={[{ label: "Gestion des courriers", href: "/courriers" }, { label: "Registre" }]} />
      </div>

      {/* Filtres */}
      <form action="/courriers/registre" className="card grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-[repeat(5,minmax(0,1fr))_auto] lg:items-end print:hidden">
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Sens
          <select name="sens" defaultValue={params.sens ?? "TOUS"} className="input min-h-[42px] text-sm font-semibold">
            <option value="ENTRANT">Entrants</option>
            <option value="SORTANT">Sortants</option>
            <option value="TOUS">Entrants et sortants</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Du
          <input type="date" name="du" defaultValue={params.du} className="input min-h-[42px] text-sm" />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Au
          <input type="date" name="au" defaultValue={params.au} className="input min-h-[42px] text-sm" />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Type
          <select name="type" defaultValue={params.type ?? ""} className="input min-h-[42px] text-sm font-semibold">
            <option value="">Tous les types</option>
            {TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Service
          <select name="service" defaultValue={params.service ?? ""} className="input min-h-[42px] text-sm font-semibold">
            <option value="">Tous les services</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </label>
        <button type="submit" className="btn-primary min-h-[42px]">Afficher</button>
      </form>

      <section className="card p-5 md:p-7 print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-muted">{org?.name}</p>
            <h1 className="text-2xl font-extrabold">{title}</h1>
            <p className="mt-1 text-sm text-muted">
              Du {params.du ? formatDate(new Date(params.du)) : "début"} au {params.au ? formatDate(new Date(params.au)) : formatDate(now)} · {rows.length} courrier{rows.length > 1 ? "s" : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 print:hidden">
            <a href={`/api/courriers/registre${toQuery(exportParams)}`} className="btn-secondary">
              <FileSpreadsheet className="size-4" aria-hidden />
              Exporter Excel
            </a>
            <PrintButton className="btn-primary" />
          </div>
        </div>

        {rows.length === 0 ? (
          <p className="py-10 text-center text-muted">Aucun courrier sur cette période.</p>
        ) : (
          <div className="overflow-x-auto print:overflow-visible">
            <table className="w-full min-w-[900px] border-collapse text-[13px] print:min-w-0 print:text-[9.5pt]">
              <thead>
                <tr className="border-y border-line-strong bg-[#F8FAFC] text-left text-[11px] font-bold uppercase tracking-wide text-muted print:bg-transparent">
                  <th className="px-2.5 py-2.5">N°</th>
                  <th className="px-2.5 py-2.5">Date</th>
                  <th className="px-2.5 py-2.5">Référence</th>
                  <th className="px-2.5 py-2.5">Correspondant</th>
                  <th className="px-2.5 py-2.5">Réf. corresp.</th>
                  <th className="px-2.5 py-2.5">Objet</th>
                  <th className="px-2.5 py-2.5">Type</th>
                  <th className="px-2.5 py-2.5">Mode</th>
                  <th className="px-2.5 py-2.5">Service</th>
                  <th className="px-2.5 py-2.5">Affecté à</th>
                  <th className="px-2.5 py-2.5">Statut</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.id} className="break-inside-avoid border-b border-[#EEF1F6] align-top">
                    <td className="px-2.5 py-2 text-muted">{i + 1}</td>
                    <td className="whitespace-nowrap px-2.5 py-2">{formatDate(r.receivedAt)}</td>
                    <td className="whitespace-nowrap px-2.5 py-2 font-bold">
                      <Link href={`/courriers?id=${r.id}`} className="hover:text-brand-700 print:no-underline">{r.reference}</Link>
                    </td>
                    <td className="px-2.5 py-2">{r.correspondent}</td>
                    <td className="px-2.5 py-2 text-muted">{r.externalReference ?? "—"}</td>
                    <td className="px-2.5 py-2">{r.subject}</td>
                    <td className="px-2.5 py-2">{TYPE_LABEL[r.type]}</td>
                    <td className="px-2.5 py-2">{CHANNEL_LABEL[r.channel]}</td>
                    <td className="px-2.5 py-2">{r.department?.name ?? "—"}</td>
                    <td className="px-2.5 py-2">{r.assignee?.name ?? "—"}</td>
                    <td className="whitespace-nowrap px-2.5 py-2">{STATUS_META[r.status].label}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-6 hidden text-xs text-muted print:block">Édité le {formatLongDate(now)} par {user.name}.</p>
      </section>
    </>
  );
}
