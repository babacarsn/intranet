"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, inArray, like, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { canManage, requireModule, type CurrentUser } from "@/lib/session";
import { formatDate } from "@/lib/format";
import { notify } from "@/lib/notifications";
import { ALLOWED_TYPES, MAX_FILE_SIZE, MAX_FILES_PER_UPLOAD, MAX_UPLOAD_TOTAL, deleteObject, deletePrefix, putObject, sniffMatches } from "@/lib/storage";
import {
  canChangeStatus,
  canDelete,
  canEdit,
  canRemoveAttachment,
  getCourrier,
  OPEN_STATUSES,
  STATUS_META,
  STATUSES,
} from "./data";
import { CHANNEL_LABEL, CHANNELS, TYPE_LABEL, TYPES } from "./status-meta";
import type { CourrierChannel, CourrierType } from "@/db/schema";

export type FormState =
  | { error?: string; fieldErrors?: Record<string, string>; values?: Record<string, string | string[]>; ok?: boolean }
  | undefined;

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// ---------- Validation ----------

const optionalId = z
  .string()
  .optional()
  .transform((v) => (v ? v : undefined));

const courrierSchema = z.object({
  direction: z.enum(["ENTRANT", "SORTANT"]),
  correspondent: z.string().trim().min(2, "Indiquez le correspondant.").max(200),
  subject: z.string().trim().min(3, "Indiquez l’objet du courrier.").max(300),
  summary: z.string().trim().max(5000).optional(),
  type: z.enum(TYPES as [CourrierType, ...CourrierType[]]),
  channel: z.enum(CHANNELS as [CourrierChannel, ...CourrierChannel[]]),
  externalReference: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => v || null),
  receivedAt: z.coerce.date({ message: "Date invalide." }),
  dueAt: z
    .string()
    .optional()
    .transform((v, ctx) => {
      if (!v) return null;
      const d = new Date(`${v}T23:59:59Z`); // fin de journée (heure de Dakar = UTC)
      if (Number.isNaN(d.getTime())) {
        ctx.addIssue({ code: "custom", message: "Date invalide." });
        return z.NEVER;
      }
      return d;
    }),
  priority: z.enum(["NORMALE", "URGENTE"]),
  assigneeId: optionalId,
  departmentId: optionalId,
  copies: z.array(z.string()).max(50),
  inReplyToId: optionalId,
});

const FIELDS = ["direction", "correspondent", "subject", "summary", "type", "channel", "externalReference", "receivedAt", "dueAt", "priority", "assigneeId", "departmentId", "inReplyToId"];

function readForm(formData: FormData) {
  const values: Record<string, string | string[]> = Object.fromEntries(FIELDS.map((k) => [k, String(formData.get(k) ?? "")]));
  values.copies = formData.getAll("copies").map(String);
  const parsed = courrierSchema.safeParse({
    ...values,
    priority: values.priority || "NORMALE",
    type: values.type || "LETTRE",
    channel: values.channel || "POSTE",
    summary: values.summary || undefined,
  });
  if (parsed.success) {
    if (parsed.data.dueAt && parsed.data.dueAt < parsed.data.receivedAt) {
      return { values, error: { error: "Vérifiez les champs en rouge.", fieldErrors: { dueAt: "L’échéance doit être après la date du courrier." }, values } as FormState };
    }
    return { values, data: parsed.data };
  }
  const fieldErrors: Record<string, string> = {};
  for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
  return { values, error: { error: "Vérifiez les champs en rouge.", fieldErrors, values } as FormState };
}

/** Vérifie que les personnes et le service appartiennent bien à l'organisation. */
async function checkRefs(user: CurrentUser, d: { assigneeId?: string; departmentId?: string; copies: string[] }) {
  const ids = [...new Set([...(d.assigneeId ? [d.assigneeId] : []), ...d.copies])];
  const found = ids.length
    ? await db
        .select({ id: schema.users.id, name: schema.users.name })
        .from(schema.users)
        .where(and(eq(schema.users.orgId, user.orgId), inArray(schema.users.id, ids)))
    : [];
  if (found.length !== ids.length) return { error: "Une des personnes choisies est introuvable." };
  let department: { id: string; name: string } | undefined;
  if (d.departmentId) {
    department = (
      await db
        .select({ id: schema.departments.id, name: schema.departments.name })
        .from(schema.departments)
        .where(and(eq(schema.departments.id, d.departmentId), eq(schema.departments.orgId, user.orgId)))
    )[0];
    if (!department) return { error: "Service introuvable." };
  }
  const names = Object.fromEntries(found.map((u) => [u.id, u.name]));
  return { names, department };
}

// ---------- Pièces jointes ----------

type PreparedFile = { name: string; mime: string; buf: Buffer };

async function prepareFiles(formData: FormData): Promise<{ files: PreparedFile[] } | { error: string }> {
  const raw = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (raw.length > MAX_FILES_PER_UPLOAD) return { error: `${MAX_FILES_PER_UPLOAD} fichiers maximum à la fois.` };
  if (raw.reduce((n, f) => n + f.size, 0) > MAX_UPLOAD_TOTAL) return { error: "25 Mo maximum par envoi." };
  const files: PreparedFile[] = [];
  for (const f of raw) {
    if (f.size > MAX_FILE_SIZE) return { error: `« ${f.name} » dépasse 10 Mo.` };
    if (!ALLOWED_TYPES[f.type]) return { error: `« ${f.name} » : format non accepté (PDF, image ou Word).` };
    const buf = Buffer.from(await f.arrayBuffer());
    if (!sniffMatches(f.type, buf)) return { error: `« ${f.name} » semble corrompu ou n’est pas du type annoncé.` };
    const name = f.name.replace(/[\\/\u0000-\u001f]/g, "_").slice(0, 180) || `fichier.${ALLOWED_TYPES[f.type]}`;
    files.push({ name, mime: f.type, buf });
  }
  return { files };
}

/** Écrit les fichiers puis les enregistre en base ; nettoie le disque si la base échoue. */
async function storeFiles(tx: Tx, user: CurrentUser, courrierId: string, files: PreparedFile[]) {
  const written: string[] = [];
  try {
    for (const f of files) {
      const key = `${user.orgId}/courriers/${courrierId}/${crypto.randomUUID()}.${ALLOWED_TYPES[f.mime]}`;
      await putObject(key, f.buf);
      written.push(key);
      await tx.insert(schema.courrierAttachments).values({
        courrierId,
        fileName: f.name,
        mimeType: f.mime,
        size: f.buf.length,
        storageKey: key,
        uploadedById: user.id,
      });
    }
  } catch (e) {
    await Promise.all(written.map((k) => deleteObject(k).catch(() => {})));
    throw e;
  }
  if (files.length) {
    await tx.insert(schema.courrierEvents).values({
      courrierId,
      type: "ATTACHMENT",
      message: files.length === 1 ? `Pièce jointe ajoutée : ${files[0].name}` : `${files.length} pièces jointes ajoutées`,
      authorId: user.id,
    });
  }
}

// ---------- Création ----------

/** Génère une référence du type CE-2026-0042 (entrant) ou CS-2026-0007 (sortant). */
async function nextReference(tx: Tx, orgId: string, direction: "ENTRANT" | "SORTANT", date: Date) {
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
  const form = readForm(formData);
  if (!form.data) return form.error;
  const data = form.data;
  const values = form.values;

  if (data.assigneeId && !canManage(user) && data.assigneeId !== user.id) {
    return { error: "Vous ne pouvez affecter un courrier qu’à vous-même.", values };
  }
  const refs = await checkRefs(user, data);
  if ("error" in refs) return { error: refs.error, values };

  // Réponse à un courrier entrant
  let original: Awaited<ReturnType<typeof getCourrier>>;
  if (data.inReplyToId) {
    original = await getCourrier(user, data.inReplyToId);
    if (!original || original.direction !== "ENTRANT") return { error: "Le courrier d’origine est introuvable.", values };
    if (data.direction !== "SORTANT") return { error: "Une réponse est forcément un courrier sortant.", values };
  }

  const prepared = await prepareFiles(formData);
  if ("error" in prepared) return { error: prepared.error, values };

  const { id, reference, copies } = await db.transaction(async (tx) => {
    const reference = await nextReference(tx, user.orgId, data.direction, data.receivedAt);
    const [row] = await tx
      .insert(schema.courriers)
      .values({
        orgId: user.orgId,
        reference,
        direction: data.direction,
        correspondent: data.correspondent,
        subject: data.subject,
        summary: data.summary ?? null,
        type: data.type,
        channel: data.channel,
        externalReference: data.externalReference,
        receivedAt: data.receivedAt,
        dueAt: data.dueAt,
        priority: data.priority,
        assigneeId: data.assigneeId ?? null,
        departmentId: data.departmentId ?? null,
        inReplyToId: original?.id ?? null,
        status: data.assigneeId ? "EN_COURS" : "A_TRAITER",
        createdById: user.id,
      })
      .returning({ id: schema.courriers.id });

    const copies = [...new Set(data.copies)].filter((u) => u !== data.assigneeId);
    if (copies.length) await tx.insert(schema.courrierCopies).values(copies.map((userId) => ({ courrierId: row.id, userId })));

    const events: (typeof schema.courrierEvents.$inferInsert)[] = [
      { courrierId: row.id, type: "CREATED", message: original ? `Réponse au courrier ${original.reference}` : "Courrier enregistré", authorId: user.id },
    ];
    if (data.assigneeId) events.push({ courrierId: row.id, type: "ASSIGNED", message: `Affecté à ${refs.names[data.assigneeId]}`, authorId: user.id });
    if (refs.department) events.push({ courrierId: row.id, type: "UPDATED", message: `Service : ${refs.department.name}`, authorId: user.id });
    if (copies.length) events.push({ courrierId: row.id, type: "UPDATED", message: `En copie : ${copies.map((u) => refs.names[u]).join(", ")}`, authorId: user.id });
    await tx.insert(schema.courrierEvents).values(events);

    await storeFiles(tx, user, row.id, prepared.files);

    if (original) {
      await tx.insert(schema.courrierEvents).values({ courrierId: original.id, type: "REPLY", message: `Réponse enregistrée : ${reference}`, authorId: user.id });
      if (OPEN_STATUSES.includes(original.status)) {
        await tx.update(schema.courriers).set({ status: "TRAITE" }).where(eq(schema.courriers.id, original.id));
        await tx.insert(schema.courrierEvents).values({ courrierId: original.id, type: "STATUS_CHANGED", message: `Statut : ${STATUS_META.TRAITE.label}`, authorId: user.id });
      }
    }
    return { id: row.id, reference, copies };
  });

  const href = `/courriers?id=${id}`;
  const body = `${data.subject} — ${data.correspondent}`;
  await notify({ orgId: user.orgId, userIds: [data.assigneeId], actorId: user.id, moduleKey: "courriers", title: `Courrier affecté : ${reference}`, body, href });
  await notify({ orgId: user.orgId, userIds: copies, actorId: user.id, moduleKey: "courriers", title: `Vous êtes en copie : ${reference}`, body, href });
  if (original) {
    await notify({
      orgId: user.orgId,
      userIds: [original.assigneeId, original.createdById],
      actorId: user.id,
      moduleKey: "courriers",
      title: `Réponse enregistrée pour ${original.reference}`,
      body: `${reference} — ${data.subject}`,
      href: `/courriers?id=${original.id}`,
    });
  }

  revalidatePath("/courriers");
  redirect(href);
}

// ---------- Modification ----------

export async function updateCourrier(courrierId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireModule("courriers");
  const current = await getCourrier(user, courrierId);
  if (!current) return { error: "Courrier introuvable." };
  if (!canEdit(user, current)) return { error: "Vous ne pouvez pas modifier ce courrier." };

  const form = readForm(formData);
  if (!form.data) return form.error;
  const data = form.data;
  const values = form.values;

  // Le sens et la réponse liée ne changent pas après coup (la référence en dépend).
  data.direction = current.direction;
  // Seuls les responsables changent l'affectation.
  if (!canManage(user)) data.assigneeId = current.assigneeId ?? undefined;

  const refs = await checkRefs(user, data);
  if ("error" in refs) return { error: refs.error, values };

  const changes: string[] = [];
  const same = (a: unknown, b: unknown) => (a ?? null) === (b ?? null);
  if (current.correspondent !== data.correspondent) changes.push("correspondant");
  if (current.subject !== data.subject) changes.push("objet");
  if (!same(current.summary, data.summary)) changes.push("résumé");
  if (current.type !== data.type) changes.push(`type : ${TYPE_LABEL[data.type]}`);
  if (current.channel !== data.channel) changes.push(`mode : ${CHANNEL_LABEL[data.channel]}`);
  if (!same(current.externalReference, data.externalReference)) changes.push("référence du correspondant");
  if (current.receivedAt.getTime() !== data.receivedAt.getTime()) changes.push("date");
  if ((current.dueAt?.getTime() ?? null) !== (data.dueAt?.getTime() ?? null)) {
    changes.push(data.dueAt ? `échéance au ${formatDate(data.dueAt)}` : "échéance retirée");
  }
  if (current.priority !== data.priority) changes.push(data.priority === "URGENTE" ? "marqué urgent" : "priorité normale");
  if (!same(current.departmentId, data.departmentId)) changes.push(refs.department ? `service : ${refs.department.name}` : "service retiré");

  const before = new Set(current.copies.map((x) => x.userId));
  const after = new Set([...new Set(data.copies)].filter((u) => u !== data.assigneeId));
  const added = [...after].filter((u) => !before.has(u));
  const removed = [...before].filter((u) => !after.has(u));
  const removedNames = Object.fromEntries(current.copies.map((x) => [x.userId, x.user.name]));
  if (added.length) changes.push(`en copie : ${added.map((u) => refs.names[u]).join(", ")}`);
  if (removed.length) changes.push(`retiré de la copie : ${removed.map((u) => removedNames[u]).join(", ")}`);
  const assigneeChanged = !same(current.assigneeId, data.assigneeId);

  if (!changes.length && !assigneeChanged) redirect(`/courriers?id=${courrierId}`);

  await db.transaction(async (tx) => {
    await tx
      .update(schema.courriers)
      .set({
        correspondent: data.correspondent,
        subject: data.subject,
        summary: data.summary ?? null,
        type: data.type,
        channel: data.channel,
        externalReference: data.externalReference,
        receivedAt: data.receivedAt,
        dueAt: data.dueAt,
        priority: data.priority,
        departmentId: data.departmentId ?? null,
        assigneeId: data.assigneeId ?? null,
        status: assigneeChanged && data.assigneeId && current.status === "A_TRAITER" ? "EN_COURS" : current.status,
      })
      .where(eq(schema.courriers.id, courrierId));
    if (removed.length) {
      await tx.delete(schema.courrierCopies).where(and(eq(schema.courrierCopies.courrierId, courrierId), inArray(schema.courrierCopies.userId, removed)));
    }
    if (added.length) await tx.insert(schema.courrierCopies).values(added.map((userId) => ({ courrierId, userId })));
    if (changes.length) {
      const msg = changes.join(", ");
      await tx.insert(schema.courrierEvents).values({ courrierId, type: "UPDATED", message: `Modifié : ${msg}`, authorId: user.id });
    }
    if (assigneeChanged) {
      await tx.insert(schema.courrierEvents).values({
        courrierId,
        type: "ASSIGNED",
        message: data.assigneeId ? `Affecté à ${refs.names[data.assigneeId]}` : "Affectation retirée",
        authorId: user.id,
      });
    }
  });

  const href = `/courriers?id=${courrierId}`;
  const body = `${data.subject} — ${data.correspondent}`;
  if (assigneeChanged) {
    await notify({ orgId: user.orgId, userIds: [data.assigneeId], actorId: user.id, moduleKey: "courriers", title: `Courrier affecté : ${current.reference}`, body, href });
  }
  await notify({ orgId: user.orgId, userIds: added, actorId: user.id, moduleKey: "courriers", title: `Vous êtes en copie : ${current.reference}`, body, href });

  revalidatePath("/courriers");
  redirect(href);
}

// ---------- Suppression ----------

export async function deleteCourrier(courrierId: string) {
  const { user } = await requireModule("courriers");
  if (!canDelete(user)) throw new Error("Seul un administrateur peut supprimer un courrier.");
  const current = await getCourrier(user, courrierId);
  if (!current) throw new Error("Courrier introuvable.");

  await db.delete(schema.courriers).where(eq(schema.courriers.id, courrierId)); // cascade : copies, pièces, historique
  await deletePrefix(`${user.orgId}/courriers/${courrierId}`).catch(() => {});

  revalidatePath("/courriers");
  redirect("/courriers");
}

// ---------- Pièces jointes (depuis le détail) ----------

export async function addAttachments(courrierId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireModule("courriers");
  const current = await getCourrier(user, courrierId);
  if (!current) return { error: "Courrier introuvable." };
  if (current.status === "ARCHIVE" && user.role !== "ADMIN") return { error: "Ce courrier est archivé." };

  const prepared = await prepareFiles(formData);
  if ("error" in prepared) return { error: prepared.error };
  if (!prepared.files.length) return { error: "Choisissez au moins un fichier." };

  await db.transaction((tx) => storeFiles(tx, user, courrierId, prepared.files));
  revalidatePath("/courriers");
  return { ok: true };
}

export async function removeAttachment(courrierId: string, attachmentId: string) {
  const { user } = await requireModule("courriers");
  const current = await getCourrier(user, courrierId);
  const att = current?.attachments.find((a) => a.id === attachmentId);
  if (!current || !att) throw new Error("Pièce jointe introuvable.");
  if (!canRemoveAttachment(user, att)) throw new Error("Vous ne pouvez pas retirer cette pièce jointe.");

  await db.transaction(async (tx) => {
    await tx.delete(schema.courrierAttachments).where(eq(schema.courrierAttachments.id, att.id));
    await tx.insert(schema.courrierEvents).values({ courrierId, type: "ATTACHMENT", message: `Pièce jointe retirée : ${att.fileName}`, authorId: user.id });
  });
  await deleteObject(att.storageKey).catch(() => {});
  revalidatePath("/courriers");
}

// ---------- Affectation, statut, commentaire ----------

export async function assignCourrier(courrierId: string, formData: FormData) {
  const { user } = await requireModule("courriers");
  if (!canManage(user)) throw new Error("Action réservée aux responsables.");
  const current = await getCourrier(user, courrierId);
  if (!current) throw new Error("Courrier introuvable.");

  const assigneeId = String(formData.get("assigneeId") ?? "");
  const assignee = await db.query.users.findFirst({
    where: and(eq(schema.users.id, assigneeId), eq(schema.users.orgId, user.orgId)),
    columns: { id: true, name: true },
  });
  if (!assignee || assignee.id === current.assigneeId) return;

  await db.transaction(async (tx) => {
    await tx
      .update(schema.courriers)
      .set({ assigneeId: assignee.id, status: current.status === "A_TRAITER" ? "EN_COURS" : current.status })
      .where(eq(schema.courriers.id, current.id));
    // La personne affectée n'a plus besoin d'être en copie.
    await tx.delete(schema.courrierCopies).where(and(eq(schema.courrierCopies.courrierId, current.id), eq(schema.courrierCopies.userId, assignee.id)));
    await tx.insert(schema.courrierEvents).values({ courrierId: current.id, type: "ASSIGNED", message: `Affecté à ${assignee.name}`, authorId: user.id });
  });
  await notify({
    orgId: user.orgId,
    userIds: [assignee.id],
    actorId: user.id,
    moduleKey: "courriers",
    title: `Courrier affecté : ${current.reference}`,
    body: `${current.subject} — ${current.correspondent}`,
    href: `/courriers?id=${current.id}`,
  });
  revalidatePath("/courriers");
}

export async function changeStatus(courrierId: string, formData: FormData) {
  const { user } = await requireModule("courriers");
  const status = z.enum(STATUSES as [string, ...string[]]).parse(formData.get("status")) as (typeof STATUSES)[number];
  const current = await getCourrier(user, courrierId);
  if (!current) throw new Error("Courrier introuvable.");
  if (!canChangeStatus(user, current)) throw new Error("Vous ne pouvez pas modifier ce courrier.");
  if (current.status === status) return;

  await db.transaction(async (tx) => {
    await tx.update(schema.courriers).set({ status }).where(eq(schema.courriers.id, current.id));
    await tx.insert(schema.courrierEvents).values({ courrierId: current.id, type: "STATUS_CHANGED", message: `Statut : ${STATUS_META[status].label}`, authorId: user.id });
  });
  if (status === "TRAITE") {
    await notify({
      orgId: user.orgId,
      userIds: [current.createdById, current.assigneeId],
      actorId: user.id,
      moduleKey: "courriers",
      title: `${current.reference} est traité`,
      body: current.subject,
      href: `/courriers?id=${current.id}`,
    });
  }
  revalidatePath("/courriers");
}

export async function addComment(courrierId: string, formData: FormData) {
  const { user } = await requireModule("courriers");
  const message = z.string().trim().min(1).max(2000).safeParse(formData.get("message"));
  if (!message.success) return;
  const current = await getCourrier(user, courrierId);
  if (!current) throw new Error("Courrier introuvable.");
  await db.insert(schema.courrierEvents).values({ courrierId: current.id, type: "COMMENT", message: message.data, authorId: user.id });
  await notify({
    orgId: user.orgId,
    userIds: [current.assigneeId, current.createdById, ...current.copies.map((x) => x.userId)],
    actorId: user.id,
    moduleKey: "courriers",
    title: `Nouveau commentaire sur ${current.reference}`,
    body: `${user.name} : ${message.data.slice(0, 140)}`,
    href: `/courriers?id=${current.id}`,
  });
  revalidatePath("/courriers");
}
