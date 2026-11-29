import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { sdk } from "./sdk";
import type {
  ProductListResponse,
  ProductRelationListsResponse,
  UpdateProductRelationsInput,
} from "./types";

// Every query key starts with this, so one invalidation refreshes them all
// (bidirectional saves change other products' lists too).
const PRODUCT_RELATIONS = "topojs-product-relations";

export const useProductRelations = (productId: string) =>
  useQuery({
    queryKey: [PRODUCT_RELATIONS, "product", productId],
    queryFn: () =>
      sdk.client.fetch<ProductRelationListsResponse>(
        `/admin/products/${productId}/relations`,
      ),
  });

export const useUpdateProductRelations = (productId: string) => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (body: UpdateProductRelationsInput) =>
      sdk.client.fetch<ProductRelationListsResponse>(
        `/admin/products/${productId}/relations`,
        { method: "POST", body },
      ),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: [PRODUCT_RELATIONS] }),
  });
};

// Every product, to pick from in "Edit products".
export const useProducts = (query: {
  q?: string;
  limit: number;
  offset: number;
}) =>
  useQuery({
    queryKey: [PRODUCT_RELATIONS, "products", query],
    queryFn: () =>
      sdk.client.fetch<ProductListResponse>("/admin/products", {
        query: {
          ...query,
          q: query.q || undefined,
          fields: "id,title,handle,thumbnail,status",
        },
      }),
    placeholderData: keepPreviousData,
  });
