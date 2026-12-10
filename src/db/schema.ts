// Intranet multi-entreprises — schéma de données (Drizzle ORM / PostgreSQL)
// Chaque donnée métier appartient à une organisation (le client).
import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

export const roleEnum = pgEnum("role", ["ADMIN", "MANAGER", "MEMBER"]);

export const organizations = pgTable("organizations", {
  id: id(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const users = pgTable(
  "users",
  {
    id: id(),
    orgId: text("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    email: text("email").notNull().unique(),
    name: text("name").notNull(),
    jobTitle: text("job_title"),
    passwordHash: text("password_hash").notNull(),
    role: roleEnum("role").notNull().default("MEMBER"),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("users_org_idx").on(t.orgId)],
);

/** Modules activés pour une organisation (ce que le client a acheté). */
export const organizationModules = pgTable(
  "organization_modules",
  {
    orgId: text("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    moduleKey: text("module_key").notNull(),
    enabled: boolean("enabled").notNull().default(true),
  },
  (t) => [primaryKey({ columns: [t.orgId, t.moduleKey] })],
);

/** Modules auxquels un utilisateur a accès (les ADMIN voient tout). */
export const modulePermissions = pgTable(
  "module_permissions",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    moduleKey: text("module_key").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.moduleKey] })],
);

// ---------- Module Courriers ----------

export const courrierDirectionEnum = pgEnum("courrier_direction", ["ENTRANT", "SORTANT"]);
export const courrierStatusEnum = pgEnum("courrier_status", [
  "A_TRAITER",
  "EN_COURS",
  "TRAITE",
  "ARCHIVE",
]);
export const courrierPriorityEnum = pgEnum("courrier_priority", ["NORMALE", "URGENTE"]);
export const courrierEventTypeEnum = pgEnum("courrier_event_type", [
  "CREATED",
  "ASSIGNED",
  "STATUS_CHANGED",
  "COMMENT",
]);

export const courriers = pgTable(
  "courriers",
  {
    id: id(),
    orgId: text("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    reference: text("reference").notNull(),
    direction: courrierDirectionEnum("direction").notNull(),
    correspondent: text("correspondent").notNull(),
    subject: text("subject").notNull(),
    summary: text("summary"),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull(),
    status: courrierStatusEnum("status").notNull().default("A_TRAITER"),
    priority: courrierPriorityEnum("priority").notNull().default("NORMALE"),
    assigneeId: text("assignee_id").references(() => users.id, { onDelete: "set null" }),
    createdById: text("created_by_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    uniqueIndex("courriers_org_reference_uq").on(t.orgId, t.reference),
    index("courriers_org_status_idx").on(t.orgId, t.status),
  ],
);

export const courrierEvents = pgTable(
  "courrier_events",
  {
    id: id(),
    courrierId: text("courrier_id")
      .notNull()
      .references(() => courriers.id, { onDelete: "cascade" }),
    type: courrierEventTypeEnum("type").notNull(),
    message: text("message").notNull(),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("courrier_events_courrier_idx").on(t.courrierId)],
);

// ---------- Portail ----------

export const announcements = pgTable(
  "announcements",
  {
    id: id(),
    orgId: text("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    category: text("category").notNull(),
    title: text("title").notNull(),
    body: text("body"),
    imageUrl: text("image_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("announcements_org_idx").on(t.orgId, t.createdAt)],
);

export const events = pgTable(
  "events",
  {
    id: id(),
    orgId: text("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    location: text("location"),
    tag: text("tag"),
  },
  (t) => [index("events_org_idx").on(t.orgId, t.startsAt)],
);

// ---------- Relations ----------

export const usersRelations = relations(users, ({ one, many }) => ({
  org: one(organizations, { fields: [users.orgId], references: [organizations.id] }),
  modulePermissions: many(modulePermissions),
}));

export const modulePermissionsRelations = relations(modulePermissions, ({ one }) => ({
  user: one(users, { fields: [modulePermissions.userId], references: [users.id] }),
}));

export const courriersRelations = relations(courriers, ({ one, many }) => ({
  assignee: one(users, { fields: [courriers.assigneeId], references: [users.id] }),
  createdBy: one(users, { fields: [courriers.createdById], references: [users.id] }),
  events: many(courrierEvents),
}));

export const courrierEventsRelations = relations(courrierEvents, ({ one }) => ({
  courrier: one(courriers, { fields: [courrierEvents.courrierId], references: [courriers.id] }),
  author: one(users, { fields: [courrierEvents.authorId], references: [users.id] }),
}));

export type User = typeof users.$inferSelect;
export type Courrier = typeof courriers.$inferSelect;
export type CourrierStatus = (typeof courrierStatusEnum.enumValues)[number];
export type CourrierDirection = (typeof courrierDirectionEnum.enumValues)[number];
export type Role = (typeof roleEnum.enumValues)[number];
