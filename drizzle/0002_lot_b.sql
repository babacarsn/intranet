CREATE TYPE "public"."courrier_channel" AS ENUM('POSTE', 'MAIN_PROPRE', 'EMAIL', 'COURSIER', 'AUTRE');--> statement-breakpoint
CREATE TYPE "public"."courrier_type" AS ENUM('LETTRE', 'FACTURE', 'CONVOCATION', 'INVITATION', 'DEMANDE', 'RECLAMATION', 'CONTRAT', 'NOTE', 'AUTRE');--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"user_id" text NOT NULL,
	"module_key" text NOT NULL,
	"title" text NOT NULL,
	"body" text,
	"href" text,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "courriers" ADD COLUMN "type" "courrier_type" DEFAULT 'LETTRE' NOT NULL;--> statement-breakpoint
ALTER TABLE "courriers" ADD COLUMN "channel" "courrier_channel" DEFAULT 'POSTE' NOT NULL;--> statement-breakpoint
ALTER TABLE "courriers" ADD COLUMN "external_reference" text;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notifications_user_idx" ON "notifications" USING btree ("user_id","read_at","created_at");