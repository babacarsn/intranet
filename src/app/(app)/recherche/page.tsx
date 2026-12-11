import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { getAccessibleModules, requireUser } from "@/lib/session";
import { formatDate } from "@/lib/format";
import { ModuleIcon } from "@/components/module-icon";
import { listCourriers } from "../courriers/data";
import { StatusBadge } from "../courriers/status-badge";

export const metadata: Metadata = { title: "Recherche" };

function norm(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireUser();
  const q = (await searchParams).q?.trim() ?? "";
  const modules = await getAccessibleModules(user);
  const nq = norm(q);
  const appHits = q ? modules.filter((m) => norm(`${m.name} ${m.description}`).includes(nq)) : modules;
  const canSeeCourriers = modules.some((m) => m.key === "courriers");
  const courrierHits = q && canSeeCourriers ? (await listCourriers(user, { q }, 1, 20)).rows : [];

  return (
    <section className="card flex flex-col gap-6 p-6 md:p-8">
      <form action="/recherche" className="flex items-center gap-2.5 rounded-full border border-line-strong bg-white py-1.5 pl-4 pr-1.5">
        <Search className="size-5 text-muted" aria-hidden />
        <label htmlFor="q" className="sr-only">Rechercher</label>
        <input id="q" name="q" defaultValue={q} autoFocus placeholder="Rechercher une application, un courrier…" className="min-w-0 flex-1 bg-transparent py-2 outline-none" />
        <button type="submit" aria-label="Rechercher" className="grid size-10 place-items-center rounded-full bg-brand-600 text-white hover:bg-brand-700">
          <ArrowRight className="size-[18px]" strokeWidth={2.2} aria-hidden />
        </button>
      </form>

      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-extrabold">Applications <span className="font-semibold text-muted">({appHits.length})</span></h2>
        {appHits.length === 0 ? (
          <p className="text-muted">Aucune application ne correspond.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {appHits.map((m) => (
              <Link key={m.key} href={m.href} className="flex items-center gap-3 rounded-2xl border border-line p-3.5 hover:bg-soft">
                <span className="grid size-11 place-items-center rounded-xl bg-soft" style={{ color: m.color }}>
                  <ModuleIcon moduleKey={m.key} className="size-[22px]" />
                </span>
                <span className="font-bold">{m.name}</span>
              </Link>
            ))}
          </div>
        )}
      </div>

      {q && canSeeCourriers && (
        <div className="flex flex-col gap-3">
          <h2 className="text-lg font-extrabold">Courriers <span className="font-semibold text-muted">({courrierHits.length})</span></h2>
          {courrierHits.length === 0 ? (
            <p className="text-muted">Aucun courrier ne correspond.</p>
          ) : (
            <ul className="divide-y divide-[#EEF1F6] rounded-2xl border border-line">
              {courrierHits.slice(0, 20).map((c) => (
                <li key={c.id}>
                  <Link href={`/courriers?id=${c.id}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-soft">
                    <span className="flex flex-col">
                      <span className="font-bold">{c.reference} · {c.subject}</span>
                      <span className="text-sm text-muted">{c.correspondent} · {formatDate(c.receivedAt)}</span>
                    </span>
                    <StatusBadge status={c.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
