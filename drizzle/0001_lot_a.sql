ALTER TYPE "public"."courrier_event_type" ADD VALUE 'UPDATED';--> statement-breakpoint
ALTER TYPE "public"."courrier_event_type" ADD VALUE 'ATTACHMENT';--> statement-breakpoint
ALTER TYPE "public"."courrier_event_type" ADD VALUE 'REPLY';--> statement-breakpoint
CREATE TABLE "courrier_attachments" (
	"id" text PRIMARY KEY NOT NULL,
	"courrier_id" text NOT NULL,
	"file_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"size" integer NOT NULL,
	"storage_key" text NOT NULL,
	"uploaded_by_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "courrier_copies" (
	"courrier_id" text NOT NULL,
	"user_id" text NOT NULL,
	CONSTRAINT "courrier_copies_courrier_id_user_id_pk" PRIMARY KEY("courrier_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "departments" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "courriers" ADD COLUMN "department_id" text;--> statement-breakpoint
ALTER TABLE "courriers" ADD COLUMN "due_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "courriers" ADD COLUMN "in_reply_to_id" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "department_id" text;--> statement-breakpoint
ALTER TABLE "courrier_attachments" ADD CONSTRAINT "courrier_attachments_courrier_id_courriers_id_fk" FOREIGN KEY ("courrier_id") REFERENCES "public"."courriers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "courrier_attachments" ADD CONSTRAINT "courrier_attachments_uploaded_by_id_users_id_fk" FOREIGN KEY ("uploaded_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "courrier_copies" ADD CONSTRAINT "courrier_copies_courrier_id_courriers_id_fk" FOREIGN KEY ("courrier_id") REFERENCES "public"."courriers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "courrier_copies" ADD CONSTRAINT "courrier_copies_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "departments" ADD CONSTRAINT "departments_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "courrier_attachments_courrier_idx" ON "courrier_attachments" USING btree ("courrier_id");--> statement-breakpoint
CREATE INDEX "courrier_copies_user_idx" ON "courrier_copies" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "departments_org_name_uq" ON "departments" USING btree ("org_id","name");--> statement-breakpoint
ALTER TABLE "courriers" ADD CONSTRAINT "courriers_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "courriers" ADD CONSTRAINT "courriers_in_reply_to_id_courriers_id_fk" FOREIGN KEY ("in_reply_to_id") REFERENCES "public"."courriers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "courriers_org_due_idx" ON "courriers" USING btree ("org_id","due_at");