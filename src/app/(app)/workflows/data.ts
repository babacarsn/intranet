// Accès aux données du module Workflows.
// Une demande n'est visible que par son demandeur, les valideurs prévus de ses
// étapes (table workflow_participants) et les administrateurs.
import "server-only";
import { and, asc, count, desc, eq, exists, inArray, or, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import type { WorkflowStepJson } from "@/db/schema";
import type { CurrentUser } from "@/lib/session";
import type { RequestStatus } from "./types";

const r = schema.workflowRequests;
const p = schema.workflowParticipants;

export function requestVisibility(user: CurrentUser): SQL {
  const sameOrg = eq(r.orgId, user.orgId);
  if (user.role === "ADMIN") return sameOrg;
  return and(sameOrg, exists(db.select({ one: sql`1` }).from(p).where(and(eq(p.requestId, r.id), eq(p.userId, user.id)))))!;
}

/** Demandes en attente d'une décision de l'utilisateur (étape courante). */
function pendingForMe(user: CurrentUser): SQL {
  const mine = exists(db.select({ one: sql`1` }).from(p).where(and(eq(p.requestId, r.id), eq(p.userId, user.id), eq(p.step, r.currentStep))));
  if (user.role !== "ADMIN") return and(eq(r.status, "EN_COURS"), mine)!;
  // Un administrateur traite aussi les étapes sans valideur disponible.
  const nobody = sql`not exists (select 1 from ${p} where ${p.requestId} = ${r.id} and ${p.step} = ${r.currentStep})`;
  return and(eq(r.status, "EN_COURS"), or(mine, nobody))!;
}

export type RequestTab = "a-valider" | "mes-demandes" | "toutes";

export async function listRequests(user: CurrentUser, tab: RequestTab, status?: RequestStatus) {
  const conds: SQL[] = [requestVisibility(user)];
  if (tab === "a-valider") conds.push(pendingForMe(user));
  if (tab === "mes-demandes") conds.push(eq(r.requesterId, user.id));
  if (status) conds.push(eq(r.status, status));
  // API « select » classique : les sous-requêtes de visibilité référencent la table par son nom,
  // ce qui n'est pas compatible avec l'alias utilisé par db.query.
  const rows = await db
    .select({ request: r, requesterName: schema.users.name })
    .from(r)
    .innerJoin(schema.users, eq(schema.users.id, r.requesterId))
    .where(and(...conds))
    .orderBy(desc(r.createdAt))
    .limit(100);
  return rows.map(({ request, requesterName }) => ({ ...request, requester: { id: request.requesterId, name: requesterName } }));
}

export async function requestCounts(user: CurrentUser) {
  const [[pending], [mine], [open]] = await Promise.all([
    db.select({ n: count() }).from(r).where(and(requestVisibility(user), pendingForMe(user))),
    db.select({ n: count() }).from(r).where(and(eq(r.orgId, user.orgId), eq(r.requesterId, user.id))),
    db.select({ n: count() }).from(r).where(and(eq(r.orgId, user.orgId), eq(r.requesterId, user.id), eq(r.status, "EN_COURS"))),
  ]);
  return { pending: Number(pending?.n ?? 0), mine: Number(mine?.n ?? 0), mineOpen: Number(open?.n ?? 0) };
}

export async function getRequest(user: CurrentUser, id: string) {
  const [visible] = await db.select({ id: r.id }).from(r).where(and(eq(r.id, id), requestVisibility(user)));
  if (!visible) return undefined;
  return db.query.workflowRequests.findFirst({
    where: eq(r.id, visible.id),
    with: {
      requester: { columns: { id: true, name: true, jobTitle: true } },
      participants: { with: { user: { columns: { id: true, name: true } } } },
      attachments: { orderBy: [asc(schema.workflowAttachments.createdAt)], with: { uploadedBy: { columns: { name: true } } } },
      events: { orderBy: [asc(schema.workflowEvents.createdAt)], with: { author: { columns: { name: true } } } },
    },
  });
}
export type RequestDetail = NonNullable<Awaited<ReturnType<typeof getRequest>>>;

/** L'utilisateur peut-il décider sur l'étape en cours ? */
export function canDecide(user: CurrentUser, req: RequestDetail) {
  if (req.status !== "EN_COURS") return false;
  const eligible = req.participants.filter((x) => x.step === req.currentStep);
  if (eligible.some((x) => x.userId === user.id)) return true;
  return user.role === "ADMIN"; // l'administrateur peut toujours débloquer
}

// ---------- Circuits ----------

export async function listCircuits(orgId: string, onlyActive = false) {
  return db
    .select()
    .from(schema.workflowCircuits)
    .where(and(eq(schema.workflowCircuits.orgId, orgId), ...(onlyActive ? [eq(schema.workflowCircuits.active, true)] : [])))
    .orderBy(asc(schema.workflowCircuits.category), asc(schema.workflowCircuits.name));
}

export async function getCircuit(orgId: string, id: string) {
  const [c] = await db
    .select()
    .from(schema.workflowCircuits)
    .where(and(eq(schema.workflowCircuits.id, id), eq(schema.workflowCircuits.orgId, orgId)));
  return c;
}

/** Personnes pouvant valider chaque étape (hors demandeur). */
export async function resolveApprovers(orgId: string, steps: WorkflowStepJson[], requesterId: string) {
  const users = await db
    .select({ id: schema.users.id, role: schema.users.role, departmentId: schema.users.departmentId })
    .from(schema.users)
    .where(and(eq(schema.users.orgId, orgId), eq(schema.users.active, true)));
  return steps.map((s) =>
    users
      .filter((u) => u.id !== requesterId)
      .filter((u) =>
        s.approverType === "USER"
          ? u.id === s.userId
          : s.approverType === "DEPARTMENT"
            ? u.departmentId === s.departmentId
            : s.role === "ADMIN"
              ? u.role === "ADMIN"
              : u.role === "MANAGER" || u.role === "ADMIN",
      )
      .map((u) => u.id),
  );
}

/** Libellés lisibles des valideurs d'une étape (pour l'affichage). */
export async function approverLabels(orgId: string, steps: WorkflowStepJson[]) {
  const deptIds = steps.map((s) => s.departmentId).filter((x): x is string => !!x);
  const userIds = steps.map((s) => s.userId).filter((x): x is string => !!x);
  const [deps, users] = await Promise.all([
    deptIds.length ? db.select({ id: schema.departments.id, name: schema.departments.name }).from(schema.departments).where(and(eq(schema.departments.orgId, orgId), inArray(schema.departments.id, deptIds))) : [],
    userIds.length ? db.select({ id: schema.users.id, name: schema.users.name }).from(schema.users).where(and(eq(schema.users.orgId, orgId), inArray(schema.users.id, userIds))) : [],
  ]);
  return steps.map((s) =>
    s.approverType === "USER"
      ? (users.find((u) => u.id === s.userId)?.name ?? "Personne supprimée")
      : s.approverType === "DEPARTMENT"
        ? `Service ${deps.find((d) => d.id === s.departmentId)?.name ?? "supprimé"}`
        : s.role === "ADMIN"
          ? "Un administrateur"
          : "Un responsable",
  );
}
