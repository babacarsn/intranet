import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { Bell, CheckCheck } from "lucide-react";
import clsx from "clsx";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/session";
import { listNotifications } from "@/lib/notifications";
import { getModule, type ModuleKey } from "@/lib/modules";
import { timeAgo } from "@/lib/format";
import { ModuleIcon } from "@/components/module-icon";

export const metadata: Metadata = { title: "Notifications" };

async function markAllRead() {
  "use server";
  const user = await requireUser();
  await db
    .update(schema.notifications)
    .set({ readAt: new Date() })
    .where(and(eq(schema.notifications.userId, user.id), isNull(schema.notifications.readAt)));
  revalidatePath("/", "layout");
}

export default async function NotificationsPage() {
  const user = await requireUser();
  const items = await listNotifications(user.id);
  const unread = items.filter((n) => !n.readAt).length;
  const now = new Date();

  return (
    <section className="card flex flex-col p-5 md:p-7">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-3 text-2xl font-extrabold">
          <span className="grid size-11 place-items-center rounded-xl bg-brand-600 text-white"><Bell className="size-5" aria-hidden /></span>
          Notifications
          {unread > 0 && <span className="rounded-full bg-[#FDECEC] px-2.5 py-0.5 text-sm font-bold text-[#B42318]">{unread} non lue{unread > 1 ? "s" : ""}</span>}
        </h1>
        {unread > 0 && (
          <form action={markAllRead}>
            <button type="submit" className="btn-secondary">
              <CheckCheck className="size-4" aria-hidden />
              Tout marquer comme lu
            </button>
          </form>
        )}
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-14 text-center text-muted">
          <Bell className="size-10 text-line-strong" aria-hidden />
          <p>Aucune notification pour le moment.</p>
        </div>
      ) : (
        <ul className="-mx-2 flex flex-col">
          {items.map((n) => {
            const mod = getModule(n.moduleKey);
            return (
              <li key={n.id}>
                {/* Lien classique (pas <Link>) : pas de préchargement, qui marquerait la notification comme lue. */}
                <a
                  href={`/notifications/ouvrir/${n.id}`}
                  className={clsx("flex items-start gap-3.5 rounded-2xl px-3 py-3.5 transition-colors hover:bg-soft", !n.readAt && "bg-brand-50/60")}
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-soft" style={{ color: mod?.color }}>
                    {mod ? <ModuleIcon moduleKey={mod.key as ModuleKey} className="size-5" /> : <Bell className="size-5" aria-hidden />}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className={clsx("text-[15px] leading-snug", n.readAt ? "font-semibold" : "font-extrabold")}>{n.title}</span>
                    {n.body && <span className="line-clamp-2 text-sm text-body">{n.body}</span>}
                    <span className="text-xs text-muted">{mod?.name ? `${mod.name} · ` : ""}{timeAgo(n.createdAt, now)}</span>
                  </span>
                  {!n.readAt && <span className="mt-2 size-2.5 shrink-0 rounded-full bg-brand-600" aria-label="Non lue" />}
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
