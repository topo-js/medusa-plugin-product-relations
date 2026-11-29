import type {
  MedusaResponse,
  MedusaStoreRequest,
} from "@medusajs/framework/http";
import { PRODUCT_RELATION_TYPES } from "../../../../../modules/product-relation/types";
import { listRelatedProducts, refetchStoreCart } from "../../helpers";
import type { GetStoreProductRelationsSchemaType } from "../../validators";

// GET /store/products/:id/relations: the product page's lists (cross sell, then
// upsell), each with its title, description and the products that can be bought.
// With cart_id, prices use the cart and its products are never suggested.
// A list with nothing to sell is left out: an empty array means "render nothing".
export const GET = async (
  req: MedusaStoreRequest<unknown, GetStoreProductRelationsSchemaType>,
  res: MedusaResponse,
) => {
  const { type, limit, cart_id } = req.validatedQuery;
  const cart = await refetchStoreCart(req, cart_id);

  const result = await listRelatedProducts(req, {
    product_ids: [req.params.id],
    types: type ? [type].flat() : PRODUCT_RELATION_TYPES,
    exclude_product_ids: cart?.product_ids,
    sales_channel_id: cart?.sales_channel_id,
    limit,
  });

  res.json({
    product_relation_lists: result
      .filter(({ products }) => products.length)
      .map(({ type, lists: [list], products }) => ({
        id: list.id,
        type,
        title: list.title ?? null,
        description: list.description ?? null,
        metadata: list.metadata ?? null,
        products,
      })),
  });
};
