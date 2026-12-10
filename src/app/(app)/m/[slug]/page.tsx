import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Hammer } from "lucide-react";
import { getModule, type ModuleKey } from "@/lib/modules";
import { requireModule } from "@/lib/session";
import { ModuleHero } from "@/components/module-hero";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return { title: getModule(slug)?.name ?? "Module" };
}

export default async function ModulePlaceholder({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const mod = getModule(slug);
  if (!mod) notFound();
  if (mod.ready) redirect(mod.href.startsWith("/m/") ? "/" : mod.href);
  await requireModule(slug as ModuleKey);

  return (
    <>
      <ModuleHero module={mod} />
      <section className="card flex flex-col items-center gap-4 px-6 py-14 text-center">
        <span className="grid size-16 place-items-center rounded-2xl bg-brand-50 text-brand-600">
          <Hammer className="size-8" strokeWidth={1.8} aria-hidden />
        </span>
        <h2 className="text-xl font-extrabold">Ce module arrive bientôt</h2>
        <p className="max-w-md text-muted">
          Le module « {mod.name} » est en cours de développement. Il apparaîtra ici dès qu’il sera disponible.
        </p>
        <Link href="/" className="btn-primary mt-2">Retour à l’accueil</Link>
      </section>
    </>
  );
}
