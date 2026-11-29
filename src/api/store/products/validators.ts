import { z } from "@medusajs/framework/zod";
import { StoreGetProductParams } from "@medusajs/medusa/api/store/products/validators";
import { PRODUCT_RELATION_TYPES } from "../../../modules/product-relation/types";

const relationType = z.enum(PRODUCT_RELATION_TYPES);

// Most products one response carries, across its lists. Missing: every product.
const limit = z.coerce.number().int().min(1).max(100).optional();

// Same params as core's GET /store/products/:id (fields, region_id, country_code,
// province, cart_id), so the products come priced and shaped like core's.
export const GetStoreProductRelationsSchema = StoreGetProductParams.merge(
  z.object({
    type: z.union([relationType, z.array(relationType)]).optional(),
    limit,
  }),
);

export const GetStoreCartRelationsSchema = StoreGetProductParams.omit({
  cart_id: true,
}).merge(
  z.object({
    type: relationType.default("cross_sell"),
    limit,
  }),
);

export type GetStoreProductRelationsSchemaType = z.infer<
  typeof GetStoreProductRelationsSchema
>;

export type GetStoreCartRelationsSchemaType = z.infer<
  typeof GetStoreCartRelationsSchema
>;
