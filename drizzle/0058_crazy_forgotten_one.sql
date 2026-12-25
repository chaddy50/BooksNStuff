-- Recreating the type (rather than ALTER TYPE ... ADD VALUE) so the new
-- 'free' value is usable immediately, including by the backfill migration
-- that follows in the same drizzle-kit migrate batch — Postgres forbids using
-- a value added via ADD VALUE until that transaction commits, and drizzle-kit
-- runs every pending migration in one transaction.
ALTER TYPE "public"."purchase_status" RENAME TO "purchase_status_old";
CREATE TYPE "public"."purchase_status" AS ENUM('not_purchased', 'want_to_buy', 'purchased', 'free');
ALTER TABLE "media_items" ALTER COLUMN "purchase_status" DROP DEFAULT;
ALTER TABLE "media_items" ALTER COLUMN "purchase_status" TYPE "public"."purchase_status" USING "purchase_status"::text::"public"."purchase_status";
ALTER TABLE "media_items" ALTER COLUMN "purchase_status" SET DEFAULT 'not_purchased'::"public"."purchase_status";
DROP TYPE "public"."purchase_status_old";