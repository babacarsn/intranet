"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, inArray, like, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireModule, type CurrentUser } from "@/lib/session";
import { notify } from "@/lib/notifications";
import { deleteObject, putObject } from "@/lib/storage";
import { prepareFiles, type PreparedFile } from "@/lib/uploads";
import { canDecide, getCircuit, getRequest, resolveApprovers } from "./data";
import { circuitSchema, valuesSchema } from "./types";

export type WfFormState =
  | { error?: string; fieldErrors?: Record<string, string>; values?: Record<string, string>; ok?: boolean }
  | undefined;

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function storeFiles(tx: Tx, user: CurrentUser, requestId: string, files: PreparedFile[]) {
  const written: string[] = [];
  try {
    for (const f of files) {
      const key = `${user.orgId}/workflows/${requestId}/${crypto.randomUUID()}.${f.ext}`;
      await putObject(key, f.buf);
      written.push(key);
      await tx.insert(schema.workflowAttachments).values({ requestId, fileName: f.name, mimeType: f.mime, size: f.buf.length, storageKey: key, uploadedById: user.id });
    }
  } catch (e) {
    await Promise.all(written.map((k) => deleteObject(k).catch(() => {})));
    throw e;
  }
}

async function nextReference(tx: Tx, orgId: string) {
  const prefix = `WF-${new Date().getFullYear()}-`;
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${orgId + prefix}))`);
  const [row] = await tx
    .select({ max: sql<string | null>`max(${schema.workflowRequests.reference})` })
    .from(schema.workflowRequests)
    .where(and(eq(schema.workflowRequests.orgId, orgId), like(schema.workflowRequests.reference, `${prefix}%`)));
  const last = row?.max ? Number(row.max.slice(prefix.length)) : 0;
  return prefix + String(last + 1).padStart(4, "0");
}

// ---------- Soumission ----------

export async function submitRequest(circuitId: string, _prev: WfFormState, formData: FormData): Promise<WfFormState> {
  const { user } = await requireModule("workflows");
  const circuit = await getCircuit(user.orgId, circuitId);
  if (!circuit || !circuit.active) return { error: "Ce circuit n’est plus disponible." };

  const values: Record<string, string> = { title: String(formData.get("title") ?? "") };
  for (const f of circuit.fields) values[f.id] = String(formData.get(`f_${f.id}`) ?? "");

  const fieldErrors: Record<string, string> = {};
  const title = values.title.trim();
  if (title.length < 3) fieldErrors.title = "Donnez un objet à la demande.";
  if (title.length > 200) fieldErrors.title = "200 caractères maximum.";
  const parsed = valuesSchema(circuit.fields).safeParse(Object.fromEntries(circuit.fields.map((f) => [f.id, values[f.id]])));
  if (!parsed.success) for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
  if (Object.keys(fieldErrors).length) return { error: "Vérifiez les champs en rouge.", fieldErrors, values };

  const prepared = await prepareFiles(formData);
  if ("error" in prepared) return { error: prepared.error, values };

  const cleanValues = Object.fromEntries(Object.entries(parsed.data as Record<string, string | number | undefined>).filter(([, v]) => v !== undefined)) as Record<string, string | number>;
  const approvers = await resolveApprovers(user.orgId, circuit.steps, user.id);

  const { id, reference } = await db.transaction(async (tx) => {
    const reference = await nextReference(tx, user.orgId);
    const [row] = await tx
      .insert(schema.workflowRequests)
      .values({
        orgId: user.orgId,
        circuitId: circuit.id,
        circuitName: circuit.name,
        reference,
        title,
        requesterId: user.id,
        fields: circuit.fields,
        values: cleanValues,
        steps: circuit.steps,
      })
      .returning({ id: schema.workflowRequests.id });
    await tx.insert(schema.workflowParticipants).values([
      { requestId: row.id, userId: user.id, step: -1 },
      ...approvers.flatMap((ids, step) => ids.map((userId) => ({ requestId: row.id, userId, step }))),
    ]);
    await tx.insert(schema.workflowEvents).values({ requestId: row.id, type: "SUBMITTED", authorId: user.id });
    await storeFiles(tx, user, row.id, prepared.files);
    return { id: row.id, reference };
  });

  await notify({
    orgId: user.orgId,
    userIds: approvers[0] ?? [],
    actorId: user.id,
    moduleKey: "workflows",
    title: `Demande à valider : ${reference}`,
    body: `${circuit.name} — ${title} (${user.name})`,
    href: `/workflows/demandes/${id}`,
  });

  revalidatePath("/workflows");
  redirect(`/workflows/demandes/${id}`);
}

// ---------- Décision ----------

export async function decide(requestId: string, _prev: WfFormState, formData: FormData): Promise<WfFormState> {
  const { user } = await requireModule("workflows");
  const decision = formData.get("decision");
  const comment = String(formData.get("comment") ?? "").trim().slice(0, 2000);
  if (decision !== "approve" && decision !== "reject") return { error: "Décision invalide." };
  if (decision === "reject" && comment.length < 3) return { error: "Indiquez le motif du rejet.", fieldErrors: { comment: "Le motif est obligatoire pour un rejet." } };

  const req = await getRequest(user, requestId);
  if (!req) return { error: "Demande introuvable." };
  if (!canDecide(user, req)) return { error: "Cette demande n’attend pas votre décision." };

  const step = req.currentStep;
  const isLast = step >= req.steps.length - 1;
  const href = `/workflows/demandes/${req.id}`;

  // Mise à jour conditionnelle : si quelqu'un a déjà décidé entre-temps, on ne fait rien.
  const done = await db.transaction(async (tx) => {
    const next =
      decision === "reject"
        ? { status: "REJETEE" as const, completedAt: new Date() }
        : isLast
          ? { status: "VALIDEE" as const, completedAt: new Date() }
          : { currentStep: step + 1 };
    const updated = await tx
      .update(schema.workflowRequests)
      .set(next)
      .where(and(eq(schema.workflowRequests.id, req.id), eq(schema.workflowRequests.status, "EN_COURS"), eq(schema.workflowRequests.currentStep, step)))
      .returning({ id: schema.workflowRequests.id });
    if (!updated.length) return false;
    await tx.insert(schema.workflowEvents).values({
      requestId: req.id,
      type: decision === "reject" ? "REJECTED" : "APPROVED",
      step,
      message: comment || null,
      authorId: user.id,
    });
    return true;
  });
  if (!done) return { error: "Cette demande a déjà été traitée par quelqu’un d’autre." };

  if (decision === "reject") {
    await notify({ orgId: user.orgId, userIds: [req.requesterId], actorId: user.id, moduleKey: "workflows", title: `Demande rejetée : ${req.reference}`, body: `${req.title} — motif : ${comment}`, href });
  } else if (isLast) {
    await notify({ orgId: user.orgId, userIds: [req.requesterId], actorId: user.id, moduleKey: "workflows", title: `Demande validée : ${req.reference}`, body: req.title, href });
  } else {
    const nextApprovers = req.participants.filter((x) => x.step === step + 1).map((x) => x.userId);
    await notify({ orgId: user.orgId, userIds: nextApprovers, actorId: user.id, moduleKey: "workflows", title: `Demande à valider : ${req.reference}`, body: `${req.circuitName} — ${req.title} (${req.requester.name})`, href });
    await notify({ orgId: user.orgId, userIds: [req.requesterId], actorId: user.id, moduleKey: "workflows", title: `${req.reference} : étape « ${req.steps[step].name} » validée`, body: req.title, href });
  }

  revalidatePath("/workflows");
  revalidatePath(href);
  return { ok: true };
}

export async function cancelRequest(requestId: string) {
  const { user } = await requireModule("workflows");
  const req = await getRequest(user, requestId);
  if (!req || req.requesterId !== user.id || req.status !== "EN_COURS") throw new Error("Vous ne pouvez pas annuler cette demande.");
  await db.transaction(async (tx) => {
    await tx.update(schema.workflowRequests).set({ status: "ANNULEE", completedAt: new Date() }).where(eq(schema.workflowRequests.id, req.id));
    await tx.insert(schema.workflowEvents).values({ requestId: req.id, type: "CANCELLED", step: req.currentStep, authorId: user.id });
  });
  revalidatePath("/workflows");
  revalidatePath(`/workflows/demandes/${req.id}`);
}

export async function commentRequest(requestId: string, formData: FormData) {
  const { user } = await requireModule("workflows");
  const message = z.string().trim().min(1).max(2000).safeParse(formData.get("message"));
  if (!message.success) return;
  const req = await getRequest(user, requestId);
  if (!req) throw new Error("Demande introuvable.");
  await db.insert(schema.workflowEvents).values({ requestId: req.id, type: "COMMENT", message: message.data, authorId: user.id });
  const concerned = [req.requesterId, ...req.participants.filter((x) => x.step === req.currentStep).map((x) => x.userId)];
  await notify({ orgId: user.orgId, userIds: concerned, actorId: user.id, moduleKey: "workflows", title: `Nouveau commentaire sur ${req.reference}`, body: `${user.name} : ${message.data.slice(0, 140)}`, href: `/workflows/demandes/${req.id}` });
  revalidatePath(`/workflows/demandes/${req.id}`);
}

export async function addRequestAttachments(requestId: string, _prev: WfFormState, formData: FormData): Promise<WfFormState> {
  const { user } = await requireModule("workflows");
  const req = await getRequest(user, requestId);
  if (!req) return { error: "Demande introuvable." };
  if (req.status !== "EN_COURS") return { error: "La demande est clôturée." };
  const prepared = await prepareFiles(formData);
  if ("error" in prepared) return { error: prepared.error };
  if (!prepared.files.length) return { error: "Choisissez au moins un fichier." };
  await db.transaction(async (tx) => {
    await storeFiles(tx, user, req.id, prepared.files);
    await tx.insert(schema.workflowEvents).values({
      requestId: req.id,
      type: "ATTACHMENT",
      message: prepared.files.length === 1 ? `Pièce jointe ajoutée : ${prepared.files[0].name}` : `${prepared.files.length} pièces jointes ajoutées`,
      authorId: user.id,
    });
  });
  revalidatePath(`/workflows/demandes/${req.id}`);
  return { ok: true };
}

// ---------- Circuits (administrateurs) ----------

export async function saveCircuit(circuitId: string | null, _prev: WfFormState, formData: FormData): Promise<WfFormState> {
  const { user } = await requireModule("workflows");
  if (user.role !== "ADMIN") return { error: "Seul un administrateur peut gérer les circuits." };

  let raw: unknown;
  try {
    raw = JSON.parse(String(formData.get("circuit") ?? "{}"));
  } catch {
    return { error: "Données du circuit illisibles." };
  }
  const parsed = circuitSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Circuit invalide." };
  const data = parsed.data;

  // Les valideurs désignés doivent appartenir à l'organisation.
  const userIds = data.steps.map((s) => s.userId).filter((x): x is string => !!x);
  const deptIds = data.steps.map((s) => s.departmentId).filter((x): x is string => !!x);
  if (userIds.length) {
    const found = await db.select({ id: schema.users.id }).from(schema.users).where(and(eq(schema.users.orgId, user.orgId), inArray(schema.users.id, userIds)));
    if (new Set(found.map((f) => f.id)).size !== new Set(userIds).size) return { error: "Un valideur choisi est introuvable." };
  }
  if (deptIds.length) {
    const found = await db.select({ id: schema.departments.id }).from(schema.departments).where(and(eq(schema.departments.orgId, user.orgId), inArray(schema.departments.id, deptIds)));
    if (new Set(found.map((f) => f.id)).size !== new Set(deptIds).size) return { error: "Un service choisi est introuvable." };
  }

  const values = {
    name: data.name,
    description: data.description || null,
    category: data.category || null,
    active: data.active,
    fields: data.fields,
    steps: data.steps.map((s) => ({
      name: s.name,
      approverType: s.approverType,
      ...(s.approverType === "ROLE" ? { role: s.role } : s.approverType === "DEPARTMENT" ? { departmentId: s.departmentId } : { userId: s.userId }),
    })),
  };
  if (circuitId) {
    const existing = await getCircuit(user.orgId, circuitId);
    if (!existing) return { error: "Circuit introuvable." };
    await db.update(schema.workflowCircuits).set(values).where(eq(schema.workflowCircuits.id, circuitId));
  } else {
    await db.insert(schema.workflowCircuits).values({ ...values, orgId: user.orgId });
  }
  revalidatePath("/workflows");
  redirect("/workflows/circuits");
}
