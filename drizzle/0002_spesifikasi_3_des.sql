ALTER TABLE "works" ADD COLUMN "assigned_mentor_id" uuid;--> statement-breakpoint
ALTER TABLE "works" ADD COLUMN "in_shared_queue" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "works" ADD COLUMN "assigned_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "works" ADD CONSTRAINT "works_assigned_mentor_id_users_id_fk" FOREIGN KEY ("assigned_mentor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Karya mandiri yang belum diperiksa: tugaskan ke mentor kelompok terakhir penulis.
UPDATE "works" w SET "assigned_mentor_id" = (
  SELECT g."mentor_id" FROM "enrollments" e JOIN "groups" g ON g."id" = e."group_id"
  WHERE e."user_id" = w."user_id" ORDER BY e."created_at" DESC LIMIT 1
), "assigned_at" = w."submitted_at" WHERE w."source" = 'mandiri' AND w."review_status" = 'menunggu';--> statement-breakpoint
ALTER TABLE "channels" DROP COLUMN "audience";--> statement-breakpoint
ALTER TABLE "enrollments" DROP COLUMN "classification";--> statement-breakpoint
DROP TYPE "public"."audience";--> statement-breakpoint
DROP TYPE "public"."classification";