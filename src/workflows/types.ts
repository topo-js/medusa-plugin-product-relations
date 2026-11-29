import type { ProductRelationType } from "../modules/product-relation/types";

export type ProductRelationInput = {
  related_product_id: string;
  related_variant_id?: string | null;
  metadata?: Record<string, unknown> | null;
};

export type UpsertProductRelationListInput = {
  product_id: string;
  type: ProductRelationType;
  // undefined keeps the current value, null clears it.
  title?: string | null;
  description?: string | null;
  metadata?: Record<string, unknown> | null;
  // Replaces the list's products; the array order is the rank.
  relations: ProductRelationInput[];
};
