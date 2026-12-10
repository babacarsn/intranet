// Accès aux données du module Courriers. Toutes les requêtes sont limitées
// à l'organisation de l'utilisateur, et les membres ne voient que leurs courriers.
import "server-only";
import { and, asc, count, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import type { CourrierDirection, CourrierStatus } from "@/db/schema";
import { canManage, type CurrentUser } from "@/lib/session";

import { STATUSES } from "./status-meta";
export { STATUS_META, STATUSES, DIRECTION_LABEL } from "./status-meta";

/** Condition de visibilité selon le rôle. */
export function visibilityFilter(user: CurrentUser): SQL {
  const sameOrg = eq(schema.courriers.orgId, user.orgId);
  if (canManage(user)) return sameOrg;
  return and(
    sameOrg,
    or(eq(schema.courriers.assigneeId, user.id), eq(schema.courriers.createdById, user.id)),
  )!;
}

export type ListFilters = { status?: CourrierStatus; direction?: CourrierDirection; q?: string };

export async function listCourriers(user: CurrentUser, f: ListFilters) {
  const conds: SQL[] = [visibilityFilter(user)];
  if (f.status) conds.push(eq(schema.courriers.status, f.status));
  if (f.direction) conds.push(eq(schema.courriers.direction, f.direction));
  if (f.q) {
    const like = `%${f.q}%`;
    conds.push(
      or(
        ilike(schema.courriers.reference, like),
        ilike(schema.courriers.correspondent, like),
        ilike(schema.courriers.subject, like),
      )!,
    );
  }
  return db.query.courriers.findMany({
    where: and(...conds),
    orderBy: [desc(schema.courriers.receivedAt), desc(schema.courriers.createdAt)],
    with: { assignee: { columns: { id: true, name: true } } },
    limit: 200,
  });
}

export async function countByStatus(user: CurrentUser, direction?: CourrierDirection) {
  const conds: SQL[] = [visibilityFilter(user)];
  if (direction) conds.push(eq(schema.courriers.direction, direction));
  const rows = await db
    .select({ status: schema.courriers.status, n: count() })
    .from(schema.courriers)
    .where(and(...conds))
    .groupBy(schema.courriers.status);
  const out = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<CourrierStatus, number>;
  for (const r of rows) out[r.status] = Number(r.n);
  return out;
}

export async function getCourrier(user: CurrentUser, id: string) {
  return db.query.courriers.findFirst({
    where: and(eq(schema.courriers.id, id), visibilityFilter(user)),
    with: {
      assignee: { columns: { id: true, name: true } },
      createdBy: { columns: { id: true, name: true } },
      events: {
        orderBy: [asc(schema.courrierEvents.createdAt)],
        with: { author: { columns: { name: true } } },
      },
    },
  });
}

export async function listOrgUsers(orgId: string) {
  return db
    .select({ id: schema.users.id, name: schema.users.name, jobTitle: schema.users.jobTitle })
    .from(schema.users)
    .where(and(eq(schema.users.orgId, orgId), eq(schema.users.active, true)))
    .orderBy(asc(schema.users.name));
}

export function canChangeStatus(user: CurrentUser, c: { assigneeId: string | null }) {
  return canManage(user) || c.assigneeId === user.id;
}
