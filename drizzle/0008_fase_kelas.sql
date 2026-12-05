CREATE TYPE "public"."class_phase" AS ENUM('persiapan', 'perkenalan', 'materi', 'live', 'ide', 'menulis', 'kurasi', 'panen');--> statement-breakpoint
CREATE TABLE "class_phase_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"class_id" uuid NOT NULL,
	"from_phase" "class_phase" NOT NULL,
	"to_phase" "class_phase" NOT NULL,
	"backward" boolean DEFAULT false NOT NULL,
	"actor_id" uuid
);
--> statement-breakpoint
ALTER TABLE "classes" ADD COLUMN "phase" "class_phase" DEFAULT 'persiapan' NOT NULL;--> statement-breakpoint
ALTER TABLE "classes" ADD COLUMN "phase_started_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "class_phase_log" ADD CONSTRAINT "class_phase_log_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_phase_log" ADD CONSTRAINT "class_phase_log_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;