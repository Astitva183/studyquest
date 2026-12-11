ALTER TABLE "cards" ADD COLUMN "visual_type" text;--> statement-breakpoint
ALTER TABLE "cards" ADD COLUMN "visual_query" text;--> statement-breakpoint
ALTER TABLE "cards" ADD COLUMN "svg" text;--> statement-breakpoint
ALTER TABLE "cards" ADD COLUMN "image" jsonb;--> statement-breakpoint
ALTER TABLE "cards" ADD COLUMN "image_checked_at" timestamp with time zone;