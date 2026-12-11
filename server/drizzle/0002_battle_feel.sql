ALTER TABLE "battles" ADD COLUMN "hearts" integer DEFAULT 3 NOT NULL;--> statement-breakpoint
ALTER TABLE "battles" ADD COLUMN "max_hearts" integer DEFAULT 3 NOT NULL;--> statement-breakpoint
ALTER TABLE "battles" ADD COLUMN "mana" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "battles" ADD COLUMN "enraged" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "battles" ADD COLUMN "effects" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "battles" ADD COLUMN "question_shown_at" timestamp with time zone DEFAULT now() NOT NULL;