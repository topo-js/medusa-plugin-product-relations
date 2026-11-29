import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { PRODUCT_RELATION_TYPES } from "../../../modules/product-relation/types";
import { defaultAdminProductRelationListFields } from "./query-config";

// The product's lists in PRODUCT_RELATION_TYPES order, products by rank.
export const refetchProductRelationLists = async (
  scope: MedusaContainer,
  productId: string,
) => {
  const query = scope.resolve(ContainerRegistrationKeys.QUERY);
  const { data: lists } = await query.graph({
    entity: "product_relation_list",
    fields: defaultAdminProductRelationListFields,
    filters: { product_id: productId },
  });

  return lists
    .map((list) => ({
      ...list,
      relations: [...(list.relations ?? [])].sort(
        (a, b) => (a?.rank ?? 0) - (b?.rank ?? 0),
      ),
    }))
    .sort(
      (a, b) =>
        PRODUCT_RELATION_TYPES.indexOf(a.type) -
        PRODUCT_RELATION_TYPES.indexOf(b.type),
    );
};
