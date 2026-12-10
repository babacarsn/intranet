import Image from "next/image";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import type { ModuleDef } from "@/lib/modules";
import { ModuleIcon } from "./module-icon";

export function ModuleHero({
  module,
  trail,
  action,
}: {
  module: ModuleDef;
  trail?: { label: string; href?: string }[];
  action?: React.ReactNode;
}) {
  return (
    <section className="relative flex flex-col gap-5 overflow-hidden rounded-3xl bg-brand-900 px-5 py-6 text-white shadow-hero md:flex-row md:items-center md:justify-between md:rounded-[28px] md:px-8 md:py-7">
      <Image src="/images/hero.jpg" alt="" fill sizes="45vw" className="object-cover opacity-55 md:left-auto! md:w-[45%]!" />
      <div aria-hidden className="absolute inset-0 bg-brand-900/80 md:bg-transparent md:bg-gradient-to-r md:from-brand-900 md:from-50% md:via-brand-900/40 md:via-80% md:to-brand-900/20" />
      <div className="relative flex flex-col gap-3.5">
        <nav aria-label="Fil d’Ariane" className="flex flex-wrap items-center gap-2 text-sm text-brand-100">
          <Link href="/" className="flex items-center gap-1.5 font-semibold text-white hover:underline">
            <ChevronLeft className="size-4" strokeWidth={2.2} aria-hidden />
            Accueil
          </Link>
          <span aria-hidden>/</span>
          {trail ? (
            trail.map((t, i) => (
              <span key={i} className="flex items-center gap-2">
                {t.href ? <Link href={t.href} className="hover:underline">{t.label}</Link> : <span>{t.label}</span>}
                {i < trail.length - 1 && <span aria-hidden>/</span>}
              </span>
            ))
          ) : (
            <span>{module.name}</span>
          )}
        </nav>
        <div className="flex items-center gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-[18px] bg-white md:size-[60px]" style={{ color: module.color }}>
            <ModuleIcon moduleKey={module.key} className="size-7" />
          </span>
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-extrabold tracking-tight md:text-[32px]">{module.name}</h1>
            <p className="max-w-[560px] text-sm leading-relaxed text-brand-100 md:text-[15px]">{module.description}</p>
          </div>
        </div>
      </div>
      {action && <div className="relative">{action}</div>}
    </section>
  );
}
