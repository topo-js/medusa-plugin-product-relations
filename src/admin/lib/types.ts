import type { ProductRelationType } from "../../modules/product-relation/types";

export {
  PRODUCT_RELATION_TYPES,
  type ProductRelationType,
} from "../../modules/product-relation/types";

// Same limits as the API (validators.ts).
export const PRODUCT_RELATION_LIST_TITLE_MAX = 80;
export const PRODUCT_RELATION_LIST_DESCRIPTION_MAX = 300;

export type RelatedProduct = {
  id: string;
  title: string;
  handle?: string;
  thumbnail: string | null;
  status: "draft" | "proposed" | "published" | "rejected";
};

export type ProductRelation = {
  id: string;
  related_product_id: string;
  related_variant_id: string | null;
  rank: number;
  metadata: Record<string, unknown> | null;
  // null when the product was deleted.
  product: RelatedProduct | null;
};

export type ProductRelationList = {
  id: string;
  product_id: string;
  type: ProductRelationType;
  title: string | null;
  description: string | null;
  metadata: Record<string, unknown> | null;
  relations: ProductRelation[];
};

export type ProductRelationListsResponse = {
  product_relation_lists: ProductRelationList[];
};

export type UpdateProductRelationsInput = {
  type: ProductRelationType;
  title?: string | null;
  description?: string | null;
  relations: {
    related_product_id: string;
    related_variant_id?: string | null;
    metadata?: Record<string, unknown> | null;
  }[];
  bidirectional?: boolean;
};

export type ProductListResponse = {
  products: RelatedProduct[];
  count: number;
  offset: number;
  limit: number;
};
