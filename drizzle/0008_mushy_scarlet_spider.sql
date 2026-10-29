ALTER TABLE "cart" ADD CONSTRAINT "cart_user_id_users_uuid_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("uuid") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'cart_user_unique'
      AND conrelid = 'cart'::regclass
  ) THEN
    ALTER TABLE "cart" ADD CONSTRAINT "cart_user_unique" UNIQUE("user_id");
  END IF;
END $$;--> statement-breakpoint
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'cart_product_unique'
      AND conrelid = 'cart_items'::regclass
  ) THEN
    ALTER TABLE "cart_items" ADD CONSTRAINT "cart_product_unique" UNIQUE("cart_id","product_id");
  END IF;
END $$;
