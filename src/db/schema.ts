// Intranet multi-entreprises — schéma de données (Drizzle ORM / PostgreSQL)
// Chaque donnée métier appartient à une organisation (le client).
import { relations } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  index,
  integer,
  jsonb,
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

/** Services de l'organisation (Comptabilité, RH, Accueil…). */
export const departments = pgTable(
  "departments",
  {
    id: id(),
    orgId: text("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
  },
  (t) => [uniqueIndex("departments_org_name_uq").on(t.orgId, t.name)],
);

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
    departmentId: text("department_id").references(() => departments.id, { onDelete: "set null" }),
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
export const courrierTypeEnum = pgEnum("courrier_type", [
  "LETTRE",
  "FACTURE",
  "CONVOCATION",
  "INVITATION",
  "DEMANDE",
  "RECLAMATION",
  "CONTRAT",
  "NOTE",
  "AUTRE",
]);
export const courrierChannelEnum = pgEnum("courrier_channel", ["POSTE", "MAIN_PROPRE", "EMAIL", "COURSIER", "AUTRE"]);
export const courrierPriorityEnum = pgEnum("courrier_priority", ["NORMALE", "URGENTE"]);
export const courrierEventTypeEnum = pgEnum("courrier_event_type", [
  "CREATED",
  "ASSIGNED",
  "STATUS_CHANGED",
  "COMMENT",
  "UPDATED",
  "ATTACHMENT",
  "REPLY",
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
    type: courrierTypeEnum("type").notNull().default("LETTRE"),
    /** Mode de réception (entrant) ou d'envoi (sortant). */
    channel: courrierChannelEnum("channel").notNull().default("POSTE"),
    /** Référence portée par le correspondant sur son propre courrier. */
    externalReference: text("external_reference"),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull(),
    status: courrierStatusEnum("status").notNull().default("A_TRAITER"),
    priority: courrierPriorityEnum("priority").notNull().default("NORMALE"),
    assigneeId: text("assignee_id").references(() => users.id, { onDelete: "set null" }),
    departmentId: text("department_id").references(() => departments.id, { onDelete: "set null" }),
    /** Date limite de réponse / de traitement. */
    dueAt: timestamp("due_at", { withTimezone: true }),
    /** Courrier auquel celui-ci répond (un sortant qui répond à un entrant). */
    inReplyToId: text("in_reply_to_id").references((): AnyPgColumn => courriers.id, { onDelete: "set null" }),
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
    index("courriers_org_due_idx").on(t.orgId, t.dueAt),
  ],
);

/** Collègues mis en copie d'un courrier. */
export const courrierCopies = pgTable(
  "courrier_copies",
  {
    courrierId: text("courrier_id")
      .notNull()
      .references(() => courriers.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.courrierId, t.userId] }), index("courrier_copies_user_idx").on(t.userId)],
);

/** Fichiers joints (scan du courrier, annexes). Le contenu est dans le stockage, pas en base. */
export const courrierAttachments = pgTable(
  "courrier_attachments",
  {
    id: id(),
    courrierId: text("courrier_id")
      .notNull()
      .references(() => courriers.id, { onDelete: "cascade" }),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    size: integer("size").notNull(),
    storageKey: text("storage_key").notNull(),
    uploadedById: text("uploaded_by_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("courrier_attachments_courrier_idx").on(t.courrierId)],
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

// ---------- Module Workflows ----------

export const workflowStatusEnum = pgEnum("workflow_status", ["EN_COURS", "VALIDEE", "REJETEE", "ANNULEE"]);
export const workflowEventTypeEnum = pgEnum("workflow_event_type", ["SUBMITTED", "APPROVED", "REJECTED", "CANCELLED", "COMMENT", "ATTACHMENT"]);

/** Modèle de circuit : formulaire (champs) et étapes de validation, stockés en JSON. */
export const workflowCircuits = pgTable(
  "workflow_circuits",
  {
    id: id(),
    orgId: text("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    category: text("category"),
    active: boolean("active").notNull().default(true),
    fields: jsonb("fields").$type<WorkflowFieldJson[]>().notNull().default([]),
    steps: jsonb("steps").$type<WorkflowStepJson[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [index("workflow_circuits_org_idx").on(t.orgId)],
);

/** Une demande garde une copie du formulaire et des étapes au moment de sa soumission. */
export const workflowRequests = pgTable(
  "workflow_requests",
  {
    id: id(),
    orgId: text("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    circuitId: text("circuit_id").references(() => workflowCircuits.id, { onDelete: "set null" }),
    circuitName: text("circuit_name").notNull(),
    reference: text("reference").notNull(),
    title: text("title").notNull(),
    requesterId: text("requester_id")
      .notNull()
      .references(() => users.id),
    fields: jsonb("fields").$type<WorkflowFieldJson[]>().notNull(),
    values: jsonb("values").$type<Record<string, string | number>>().notNull(),
    steps: jsonb("steps").$type<WorkflowStepJson[]>().notNull(),
    /** Index de l'étape en attente (0 = première). */
    currentStep: integer("current_step").notNull().default(0),
    status: workflowStatusEnum("status").notNull().default("EN_COURS"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("workflow_requests_org_ref_uq").on(t.orgId, t.reference), index("workflow_requests_org_status_idx").on(t.orgId, t.status)],
);

/**
 * Personnes concernées par une demande : le demandeur (step = -1) et les valideurs
 * possibles de chaque étape, figés à la soumission. Sert aux droits et à « À valider ».
 */
export const workflowParticipants = pgTable(
  "workflow_participants",
  {
    requestId: text("request_id")
      .notNull()
      .references(() => workflowRequests.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    step: integer("step").notNull(),
  },
  (t) => [primaryKey({ columns: [t.requestId, t.userId, t.step] }), index("workflow_participants_user_idx").on(t.userId, t.step)],
);

export const workflowEvents = pgTable(
  "workflow_events",
  {
    id: id(),
    requestId: text("request_id")
      .notNull()
      .references(() => workflowRequests.id, { onDelete: "cascade" }),
    type: workflowEventTypeEnum("type").notNull(),
    step: integer("step"),
    message: text("message"),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("workflow_events_request_idx").on(t.requestId)],
);

export const workflowAttachments = pgTable(
  "workflow_attachments",
  {
    id: id(),
    requestId: text("request_id")
      .notNull()
      .references(() => workflowRequests.id, { onDelete: "cascade" }),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    size: integer("size").notNull(),
    storageKey: text("storage_key").notNull(),
    uploadedById: text("uploaded_by_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("workflow_attachments_request_idx").on(t.requestId)],
);

// ---------- Notifications ----------

export const notifications = pgTable(
  "notifications",
  {
    id: id(),
    orgId: text("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Module à l'origine (ex. « courriers »). */
    moduleKey: text("module_key").notNull(),
    title: text("title").notNull(),
    body: text("body"),
    href: text("href"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.readAt, t.createdAt)],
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

/** Formes JSON (validées par Zod dans src/app/(app)/workflows/types.ts). */
export type WorkflowFieldJson = { id: string; label: string; type: "text" | "textarea" | "number" | "amount" | "date" | "select"; required: boolean; options?: string[] };
export type WorkflowStepJson = { name: string; approverType: "ROLE" | "DEPARTMENT" | "USER"; role?: "MANAGER" | "ADMIN"; departmentId?: string; userId?: string };

// ---------- Relations ----------

export const departmentsRelations = relations(departments, ({ many }) => ({
  users: many(users),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  org: one(organizations, { fields: [users.orgId], references: [organizations.id] }),
  department: one(departments, { fields: [users.departmentId], references: [departments.id] }),
  modulePermissions: many(modulePermissions),
}));

export const modulePermissionsRelations = relations(modulePermissions, ({ one }) => ({
  user: one(users, { fields: [modulePermissions.userId], references: [users.id] }),
}));

export const courriersRelations = relations(courriers, ({ one, many }) => ({
  assignee: one(users, { fields: [courriers.assigneeId], references: [users.id] }),
  createdBy: one(users, { fields: [courriers.createdById], references: [users.id] }),
  department: one(departments, { fields: [courriers.departmentId], references: [departments.id] }),
  inReplyTo: one(courriers, { fields: [courriers.inReplyToId], references: [courriers.id], relationName: "reply" }),
  replies: many(courriers, { relationName: "reply" }),
  events: many(courrierEvents),
  copies: many(courrierCopies),
  attachments: many(courrierAttachments),
}));

export const workflowRequestsRelations = relations(workflowRequests, ({ one, many }) => ({
  requester: one(users, { fields: [workflowRequests.requesterId], references: [users.id] }),
  circuit: one(workflowCircuits, { fields: [workflowRequests.circuitId], references: [workflowCircuits.id] }),
  events: many(workflowEvents),
  participants: many(workflowParticipants),
  attachments: many(workflowAttachments),
}));

export const workflowEventsRelations = relations(workflowEvents, ({ one }) => ({
  request: one(workflowRequests, { fields: [workflowEvents.requestId], references: [workflowRequests.id] }),
  author: one(users, { fields: [workflowEvents.authorId], references: [users.id] }),
}));

export const workflowParticipantsRelations = relations(workflowParticipants, ({ one }) => ({
  request: one(workflowRequests, { fields: [workflowParticipants.requestId], references: [workflowRequests.id] }),
  user: one(users, { fields: [workflowParticipants.userId], references: [users.id] }),
}));

export const workflowAttachmentsRelations = relations(workflowAttachments, ({ one }) => ({
  request: one(workflowRequests, { fields: [workflowAttachments.requestId], references: [workflowRequests.id] }),
  uploadedBy: one(users, { fields: [workflowAttachments.uploadedById], references: [users.id] }),
}));

export const courrierCopiesRelations = relations(courrierCopies, ({ one }) => ({
  courrier: one(courriers, { fields: [courrierCopies.courrierId], references: [courriers.id] }),
  user: one(users, { fields: [courrierCopies.userId], references: [users.id] }),
}));

export const courrierAttachmentsRelations = relations(courrierAttachments, ({ one }) => ({
  courrier: one(courriers, { fields: [courrierAttachments.courrierId], references: [courriers.id] }),
  uploadedBy: one(users, { fields: [courrierAttachments.uploadedById], references: [users.id] }),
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
export type Department = typeof departments.$inferSelect;
export type CourrierType = (typeof courrierTypeEnum.enumValues)[number];
export type CourrierChannel = (typeof courrierChannelEnum.enumValues)[number];
export type CourrierAttachment = typeof courrierAttachments.$inferSelect;
export type WorkflowRequest = typeof workflowRequests.$inferSelect;
export type WorkflowCircuit = typeof workflowCircuits.$inferSelect;
