// Accès aux données du module Courriers. Toutes les requêtes sont limitées à
// l'organisation de l'utilisateur. Les collaborateurs ne voient que les courriers
// qui les concernent : enregistrés par eux, affectés à eux, à leur service, ou en copie.
import "server-only";
import { and, asc, count, desc, eq, exists, gte, ilike, inArray, isNotNull, lt, or, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import type { CourrierDirection, CourrierStatus, CourrierType } from "@/db/schema";
import { canManage, type CurrentUser } from "@/lib/session";
import { STATUSES } from "./status-meta";
export { STATUS_META, STATUSES, DIRECTION_LABEL } from "./status-meta";

const c = schema.courriers;

/** Statuts considérés comme « encore à faire » (pour les retards). */
export const OPEN_STATUSES: CourrierStatus[] = ["A_TRAITER", "EN_COURS"];

export function isOverdue(row: { status: CourrierStatus; dueAt: Date | null }, now = new Date()) {
  return !!row.dueAt && OPEN_STATUSES.includes(row.status) && row.dueAt.getTime() < now.getTime();
}

/** Condition de visibilité selon le rôle. */
export function visibilityFilter(user: CurrentUser): SQL {
  const sameOrg = eq(c.orgId, user.orgId);
  if (canManage(user)) return sameOrg;
  return and(
    sameOrg,
    or(
      eq(c.assigneeId, user.id),
      eq(c.createdById, user.id),
      and(
        isNotNull(c.departmentId),
        eq(c.departmentId, sql`(select ${schema.users.departmentId} from ${schema.users} where ${schema.users.id} = ${user.id})`),
      ),
      exists(
        db
          .select({ one: sql`1` })
          .from(schema.courrierCopies)
          .where(and(eq(schema.courrierCopies.courrierId, c.id), eq(schema.courrierCopies.userId, user.id))),
      ),
    ),
  )!;
}

const overdueCond = () => and(inArray(c.status, OPEN_STATUSES), isNotNull(c.dueAt), lt(c.dueAt, new Date()))!;

export type ListFilters = {
  status?: CourrierStatus;
  direction?: CourrierDirection;
  q?: string;
  overdue?: boolean;
  type?: CourrierType;
  departmentId?: string;
  /** Bornes de date (incluses), sur la date de réception / d'envoi. */
  from?: Date;
  to?: Date;
};

export const PAGE_SIZE = 25;

function listConditions(user: CurrentUser, f: ListFilters) {
  const conds: SQL[] = [visibilityFilter(user)];
  if (f.status) conds.push(eq(c.status, f.status));
  if (f.direction) conds.push(eq(c.direction, f.direction));
  if (f.overdue) conds.push(overdueCond());
  if (f.type) conds.push(eq(c.type, f.type));
  if (f.departmentId) conds.push(eq(c.departmentId, f.departmentId));
  if (f.from) conds.push(gte(c.receivedAt, f.from));
  if (f.to) conds.push(lt(c.receivedAt, new Date(f.to.getTime() + 86400_000)));
  if (f.q) {
    const like = `%${f.q}%`;
    conds.push(or(ilike(c.reference, like), ilike(c.correspondent, like), ilike(c.subject, like), ilike(c.externalReference, like))!);
  }
  return and(...conds);
}

export async function listCourriers(user: CurrentUser, f: ListFilters, page = 1, pageSize = PAGE_SIZE) {
  const where = listConditions(user, f);
  const [rows, [total]] = await Promise.all([
    db.query.courriers.findMany({
      where,
      orderBy: [desc(c.receivedAt), desc(c.reference)],
      with: {
        assignee: { columns: { id: true, name: true } },
        department: { columns: { name: true } },
        attachments: { columns: { id: true } },
      },
      limit: pageSize,
      offset: (Math.max(1, page) - 1) * pageSize,
    }),
    db.select({ n: count() }).from(c).where(where),
  ]);
  return { rows, total: Number(total?.n ?? 0) };
}

/** Toutes les lignes correspondant aux filtres (registre, exports), sans pagination. */
export async function listForRegister(user: CurrentUser, f: ListFilters, max = 5000) {
  return db.query.courriers.findMany({
    where: listConditions(user, f),
    orderBy: [asc(c.receivedAt), asc(c.reference)],
    with: {
      assignee: { columns: { name: true } },
      department: { columns: { name: true } },
    },
    limit: max,
  });
}

export async function countByStatus(user: CurrentUser, direction?: CourrierDirection) {
  const conds: SQL[] = [visibilityFilter(user)];
  if (direction) conds.push(eq(c.direction, direction));
  const [rows, [late]] = await Promise.all([
    db.select({ status: c.status, n: count() }).from(c).where(and(...conds)).groupBy(c.status),
    db.select({ n: count() }).from(c).where(and(...conds, overdueCond())),
  ]);
  const out = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<CourrierStatus, number>;
  for (const r of rows) out[r.status] = Number(r.n);
  return { ...out, overdue: Number(late?.n ?? 0) };
}

export async function getCourrier(user: CurrentUser, id: string) {
  return db.query.courriers.findFirst({
    where: and(eq(c.id, id), visibilityFilter(user)),
    with: {
      assignee: { columns: { id: true, name: true } },
      createdBy: { columns: { id: true, name: true } },
      department: { columns: { id: true, name: true } },
      inReplyTo: { columns: { id: true, reference: true, subject: true } },
      replies: { columns: { id: true, reference: true, subject: true, status: true }, orderBy: [asc(c.createdAt)] },
      copies: { with: { user: { columns: { id: true, name: true } } } },
      attachments: {
        orderBy: [asc(schema.courrierAttachments.createdAt)],
        with: { uploadedBy: { columns: { id: true, name: true } } },
      },
      events: {
        orderBy: [asc(schema.courrierEvents.createdAt)],
        with: { author: { columns: { name: true } } },
      },
    },
  });
}

export type CourrierDetailData = NonNullable<Awaited<ReturnType<typeof getCourrier>>>;

export async function listOrgUsers(orgId: string) {
  return db
    .select({ id: schema.users.id, name: schema.users.name, jobTitle: schema.users.jobTitle })
    .from(schema.users)
    .where(and(eq(schema.users.orgId, orgId), eq(schema.users.active, true)))
    .orderBy(asc(schema.users.name));
}

export async function listDepartments(orgId: string) {
  return db
    .select({ id: schema.departments.id, name: schema.departments.name })
    .from(schema.departments)
    .where(eq(schema.departments.orgId, orgId))
    .orderBy(asc(schema.departments.name));
}

// ---------- Règles de permission ----------

export function canChangeStatus(user: CurrentUser, row: { assigneeId: string | null }) {
  return canManage(user) || row.assigneeId === user.id;
}

/** Modifier les informations : responsables, ou l'auteur tant que le courrier n'est pas archivé. */
export function canEdit(user: CurrentUser, row: { createdById: string; status: CourrierStatus }) {
  if (row.status === "ARCHIVE") return user.role === "ADMIN";
  return canManage(user) || row.createdById === user.id;
}

export function canDelete(user: CurrentUser) {
  return user.role === "ADMIN";
}

/** Retirer une pièce jointe : responsables ou personne qui l'a déposée. */
export function canRemoveAttachment(user: CurrentUser, a: { uploadedById: string }) {
  return canManage(user) || a.uploadedById === user.id;
}
