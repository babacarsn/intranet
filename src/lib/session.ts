// Accès à l'utilisateur connecté et à ses droits, côté serveur.
import { redirect, notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db, schema } from "@/db";
import { MODULES, type ModuleDef, type ModuleKey } from "./modules";

export async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion");
  return session.user;
}

export type CurrentUser = Awaited<ReturnType<typeof requireUser>>;

/** Modules visibles par l'utilisateur : activés pour l'organisation ET autorisés pour lui. */
export async function getAccessibleModules(user: CurrentUser): Promise<ModuleDef[]> {
  const enabled = await db
    .select({ key: schema.organizationModules.moduleKey })
    .from(schema.organizationModules)
    .where(
      and(
        eq(schema.organizationModules.orgId, user.orgId),
        eq(schema.organizationModules.enabled, true),
      ),
    );
  const enabledKeys = new Set(enabled.map((e) => e.key));

  let allowed: Set<string>;
  if (user.role === "ADMIN") {
    allowed = enabledKeys;
  } else {
    const perms = await db
      .select({ key: schema.modulePermissions.moduleKey })
      .from(schema.modulePermissions)
      .where(eq(schema.modulePermissions.userId, user.id));
    allowed = new Set(perms.map((p) => p.key).filter((k) => enabledKeys.has(k)));
  }
  return MODULES.filter((m) => allowed.has(m.key));
}

/** Bloque l'accès à un module si l'utilisateur n'y a pas droit (404 pour ne rien révéler). */
export async function requireModule(key: ModuleKey) {
  const user = await requireUser();
  const modules = await getAccessibleModules(user);
  if (!modules.some((m) => m.key === key)) notFound();
  return { user, modules };
}

export function canManage(user: CurrentUser) {
  return user.role === "ADMIN" || user.role === "MANAGER";
}
