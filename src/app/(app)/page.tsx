import Image from "next/image";
import Link from "next/link";
import { and, desc, eq, gte, asc } from "drizzle-orm";
import { ArrowRight, Calendar, Clock, LayoutGrid, MapPin, Megaphone, Search } from "lucide-react";
import { db, schema } from "@/db";
import { getAccessibleModules, requireUser } from "@/lib/session";
import { dayParts, formatLongDate, formatTime, greeting, timeAgo } from "@/lib/format";
import { ModuleIcon } from "@/components/module-icon";
import { SectionTitle } from "@/components/section-title";

const NEWS_COLORS: Record<string, string> = {
  Informations: "#0F8A65",
  Direction: "#E07A1F",
  "Ressources humaines": "#1F9D57",
};
const TAG_STYLES: Record<string, string> = {
  Important: "bg-[#FDECEC] text-[#B42318]",
  Formation: "bg-brand-50 text-brand-700",
};

export default async function PortalPage() {
  const user = await requireUser();
  const now = new Date();
  const [modules, news, upcoming] = await Promise.all([
    getAccessibleModules(user),
    db
      .select()
      .from(schema.announcements)
      .where(eq(schema.announcements.orgId, user.orgId))
      .orderBy(desc(schema.announcements.createdAt))
      .limit(3),
    db
      .select()
      .from(schema.events)
      .where(and(eq(schema.events.orgId, user.orgId), gte(schema.events.endsAt, now)))
      .orderBy(asc(schema.events.startsAt))
      .limit(3),
  ]);
  const firstName = (user.name ?? "").split(" ")[0];

  return (
    <>
      {/* Bannière */}
      <section className="relative flex flex-col justify-center gap-3 overflow-hidden rounded-3xl bg-brand-900 px-5 py-6 text-white shadow-hero md:min-h-[300px] md:gap-4 md:rounded-[30px] md:px-11 md:py-10">
        <Image
          src="/images/hero.jpg"
          alt=""
          fill
          priority
          sizes="(min-width: 768px) 62vw, 100vw"
          className="object-cover md:left-auto! md:w-[62%]!"
        />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-brand-900/55 to-brand-900/90 md:bg-gradient-to-r md:from-brand-900 md:from-35% md:via-brand-900/75 md:via-50% md:to-transparent md:to-75%" />
        <span className="relative flex items-center gap-2 self-start rounded-full bg-white/15 px-3.5 py-2 text-[13px] font-medium md:text-[15px]">
          <Calendar className="size-4" aria-hidden />
          {formatLongDate(now)}
        </span>
        <h1 className="relative text-[30px] font-extrabold leading-none tracking-tight md:text-[52px]">
          {greeting(now)} {firstName}
        </h1>
        <p className="relative max-w-[500px] text-sm leading-relaxed text-brand-100 md:text-[17px]">
          Bienvenue sur votre intranet. Toutes les applications de l’entreprise sont réunies ici.
        </p>
        <form action="/recherche" className="relative mt-1 flex max-w-[510px] items-center gap-2.5 rounded-full bg-white py-1.5 pl-4 pr-1.5 text-ink">
          <Search className="size-5 shrink-0" strokeWidth={2} aria-hidden />
          <label htmlFor="q" className="sr-only">Rechercher</label>
          <input id="q" name="q" placeholder="Rechercher une application, un document…" className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none placeholder:text-muted md:text-[15px]" />
          <button type="submit" aria-label="Lancer la recherche" className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-600 text-white hover:bg-brand-700 md:size-10">
            <ArrowRight className="size-[18px]" strokeWidth={2.2} aria-hidden />
          </button>
        </form>
        <span className="absolute bottom-6 right-7 hidden items-center gap-2.5 rounded-2xl border border-white/20 bg-[rgb(3_30_22/0.55)] px-4 py-2.5 text-[13px] font-semibold leading-snug md:flex">
          <span className="size-3 rounded-full bg-[#22C55E] shadow-[0_0_0_4px_rgb(34_197_94/0.25)]" />
          <span>Système opérationnel<br />v1.0.0</span>
        </span>
      </section>

      {/* Applications */}
      <section id="applications" aria-labelledby="apps-title" className="flex flex-col gap-4 scroll-mt-6">
        <SectionTitle id="apps-title" icon={<LayoutGrid className="size-6 text-brand-600" aria-hidden />} title="Accès rapides" />
        {modules.length === 0 ? (
          <p className="card p-6 text-muted">Aucune application ne vous est encore attribuée. Contactez votre administrateur.</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
            {modules.map((m) => (
              <Link
                key={m.key}
                href={m.href}
                className="card group flex flex-col gap-2.5 p-3.5 transition hover:-translate-y-0.5 hover:shadow-lift md:gap-3.5 md:rounded-[22px] md:p-[18px]"
              >
                <span className="grid size-11 place-items-center rounded-[13px] bg-soft md:size-14 md:rounded-2xl" style={{ color: m.color }}>
                  <ModuleIcon moduleKey={m.key} className="size-[22px] md:size-[26px]" />
                </span>
                <span className="flex items-end justify-between gap-2">
                  <span className="text-[13px] font-bold leading-snug md:text-base">{m.name}</span>
                  <span className="grid size-[26px] shrink-0 place-items-center rounded-full bg-soft text-[#44506A] transition group-hover:bg-brand-600 group-hover:text-white md:size-8">
                    <ArrowRight className="size-3.5 md:size-4" strokeWidth={2} aria-hidden />
                  </span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:gap-6">
        {/* Événements */}
        <section aria-labelledby="events-title" className="card flex-1 p-5 md:px-7 md:py-6">
          <SectionTitle
            id="events-title"
            size="sm"
            icon={<span className="grid size-10 place-items-center rounded-xl bg-brand-600 text-white"><Calendar className="size-5" aria-hidden /></span>}
            title="Événements à venir"
          />
          {upcoming.length === 0 && <p className="py-6 text-muted">Aucun événement prévu.</p>}
          <ul>
            {upcoming.map((ev, i) => {
              const p = dayParts(ev.startsAt);
              return (
                <li key={ev.id} className={`flex gap-4 py-[18px] md:gap-5 ${i > 0 ? "border-t border-[#EEF1F6]" : ""}`}>
                  <span className="flex w-16 shrink-0 flex-col items-center gap-0.5 rounded-2xl bg-brand-50 py-2.5 text-brand-700 md:w-[76px]">
                    <span className="text-xs font-semibold">{p.weekday}</span>
                    <span className="text-2xl font-extrabold leading-none text-brand-800 md:text-[28px]">{p.day}</span>
                    <span className="text-xs font-semibold">{p.month}</span>
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-2">
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[15px] font-bold md:text-[17px]">{ev.title}</span>
                      {ev.tag && <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${TAG_STYLES[ev.tag] ?? "bg-soft text-muted"}`}>{ev.tag}</span>}
                    </span>
                    <span className="flex items-center gap-2 text-sm text-muted"><Clock className="size-4" aria-hidden />{formatTime(ev.startsAt)} – {formatTime(ev.endsAt)}</span>
                    {ev.location && <span className="flex items-center gap-2 text-sm text-muted"><MapPin className="size-4" aria-hidden />{ev.location}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Actualités */}
        <section id="actualites" aria-labelledby="news-title" className="card flex-1 p-5 md:px-7 md:py-6 scroll-mt-6">
          <SectionTitle id="news-title" size="sm" icon={<Megaphone className="size-6 text-brand-600" aria-hidden />} title="Actualités" />
          {news.length === 0 && <p className="py-6 text-muted">Aucune actualité pour le moment.</p>}
          <ul>
            {news.map((n, i) => {
              const color = NEWS_COLORS[n.category] ?? "#0F8A65";
              return (
                <li key={n.id} className={`flex gap-4 py-3.5 ${i > 0 ? "border-t border-[#EEF1F6]" : ""}`}>
                  {n.imageUrl && (
                    <Image src={n.imageUrl} alt="" width={114} height={78} className="h-[68px] w-24 shrink-0 rounded-xl object-cover md:h-[78px] md:w-[114px]" />
                  )}
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="flex items-center gap-1.5 text-xs font-bold" style={{ color }}>
                      <span className="size-2 rounded-full" style={{ background: color }} />
                      {n.category}
                    </span>
                    <span className="text-sm font-bold leading-snug md:text-[15px]">{n.title}</span>
                    <span className="text-xs text-[#6A768C]">{timeAgo(n.createdAt, now)}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </>
  );
}
