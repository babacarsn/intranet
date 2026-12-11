CREATE TYPE "public"."workflow_event_type" AS ENUM('SUBMITTED', 'APPROVED', 'REJECTED', 'CANCELLED', 'COMMENT', 'ATTACHMENT');--> statement-breakpoint
CREATE TYPE "public"."workflow_status" AS ENUM('EN_COURS', 'VALIDEE', 'REJETEE', 'ANNULEE');--> statement-breakpoint
CREATE TABLE "workflow_attachments" (
	"id" text PRIMARY KEY NOT NULL,
	"request_id" text NOT NULL,
	"file_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"size" integer NOT NULL,
	"storage_key" text NOT NULL,
	"uploaded_by_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workflow_circuits" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"category" text,
	"active" boolean DEFAULT true NOT NULL,
	"fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"steps" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workflow_events" (
	"id" text PRIMARY KEY NOT NULL,
	"request_id" text NOT NULL,
	"type" "workflow_event_type" NOT NULL,
	"step" integer,
	"message" text,
	"author_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workflow_participants" (
	"request_id" text NOT NULL,
	"user_id" text NOT NULL,
	"step" integer NOT NULL,
	CONSTRAINT "workflow_participants_request_id_user_id_step_pk" PRIMARY KEY("request_id","user_id","step")
);
--> statement-breakpoint
CREATE TABLE "workflow_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"circuit_id" text,
	"circuit_name" text NOT NULL,
	"reference" text NOT NULL,
	"title" text NOT NULL,
	"requester_id" text NOT NULL,
	"fields" jsonb NOT NULL,
	"values" jsonb NOT NULL,
	"steps" jsonb NOT NULL,
	"current_step" integer DEFAULT 0 NOT NULL,
	"status" "workflow_status" DEFAULT 'EN_COURS' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "workflow_attachments" ADD CONSTRAINT "workflow_attachments_request_id_workflow_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."workflow_requests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_attachments" ADD CONSTRAINT "workflow_attachments_uploaded_by_id_users_id_fk" FOREIGN KEY ("uploaded_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_circuits" ADD CONSTRAINT "workflow_circuits_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_events" ADD CONSTRAINT "workflow_events_request_id_workflow_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."workflow_requests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_events" ADD CONSTRAINT "workflow_events_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_participants" ADD CONSTRAINT "workflow_participants_request_id_workflow_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."workflow_requests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_participants" ADD CONSTRAINT "workflow_participants_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_requests" ADD CONSTRAINT "workflow_requests_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_requests" ADD CONSTRAINT "workflow_requests_circuit_id_workflow_circuits_id_fk" FOREIGN KEY ("circuit_id") REFERENCES "public"."workflow_circuits"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_requests" ADD CONSTRAINT "workflow_requests_requester_id_users_id_fk" FOREIGN KEY ("requester_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "workflow_attachments_request_idx" ON "workflow_attachments" USING btree ("request_id");--> statement-breakpoint
CREATE INDEX "workflow_circuits_org_idx" ON "workflow_circuits" USING btree ("org_id");--> statement-breakpoint
CREATE INDEX "workflow_events_request_idx" ON "workflow_events" USING btree ("request_id");--> statement-breakpoint
CREATE INDEX "workflow_participants_user_idx" ON "workflow_participants" USING btree ("user_id","step");--> statement-breakpoint
CREATE UNIQUE INDEX "workflow_requests_org_ref_uq" ON "workflow_requests" USING btree ("org_id","reference");--> statement-breakpoint
CREATE INDEX "workflow_requests_org_status_idx" ON "workflow_requests" USING btree ("org_id","status");