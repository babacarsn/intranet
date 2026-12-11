import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getModule } from "@/lib/modules";
import { canManage, requireModule } from "@/lib/session";
import { ModuleHero } from "@/components/module-hero";
import { updateCourrier } from "../../actions";
import { CourrierForm } from "../../courrier-form";
import { canEdit, getCourrier, listDepartments, listOrgUsers } from "../../data";

export const metadata: Metadata = { title: "Modifier un courrier" };

const isoDay = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Dakar" }).format(d);

export default async function EditCourrierPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireModule("courriers");
  const { id } = await params;
  const c = await getCourrier(user, id);
  if (!c || !canEdit(user, c)) notFound();
  const [users, departments] = await Promise.all([listOrgUsers(user.orgId), listDepartments(user.orgId)]);

  return (
    <>
      <ModuleHero
        module={getModule("courriers")!}
        trail={[
          { label: "Gestion des courriers", href: "/courriers" },
          { label: c.reference, href: `/courriers?id=${c.id}` },
          { label: "Modifier" },
        ]}
      />
      <section className="card mx-auto w-full max-w-3xl p-6 md:p-8">
        <h2 className="text-xl font-extrabold">Modifier le courrier {c.reference}</h2>
        <p className="mb-6 mt-1 text-sm text-muted">Chaque modification est enregistrée dans l’historique du courrier.</p>
        <CourrierForm
          mode="edit"
          action={updateCourrier.bind(null, c.id)}
          users={users}
          departments={departments}
          canAssign={canManage(user)}
          cancelHref={`/courriers?id=${c.id}`}
          initial={{
            direction: c.direction,
            correspondent: c.correspondent,
            subject: c.subject,
            type: c.type,
            channel: c.channel,
            externalReference: c.externalReference ?? "",
            summary: c.summary ?? "",
            receivedAt: isoDay(c.receivedAt),
            dueAt: c.dueAt ? isoDay(c.dueAt) : "",
            priority: c.priority,
            assigneeId: c.assigneeId ?? "",
            departmentId: c.departmentId ?? "",
            copies: c.copies.map((x) => x.userId),
            inReplyToId: c.inReplyToId ?? "",
          }}
        />
      </section>
    </>
  );
}
