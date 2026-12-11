import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { ChevronLeft } from "lucide-react";
import { db, schema } from "@/db";
import { requireModule } from "@/lib/session";
import { formatDate, formatLongDate } from "@/lib/format";
import { PrintButton } from "@/components/print-button";
import { getCourrier } from "../../data";
import { CHANNEL_LABEL, DIRECTION_LABEL, TYPE_LABEL } from "../../status-meta";

export const metadata: Metadata = { title: "Bordereau de transmission" };

const INSTRUCTIONS = ["Pour attribution", "Pour information", "Pour avis", "Pour signature", "Pour suite à donner", "Pour classement"];

export default async function BordereauPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireModule("courriers");
  const { id } = await params;
  const [c, org] = await Promise.all([
    getCourrier(user, id),
    db.query.organizations.findFirst({ where: eq(schema.organizations.id, user.orgId), columns: { name: true } }),
  ]);
  if (!c) notFound();

  const rows: [string, string][] = [
    ["Référence", c.reference],
    ["Sens", DIRECTION_LABEL[c.direction]],
    [c.direction === "ENTRANT" ? "Date de réception" : "Date d’envoi", formatDate(c.receivedAt)],
    ["Correspondant", c.correspondent],
    ["Réf. du correspondant", c.externalReference ?? "—"],
    ["Objet", c.subject],
    ["Type", TYPE_LABEL[c.type]],
    [c.direction === "ENTRANT" ? "Reçu par" : "Envoyé par", CHANNEL_LABEL[c.channel]],
    ["Pièces jointes", String(c.attachments.length)],
    ["Échéance", c.dueAt ? formatDate(c.dueAt) : "—"],
  ];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/courriers?id=${c.id}`} className="btn min-h-11 bg-white/15 px-4 text-white hover:bg-white/25">
          <ChevronLeft className="size-4" aria-hidden />
          Retour au courrier
        </Link>
        <PrintButton className="btn min-h-11 bg-white px-4 text-brand-900 hover:bg-brand-50" label="Imprimer le bordereau" />
      </div>

      <article className="card mx-auto w-full max-w-[210mm] p-8 md:p-12 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <header className="flex items-start justify-between gap-6 border-b-2 border-ink pb-5">
          <div>
            <p className="text-lg font-extrabold">{org?.name}</p>
            <p className="text-sm text-muted">Service courrier</p>
          </div>
          <div className="text-right">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">N°</p>
            <p className="text-xl font-extrabold">{c.reference}</p>
          </div>
        </header>

        <h1 className="my-7 text-center text-2xl font-extrabold uppercase tracking-wide">Bordereau de transmission</h1>

        <div className="mb-6 grid grid-cols-2 gap-6 text-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">De</p>
            <p className="font-bold">{user.name}</p>
            <p className="text-muted">{user.jobTitle}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">À</p>
            <p className="font-bold">{c.assignee?.name ?? "………………………………"}</p>
            <p className="text-muted">{c.department?.name ?? ""}</p>
          </div>
        </div>

        <table className="w-full border-collapse text-sm">
          <tbody>
            {rows.map(([k, v]) => (
              <tr key={k} className="border border-line-strong">
                <th scope="row" className="w-[38%] bg-[#F8FAFC] px-3 py-2.5 text-left font-semibold">{k}</th>
                <td className="px-3 py-2.5">{v}</td>
              </tr>
            ))}
            {c.copies.length > 0 && (
              <tr className="border border-line-strong">
                <th scope="row" className="bg-[#F8FAFC] px-3 py-2.5 text-left font-semibold">Copies</th>
                <td className="px-3 py-2.5">{c.copies.map((x) => x.user.name).join(", ")}</td>
              </tr>
            )}
          </tbody>
        </table>

        <section className="mt-7">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wide">Instructions</h2>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-2.5 text-sm">
            {INSTRUCTIONS.map((i) => (
              <li key={i} className="flex items-center gap-2.5">
                <span className="inline-block size-4 border-[1.5px] border-ink" aria-hidden />
                {i}
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-7">
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide">Observations</h2>
          <div className="h-24 border border-line-strong" />
        </section>

        <div className="mt-8 grid grid-cols-2 gap-6 text-sm">
          {["Visa de l’émetteur", "Reçu le … / … / …… — Signature"].map((l) => (
            <div key={l}>
              <p className="mb-1 font-semibold">{l}</p>
              <div className="h-20 border border-line-strong" />
            </div>
          ))}
        </div>

        <p className="mt-8 text-xs text-muted">Édité le {formatLongDate(new Date())}.</p>
      </article>
    </>
  );
}
