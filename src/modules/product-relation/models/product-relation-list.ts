import { model } from "@medusajs/framework/utils";
import { PRODUCT_RELATION_TYPES } from "../types";
import ProductRelation from "./product-relation";

// One hand-picked list per product and type, shown as one admin card.
// `title` and `description` are translatable (Settings > Translations); without a
// title the storefront shows its own default.
const ProductRelationList = model
  .define(
    {
      name: "product_relation_list",
      tableName: "topojs_product_relation_list",
    },
    {
      id: model.id({ prefix: "prlist" }).primaryKey(),
      product_id: model.text(),
      type: model.enum([...PRODUCT_RELATION_TYPES]),
      title: model.text().translatable().nullable(),
      description: model.text().translatable().nullable(),
      metadata: model.json().nullable(),
      relations: model.hasMany(() => ProductRelation, { mappedBy: "list" }),
    },
  )
  .cascades({ delete: ["relations"] })
  .indexes([
    {
      on: ["product_id", "type"],
      unique: true,
      where: "deleted_at IS NULL",
    },
  ]);

export default ProductRelationList;
