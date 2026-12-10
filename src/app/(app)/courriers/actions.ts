"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, like, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { canManage, requireModule } from "@/lib/session";
import { canChangeStatus, getCourrier, STATUS_META, STATUSES } from "./data";

export type FormState =
  | { error?: string; fieldErrors?: Record<string, string>; values?: Record<string, string> }
  | undefined;

const createSchema = z.object({
  direction: z.enum(["ENTRANT", "SORTANT"]),
  correspondent: z.string().trim().min(2, "Indiquez le correspondant.").max(200),
  subject: z.string().trim().min(3, "Indiquez l’objet du courrier.").max(300),
  summary: z.string().trim().max(5000).optional(),
  receivedAt: z.coerce.date({ message: "Date invalide." }),
  priority: z.enum(["NORMALE", "URGENTE"]),
  assigneeId: z.string().optional(),
});

/** Génère une référence du type CE-2026-0042 (entrant) ou CS-2026-0007 (sortant). */
async function nextReference(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  orgId: string,
  direction: "ENTRANT" | "SORTANT",
  date: Date,
) {
  const prefix = `${direction === "ENTRANT" ? "CE" : "CS"}-${date.getFullYear()}-`;
  // Verrou par organisation pour éviter deux références identiques en parallèle.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${orgId + prefix}))`);
  const [row] = await tx
    .select({ max: sql<string | null>`max(${schema.courriers.reference})` })
    .from(schema.courriers)
    .where(and(eq(schema.courriers.orgId, orgId), like(schema.courriers.reference, `${prefix}%`)));
  const last = row?.max ? Number(row.max.slice(prefix.length)) : 0;
  return prefix + String(last + 1).padStart(4, "0");
}

export async function createCourrier(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireModule("courriers");
  const values = Object.fromEntries(
    ["direction", "correspondent", "subject", "summary", "receivedAt", "priority", "assigneeId"].map((k) => [k, String(formData.get(k) ?? "")]),
  );
  const parsed = createSchema.safeParse({
    direction: formData.get("direction"),
    correspondent: formData.get("correspondent"),
    subject: formData.get("subject"),
    summary: formData.get("summary") || undefined,
    receivedAt: formData.get("receivedAt"),
    priority: formData.get("priority") ?? "NORMALE",
    assigneeId: formData.get("assigneeId") || undefined,
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { error: "Vérifiez les champs en rouge.", fieldErrors, values };
  }
  const data = parsed.data;

  // Seuls les responsables peuvent affecter à quelqu'un d'autre à la création.
  let assignee: { id: string; name: string } | undefined;
  if (data.assigneeId) {
    if (!canManage(user) && data.assigneeId !== user.id) return { error: "Vous ne pouvez pas affecter ce courrier.", values };
    assignee = await db.query.users.findFirst({
      where: and(eq(schema.users.id, data.assigneeId), eq(schema.users.orgId, user.orgId)),
      columns: { id: true, name: true },
    });
    if (!assignee) return { error: "Destinataire introuvable.", values };
  }

  const id = await db.transaction(async (tx) => {
    const reference = await nextReference(tx, user.orgId, data.direction, data.receivedAt);
    const [c] = await tx
      .insert(schema.courriers)
      .values({
        orgId: user.orgId,
        reference,
        direction: data.direction,
        correspondent: data.correspondent,
        subject: data.subject,
        summary: data.summary ?? null,
        receivedAt: data.receivedAt,
        priority: data.priority,
        assigneeId: assignee?.id ?? null,
        status: assignee ? "EN_COURS" : "A_TRAITER",
        createdById: user.id,
      })
      .returning({ id: schema.courriers.id });
    await tx.insert(schema.courrierEvents).values({ courrierId: c.id, type: "CREATED", message: "Courrier enregistré", authorId: user.id });
    if (assignee) {
      await tx.insert(schema.courrierEvents).values({ courrierId: c.id, type: "ASSIGNED", message: `Affecté à ${assignee.name}`, authorId: user.id });
    }
    return c.id;
  });

  revalidatePath("/courriers");
  redirect(`/courriers?id=${id}`);
}

export async function assignCourrier(courrierId: string, formData: FormData) {
  const { user } = await requireModule("courriers");
  if (!canManage(user)) throw new Error("Action réservée aux responsables.");
  const c = await getCourrier(user, courrierId);
  if (!c) throw new Error("Courrier introuvable.");

  const assigneeId = String(formData.get("assigneeId") ?? "");
  const assignee = await db.query.users.findFirst({
    where: and(eq(schema.users.id, assigneeId), eq(schema.users.orgId, user.orgId)),
    columns: { id: true, name: true },
  });
  if (!assignee || assignee.id === c.assigneeId) return;

  await db.transaction(async (tx) => {
    await tx
      .update(schema.courriers)
      .set({ assigneeId: assignee.id, status: c.status === "A_TRAITER" ? "EN_COURS" : c.status })
      .where(eq(schema.courriers.id, c.id));
    await tx.insert(schema.courrierEvents).values({ courrierId: c.id, type: "ASSIGNED", message: `Affecté à ${assignee.name}`, authorId: user.id });
  });
  revalidatePath("/courriers");
}

export async function changeStatus(courrierId: string, formData: FormData) {
  const { user } = await requireModule("courriers");
  const status = z.enum(STATUSES as [string, ...string[]]).parse(formData.get("status")) as (typeof STATUSES)[number];
  const c = await getCourrier(user, courrierId);
  if (!c) throw new Error("Courrier introuvable.");
  if (!canChangeStatus(user, c)) throw new Error("Vous ne pouvez pas modifier ce courrier.");
  if (c.status === status) return;

  await db.transaction(async (tx) => {
    await tx.update(schema.courriers).set({ status }).where(eq(schema.courriers.id, c.id));
    await tx.insert(schema.courrierEvents).values({
      courrierId: c.id,
      type: "STATUS_CHANGED",
      message: `Statut : ${STATUS_META[status].label}`,
      authorId: user.id,
    });
  });
  revalidatePath("/courriers");
}

export async function addComment(courrierId: string, formData: FormData) {
  const { user } = await requireModule("courriers");
  const message = z.string().trim().min(1).max(2000).safeParse(formData.get("message"));
  if (!message.success) return;
  const c = await getCourrier(user, courrierId);
  if (!c) throw new Error("Courrier introuvable.");
  await db.insert(schema.courrierEvents).values({ courrierId: c.id, type: "COMMENT", message: message.data, authorId: user.id });
  revalidatePath("/courriers");
}
