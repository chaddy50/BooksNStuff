ALTER TABLE "series" ADD COLUMN "is_ongoing" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "series" DROP COLUMN "is_complete";