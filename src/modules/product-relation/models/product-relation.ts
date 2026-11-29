import { model } from "@medusajs/framework/utils";
import ProductRelationList from "./product-relation-list";

// A product of a list, in `rank` order. With `related_variant_id` it offers only
// that variant of the related product.
const ProductRelation = model
  .define(
    { name: "product_relation", tableName: "topojs_product_relation" },
    {
      id: model.id({ prefix: "prel" }).primaryKey(),
      related_product_id: model.text().index(),
      related_variant_id: model.text().nullable(),
      rank: model.number().default(0),
      metadata: model.json().nullable(),
      list: model.belongsTo(() => ProductRelationList, {
        mappedBy: "relations",
      }),
    },
  )
  .indexes([{ on: ["list_id", "rank"] }]);

export default ProductRelation;
