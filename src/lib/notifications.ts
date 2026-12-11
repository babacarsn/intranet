// Notifications internes (cloche) + e-mail.
import "server-only";
import { and, count, desc, eq, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { sendMail } from "./mailer";

export type NotifyInput = {
  orgId: string;
  /** Destinataires ; l'auteur de l'action est retiré automatiquement. */
  userIds: (string | null | undefined)[];
  actorId: string;
  moduleKey: string;
  title: string;
  body?: string;
  href?: string;
};

export async function notify(n: NotifyInput) {
  const ids = [...new Set(n.userIds.filter((u): u is string => !!u && u !== n.actorId))];
  if (!ids.length) return;
  const recipients = await db
    .select({ id: schema.users.id, email: schema.users.email })
    .from(schema.users)
    .where(and(eq(schema.users.orgId, n.orgId), eq(schema.users.active, true), inArray(schema.users.id, ids)));
  if (!recipients.length) return;

  await db.insert(schema.notifications).values(
    recipients.map((r) => ({ orgId: n.orgId, userId: r.id, moduleKey: n.moduleKey, title: n.title, body: n.body ?? null, href: n.href ?? null })),
  );

  // E-mails en arrière-plan : une panne SMTP ne doit pas faire échouer l'action.
  void Promise.allSettled(recipients.map((r) => sendMail(r.email, n.title, n.body ?? "", n.href))).then((res) => {
    for (const x of res) if (x.status === "rejected") console.error("[e-mail] échec d'envoi :", x.reason);
  });
}

export async function unreadCount(userId: string) {
  const [row] = await db
    .select({ n: count() })
    .from(schema.notifications)
    .where(and(eq(schema.notifications.userId, userId), isNull(schema.notifications.readAt)));
  return Number(row?.n ?? 0);
}

export async function listNotifications(userId: string, limit = 50) {
  return db
    .select()
    .from(schema.notifications)
    .where(eq(schema.notifications.userId, userId))
    .orderBy(desc(schema.notifications.createdAt))
    .limit(limit);
}
