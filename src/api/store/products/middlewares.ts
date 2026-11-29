import {
  applyCrossModuleFilter,
  applyDefaultFilters,
  authenticate,
  clearFiltersByKey,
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
import { STORE_PRODUCT_RELATIONS_CLEARED_FILTERS } from "./helpers";
import { GetStoreProductRelationsSchema } from "./validators";

// The middlewares of core's GET /store/products/:id: a signed-in customer gets
// their group prices, products are published and sold in the key's channels.
export const storeProductRoutesMiddlewares: MiddlewareRoute[] = [
  {
    method: ["GET"],
    matcher: "/store/products/:id/relations",
    middlewares: [
      authenticate("customer", ["session", "bearer"], {
        allowUnauthenticated: true,
      }),
      validateAndTransformQuery(
        GetStoreProductRelationsSchema,
        retrieveProductQueryConfig,
      ),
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
