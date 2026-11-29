import { defineLink } from "@medusajs/framework/utils";
import ProductModule from "@medusajs/medusa/product";
import ProductRelationModule from "../modules/product-relation";

// Read-only (no link table): Query hydrates the related product of a relation,
// query.graph({ entity: "product_relation", fields: ["product.*"] }).
export default defineLink(
  {
    linkable: ProductRelationModule.linkable.productRelation,
    field: "related_product_id",
  },
  ProductModule.linkable.product,
  { readOnly: true },
);
