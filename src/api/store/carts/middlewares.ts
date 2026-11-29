import {
  applyCrossModuleFilter,
  applyDefaultFilters,
  authenticate,
  clearFiltersByKey,
  type MedusaNextFunction,
  type MedusaRequest,
  type MedusaResponse,
  type MiddlewareRoute,
  validateAndTransformQuery,
} from "@medusajs/framework/http";
import { ProductStatus } from "@medusajs/framework/utils";
import { retrieveProductQueryConfig } from "@medusajs/medusa/api/store/products/query-config";
import {
  filterByValidSalesChannels,
  normalizeDataForContext,
  setPricingContext,
  setTaxContext,
} from "@medusajs/medusa/api/utils/middlewares/index";
import { STORE_PRODUCT_RELATIONS_CLEARED_FILTERS } from "../products/helpers";
import { GetStoreCartRelationsSchema } from "../products/validators";

// Prices and taxes come from the cart, as with ?cart_id= on /store/products.
const setCartIdFromParams = (
  req: MedusaRequest,
  _res: MedusaResponse,
  next: MedusaNextFunction,
) => {
  req.filterableFields.cart_id = req.params.id;
  next();
};

export const storeCartRoutesMiddlewares: MiddlewareRoute[] = [
  {
    method: ["GET"],
    matcher: "/store/carts/:id/relations",
    middlewares: [
      authenticate("customer", ["session", "bearer"], {
        allowUnauthenticated: true,
      }),
      validateAndTransformQuery(
        GetStoreCartRelationsSchema,
        retrieveProductQueryConfig,
      ),
      setCartIdFromParams,
      filterByValidSalesChannels(),
      applyCrossModuleFilter({
        filterableField: "sales_channel_id",
        relationPath: "sales_channels.id",
      }),
      applyDefaultFilters({ status: ProductStatus.PUBLISHED }),
      normalizeDataForContext(),
      setPricingContext(),
      setTaxContext(),
      clearFiltersByKey(STORE_PRODUCT_RELATIONS_CLEARED_FILTERS),
    ],
  },
];
