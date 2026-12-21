CREATE TABLE "funnels" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"slug" text NOT NULL UNIQUE,
	"product_id" uuid NOT NULL,
	"data" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"request_key" uuid NOT NULL,
	"fingerprint" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"product_id" uuid NOT NULL,
	"product_name" text NOT NULL,
	"wilaya_name" text NOT NULL,
	"commune_name" text NOT NULL,
	"details" jsonb NOT NULL,
	"unit_price" integer NOT NULL,
	"fee" integer NOT NULL,
	"total" integer NOT NULL,
	"status" text DEFAULT 'new' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"slug" text NOT NULL UNIQUE,
	"data" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "store_settings" (
	"key" text PRIMARY KEY,
	"value" jsonb NOT NULL
);
--> statement-breakpoint
CREATE INDEX "funnel_product_idx" ON "funnels" ("product_id");--> statement-breakpoint
CREATE UNIQUE INDEX "order_request_key_idx" ON "orders" ("request_key");--> statement-breakpoint
CREATE INDEX "order_fingerprint_date_idx" ON "orders" ("fingerprint","created_at");--> statement-breakpoint
CREATE INDEX "order_created_idx" ON "orders" ("created_at");--> statement-breakpoint
ALTER TABLE "funnels" ADD CONSTRAINT "funnels_product_id_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE;