import type { Metadata } from "next";
import { getModule } from "@/lib/modules";
import { canManage, requireModule } from "@/lib/session";
import { ModuleHero } from "@/components/module-hero";
import { createCourrier } from "../actions";
import { CourrierForm } from "../courrier-form";
import { getCourrier, listDepartments, listOrgUsers } from "../data";

export const metadata: Metadata = { title: "Enregistrer un courrier" };

const isoDay = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Dakar" }).format(d);

export default async function NewCourrierPage({ searchParams }: { searchParams: Promise<{ reponse?: string }> }) {
  const { user } = await requireModule("courriers");
  const { reponse } = await searchParams;
  const [users, departments] = await Promise.all([listOrgUsers(user.orgId), listDepartments(user.orgId)]);
  const original = reponse ? await getCourrier(user, reponse) : undefined;
  const replyTo = original?.direction === "ENTRANT" ? original : undefined;
  const manager = canManage(user);
  const now = new Date();

  return (
    <>
      <ModuleHero
        module={getModule("courriers")!}
        trail={[{ label: "Gestion des courriers", href: "/courriers" }, { label: replyTo ? "Répondre" : "Nouveau courrier" }]}
      />
      <section className="card mx-auto w-full max-w-3xl p-6 md:p-8">
        <h2 className="text-xl font-extrabold">{replyTo ? `Répondre à ${replyTo.reference}` : "Enregistrer un courrier"}</h2>
        <p className="mb-6 mt-1 text-sm text-muted">La référence est attribuée automatiquement à l’enregistrement.</p>
        <CourrierForm
          mode="create"
          action={createCourrier}
          users={users}
          departments={departments}
          canAssign={manager}
          replyTo={replyTo ? { reference: replyTo.reference, subject: replyTo.subject } : undefined}
          cancelHref={replyTo ? `/courriers?id=${replyTo.id}` : "/courriers"}
          initial={{
            direction: replyTo ? "SORTANT" : "ENTRANT",
            correspondent: replyTo?.correspondent ?? "",
            subject: replyTo ? `Réponse : ${replyTo.subject}` : "",
            type: "LETTRE",
            channel: replyTo?.channel ?? "POSTE",
            externalReference: replyTo?.externalReference ?? "",
            summary: "",
            receivedAt: isoDay(now),
            dueAt: replyTo ? "" : isoDay(new Date(now.getTime() + 7 * 86400_000)),
            priority: "NORMALE",
            assigneeId: manager ? (replyTo?.assigneeId ?? "") : "",
            departmentId: replyTo?.departmentId ?? "",
            copies: [],
            inReplyToId: replyTo?.id ?? "",
          }}
        />
      </section>
    </>
  );
}
