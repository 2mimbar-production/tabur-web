CREATE TYPE "public"."award" AS ENUM('none', 'perak', 'emas');--> statement-breakpoint
CREATE TYPE "public"."review_status" AS ENUM('menunggu', 'diperiksa');--> statement-breakpoint
CREATE TYPE "public"."work_source" AS ENUM('kelas', 'mandiri');--> statement-breakpoint
CREATE TABLE "gardens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_id" uuid NOT NULL,
	"cols" integer NOT NULL,
	"rows" integer NOT NULL,
	"is_private" boolean DEFAULT false NOT NULL,
	"last_owner_visit_at" timestamp with time zone,
	"last_work_at" timestamp with time zone,
	"last_inactive_notice_at" timestamp with time zone,
	"last_full_notice_at" timestamp with time zone,
	CONSTRAINT "gardens_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "methods" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	"status" "seed_type_status" DEFAULT 'draf' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "methods_name_unique" UNIQUE("name")
);
--> statement-breakpoint
ALTER TABLE "works" DROP CONSTRAINT "works_enrollment_id_enrollments_id_fk";
--> statement-breakpoint
ALTER TABLE "works" ALTER COLUMN "enrollment_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "works" ALTER COLUMN "external_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "works" ADD COLUMN "source" "work_source" DEFAULT 'kelas' NOT NULL;--> statement-breakpoint
ALTER TABLE "works" ADD COLUMN "ayat_ref" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "works" ADD COLUMN "seed_type_id" uuid;--> statement-breakpoint
ALTER TABLE "works" ADD COLUMN "methods" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "works" ADD COLUMN "review_status" "review_status" DEFAULT 'menunggu' NOT NULL;--> statement-breakpoint
ALTER TABLE "works" ADD COLUMN "reviewed_by" uuid;--> statement-breakpoint
ALTER TABLE "works" ADD COLUMN "reviewed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "works" ADD COLUMN "award" "award" DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE "works" ADD COLUMN "plot_index" integer;--> statement-breakpoint
ALTER TABLE "gardens" ADD CONSTRAINT "gardens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "works" ADD CONSTRAINT "works_seed_type_id_seed_types_id_fk" FOREIGN KEY ("seed_type_id") REFERENCES "public"."seed_types"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "works" ADD CONSTRAINT "works_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "works" ADD CONSTRAINT "works_enrollment_id_enrollments_id_fk" FOREIGN KEY ("enrollment_id") REFERENCES "public"."enrollments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "works_user_plot_uq" ON "works" USING btree ("user_id","plot_index");--> statement-breakpoint
-- Pindahkan ayat & jenis benih dari tabel seeds lama ke works sebelum seeds dihapus.
UPDATE "works" w SET "ayat_ref" = s."ayat_ref", "seed_type_id" = s."seed_type_id", "review_status" = 'diperiksa' FROM "seeds" s WHERE w."seed_id" = s."id";--> statement-breakpoint
ALTER TABLE "works" DROP CONSTRAINT "works_seed_id_seeds_id_fk";--> statement-breakpoint
ALTER TABLE "works" DROP COLUMN "seed_id";--> statement-breakpoint
DROP TABLE "seeds" CASCADE;--> statement-breakpoint
DROP TYPE "public"."seed_stage";