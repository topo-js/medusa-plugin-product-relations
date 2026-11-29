import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261129095450 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table if exists "topojs_product_relation_list" drop constraint if exists "topojs_product_relation_list_product_id_type_unique";`,
    );
    this.addSql(
      `create table if not exists "topojs_product_relation_list" ("id" text not null, "product_id" text not null, "type" text check ("type" in ('cross_sell', 'upsell')) not null, "title" text null, "description" text null, "metadata" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "topojs_product_relation_list_pkey" primary key ("id"));`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_topojs_product_relation_list_deleted_at" ON "topojs_product_relation_list" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_topojs_product_relation_list_product_id_type_unique" ON "topojs_product_relation_list" ("product_id", "type") WHERE deleted_at IS NULL;`,
    );

    this.addSql(
      `create table if not exists "topojs_product_relation" ("id" text not null, "related_product_id" text not null, "related_variant_id" text null, "rank" integer not null default 0, "metadata" jsonb null, "list_id" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "topojs_product_relation_pkey" primary key ("id"));`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_topojs_product_relation_related_product_id" ON "topojs_product_relation" ("related_product_id") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_topojs_product_relation_list_id" ON "topojs_product_relation" ("list_id") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_topojs_product_relation_deleted_at" ON "topojs_product_relation" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_topojs_product_relation_list_id_rank" ON "topojs_product_relation" ("list_id", "rank") WHERE deleted_at IS NULL;`,
    );

    this.addSql(
      `alter table if exists "topojs_product_relation" add constraint "topojs_product_relation_list_id_foreign" foreign key ("list_id") references "topojs_product_relation_list" ("id") on update cascade on delete cascade;`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(
      `alter table if exists "topojs_product_relation" drop constraint if exists "topojs_product_relation_list_id_foreign";`,
    );

    this.addSql(`drop table if exists "topojs_product_relation_list" cascade;`);

    this.addSql(`drop table if exists "topojs_product_relation" cascade;`);
  }
}
