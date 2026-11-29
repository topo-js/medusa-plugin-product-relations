import type { AdditionalData } from "@medusajs/framework/types";
import { z } from "@medusajs/framework/zod";
import { WithAdditionalData } from "@medusajs/medusa/api/utils/validators";
import { PRODUCT_RELATION_TYPES } from "../../../modules/product-relation/types";

export const PRODUCT_RELATION_LIST_TITLE_MAX = 80;
export const PRODUCT_RELATION_LIST_DESCRIPTION_MAX = 300;
export const PRODUCT_RELATIONS_MAX = 100;

// Empty text is saved as null.
const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => (value === undefined ? undefined : value || null));

export const UpdateProductRelationsSchema = z.object({
  type: z.enum(PRODUCT_RELATION_TYPES),
  title: text(PRODUCT_RELATION_LIST_TITLE_MAX),
  description: text(PRODUCT_RELATION_LIST_DESCRIPTION_MAX),
  metadata: z.record(z.string(), z.unknown()).nullish(),
  // Replaces the list; the array order is the rank.
  relations: z
    .array(
      z.object({
        related_product_id: z.string().min(1),
        related_variant_id: z.string().min(1).nullish(),
        metadata: z.record(z.string(), z.unknown()).nullish(),
      }),
    )
    .max(PRODUCT_RELATIONS_MAX),
  // cross_sell only: also adds this product to each related product's list.
  bidirectional: z.boolean().optional(),
});

// Accept `additional_data`, like core's POST /admin/products. Projects validate
// it with `additionalDataValidator` and read it in the `productRelationsUpdated` hook.
export const PostAdminUpdateProductRelationsSchema = WithAdditionalData(
  UpdateProductRelationsSchema,
);

export type PostAdminUpdateProductRelationsSchemaType = z.infer<
  typeof UpdateProductRelationsSchema
> &
  AdditionalData;
