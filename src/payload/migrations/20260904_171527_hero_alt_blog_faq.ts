import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "blogs_faq" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"q" varchar NOT NULL,
  	"a" varchar NOT NULL
  );
  
  ALTER TABLE "tours" ADD COLUMN "hero_image_alt" varchar;
  ALTER TABLE "pages" ADD COLUMN "hero_image_alt" varchar;
  ALTER TABLE "blogs" ADD COLUMN "hero_image_alt" varchar;
  ALTER TABLE "blogs_faq" ADD CONSTRAINT "blogs_faq_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."blogs"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "blogs_faq_order_idx" ON "blogs_faq" USING btree ("_order");
  CREATE INDEX "blogs_faq_parent_id_idx" ON "blogs_faq" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "blogs_faq" CASCADE;
  ALTER TABLE "tours" DROP COLUMN "hero_image_alt";
  ALTER TABLE "pages" DROP COLUMN "hero_image_alt";
  ALTER TABLE "blogs" DROP COLUMN "hero_image_alt";`)
}
