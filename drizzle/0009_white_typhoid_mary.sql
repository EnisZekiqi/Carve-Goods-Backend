ALTER TABLE "products" ALTER COLUMN "category_id" SET DATA TYPE uuid USING CASE WHEN "category_id" IS NULL THEN NULL ELSE ('00000000-0000-0000-0000-' || lpad("category_id"::text, 12, '0'))::uuid END;--> statement-breakpoint
ALTER TABLE "products" ALTER COLUMN "category_id" SET DEFAULT gen_random_uuid();--> statement-breakpoint
ALTER TABLE "products" ALTER COLUMN "category_id" DROP NOT NULL;
