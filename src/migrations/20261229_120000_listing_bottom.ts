import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// Product Listings "Below the products": Bottom content (rich text) and FAQs (question + answer).
// DDL from migration/schema-sql.mts (`product_listings`), cut to the new column and table, and
// idempotent: safe to re-run. Inline so the deployed app can run it from admin > Import website
// content > Apply database updates.
const DDL = `
CREATE TABLE IF NOT EXISTS "product_listings_faqs" (
	"_order" integer NOT NULL,
	"_parent_id" integer NOT NULL,
	"id" varchar PRIMARY KEY NOT NULL,
	"question" varchar NOT NULL,
	"answer" jsonb NOT NULL
);
ALTER TABLE "product_listings_faqs" ADD COLUMN IF NOT EXISTS "_order" integer;
ALTER TABLE "product_listings_faqs" ADD COLUMN IF NOT EXISTS "_parent_id" integer;
ALTER TABLE "product_listings_faqs" ADD COLUMN IF NOT EXISTS "id" varchar;
ALTER TABLE "product_listings_faqs" ADD COLUMN IF NOT EXISTS "question" varchar;
ALTER TABLE "product_listings_faqs" ADD COLUMN IF NOT EXISTS "answer" jsonb;
ALTER TABLE "product_listings" ADD COLUMN IF NOT EXISTS "bottom_content" jsonb;
DO $$ BEGIN
  ALTER TABLE "product_listings_faqs" ADD CONSTRAINT "product_listings_faqs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."product_listings"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object OR duplicate_table THEN null;
  WHEN others THEN RAISE NOTICE 'skipped (%): %', SQLERRM, 'ALTER TABLE "product_listings_faqs" ADD CONSTRAINT "product_listings_faqs_parent_id_fk" FOREIGN KEY ("_parent_id") REFER'; END $$;
CREATE INDEX IF NOT EXISTS "product_listings_faqs_order_idx" ON "product_listings_faqs" USING btree ("_order");
CREATE INDEX IF NOT EXISTS "product_listings_faqs_parent_id_idx" ON "product_listings_faqs" USING btree ("_parent_id");
`

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql.raw(DDL))
}

export async function down(_: MigrateDownArgs): Promise<void> {
  // Additive only: listings without the new content look as before.
}
