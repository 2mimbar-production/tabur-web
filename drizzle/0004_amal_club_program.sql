CREATE TYPE "public"."amal_program_status" AS ENUM('draf', 'tampil', 'selesai');--> statement-breakpoint
CREATE TYPE "public"."amal_tx_status" AS ENUM('menunggu', 'berhasil', 'gagal', 'dikembalikan');--> statement-breakpoint
CREATE TABLE "amal_programs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"target" bigint NOT NULL,
	"fundraiser_url" text NOT NULL,
	"tarahum_fundraiser_id" text NOT NULL,
	"milestones" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" "amal_program_status" DEFAULT 'draf' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"collected" bigint DEFAULT 0 NOT NULL,
	"donor_count" integer DEFAULT 0 NOT NULL,
	"last_transaction_at" timestamp with time zone,
	CONSTRAINT "amal_programs_slug_unique" UNIQUE("slug"),
	CONSTRAINT "amal_programs_tarahum_fundraiser_id_unique" UNIQUE("tarahum_fundraiser_id")
);
--> statement-breakpoint
CREATE TABLE "amal_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"tarahum_transaction_id" text NOT NULL,
	"tarahum_fundraiser_id" text NOT NULL,
	"program_id" uuid,
	"amount" bigint NOT NULL,
	"status" "amal_tx_status" NOT NULL,
	"transacted_at" timestamp with time zone NOT NULL,
	"donor_name" text,
	"user_id" uuid,
	"via" text DEFAULT 'webhook' NOT NULL,
	CONSTRAINT "amal_transactions_tarahum_transaction_id_unique" UNIQUE("tarahum_transaction_id")
);
--> statement-breakpoint
DROP TABLE "amal_snapshots" CASCADE;--> statement-breakpoint
ALTER TABLE "amal_transactions" ADD CONSTRAINT "amal_transactions_program_id_amal_programs_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."amal_programs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "amal_transactions" ADD CONSTRAINT "amal_transactions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "amal_tx_program_idx" ON "amal_transactions" USING btree ("program_id","status");