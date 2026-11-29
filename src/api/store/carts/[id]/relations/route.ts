import type {
  MedusaResponse,
  MedusaStoreRequest,
} from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import {
  listRelatedProducts,
  refetchStoreCart,
} from "../../../products/helpers";
import type { GetStoreCartRelationsSchemaType } from "../../../products/validators";

// GET /store/carts/:id/relations: the cross sells (or ?type=upsell) of the cart's
// products, in cart order, without the products already in the cart. For the
// cart page and the panel shown after an add to cart.
export const GET = async (
  req: MedusaStoreRequest<unknown, GetStoreCartRelationsSchemaType>,
  res: MedusaResponse,
) => {
  const cart = await refetchStoreCart(req, req.params.id);

  if (!cart) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Cart with id: ${req.params.id} was not found`,
    );
  }

  const { type, limit } = req.validatedQuery;
  const [result] = await listRelatedProducts(req, {
    product_ids: cart.product_ids,
    types: [type],
    sales_channel_id: cart.sales_channel_id,
    limit,
  });

  res.json({ products: result?.products ?? [] });
};
