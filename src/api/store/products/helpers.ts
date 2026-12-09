import type { MedusaStoreRequest } from "@medusajs/framework/http";
import type { HttpTypes } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  getVariantAvailability,
  QueryContext,
} from "@medusajs/framework/utils";
import { wrapProductsWithTaxPrices } from "@medusajs/medusa/api/store/products/helpers";
import {
  prepareInventoryQuantityFields,
  wrapVariantsWithInventoryQuantityForSalesChannel,
} from "@medusajs/medusa/api/utils/middlewares/index";
import {
  PRODUCT_RELATION_TYPES,
  type ProductRelationType,
} from "../../../modules/product-relation/types";

export const STORE_PRODUCT_RELATIONS_CLEARED_FILTERS = [
  "region_id",
  "country_code",
  "province",
  "cart_id",
  "type",
  "limit",
];

export type StoreCart = {
  id: string;
  sales_channel_id: string | null;
  product_ids: string[];
};

// The cart's products and channel, or null when there is no such open cart.
export const refetchStoreCart = async (
  req: MedusaStoreRequest<unknown>,
  cartId: string | undefined,
): Promise<StoreCart | null> => {
  if (!cartId) {
    return null;
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const {
    data: [cart],
  } = await query.graph({
    entity: "cart",
    fields: ["id", "sales_channel_id", "completed_at", "items.product_id"],
    filters: { id: cartId },
  });

  if (!cart || cart.completed_at) {
    return null;
  }

  return {
    id: cart.id,
    sales_channel_id: cart.sales_channel_id ?? null,
    // Lines without a product (a surcharge) trigger and exclude nothing.
    product_ids: [
      ...new Set<string>(
        (cart.items ?? [])
          .map((item) => item?.product_id as string | null | undefined)
          .filter((id): id is string => !!id),
      ),
    ],
  };
};

export type ListRelatedProductsInput = {
  // The products whose lists are read, in this order.
  product_ids: string[];
  types: readonly ProductRelationType[];
  // Never suggested (the cart's products).
  exclude_product_ids?: string[];
  // The channel whose stock is checked; defaults to the publishable key's first.
  sales_channel_id?: string | null;
  limit?: number;
};

// A list as the store routes read it: its texts and products by rank.
export type StoreProductRelationList = {
  id: string;
  product_id: string;
  type: ProductRelationType;
  title: string | null;
  description: string | null;
  metadata: Record<string, unknown> | null;
  relations: {
    related_product_id: string;
    related_variant_id: string | null;
    rank: number;
  }[];
};

export type RelatedProductsResult = {
  type: ProductRelationType;
  lists: StoreProductRelationList[];
  // Core's StoreProduct, with the request's fields, prices and taxes.
  products: HttpTypes.StoreProduct[];
}[];

/**
 * The related products of `product_ids`, one entry per type in
 * PRODUCT_RELATION_TYPES order. A product is suggested only if it is published,
 * sold in the request's sales channel, has a price for the pricing context, has
 * stock (or allows backorders), is not one of `product_ids` or
 * `exclude_product_ids`, and was not suggested by an earlier entry.
 * Products have the fields, prices and taxes of core's /store/products.
 */
export const listRelatedProducts = async (
  req: MedusaStoreRequest<unknown>,
  input: ListRelatedProductsInput,
): Promise<RelatedProductsResult> => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const types = PRODUCT_RELATION_TYPES.filter((type) =>
    input.types.includes(type),
  );

  if (!input.product_ids.length || !types.length) {
    return [];
  }

  const { data: lists } = await query.graph(
    {
      entity: "product_relation_list",
      fields: [
        "id",
        "product_id",
        "type",
        "title",
        "description",
        "metadata",
        "relations.related_product_id",
        "relations.related_variant_id",
        "relations.rank",
      ],
      filters: { product_id: input.product_ids, type: [...types] },
    },
    { locale: req.locale },
  );

  // Lists in product_ids order, products by rank.
  const ordered: StoreProductRelationList[] = (
    lists as StoreProductRelationList[]
  )
    .sort(
      (a, b) =>
        input.product_ids.indexOf(a.product_id) -
        input.product_ids.indexOf(b.product_id),
    )
    .map((list) => ({
      ...list,
      relations: [...(list.relations ?? [])]
        .filter((r) => !!r)
        .sort((a, b) => a.rank - b.rank),
    }));

  const never = new Set([
    ...input.product_ids,
    ...(input.exclude_product_ids ?? []),
  ]);

  const ids = [
    ...new Set(
      ordered.flatMap((list) =>
        list.relations
          .map((r) => r.related_product_id)
          .filter((id) => !never.has(id)),
      ),
    ),
  ];

  const products = ids.length ? await fetchProducts(req, ids) : [];
  const byId = new Map(products.map((p) => [p.id, p]));
  const stock = await fetchStock(req, products, input.sales_channel_id);

  const purchasable = (variant: HttpTypes.StoreProductVariant) =>
    (!req.pricingContext ||
      variant.calculated_price?.calculated_amount != null) &&
    (!(variant.id in stock) || stock[variant.id] > 0);

  let left = input.limit ?? Infinity;
  const seen = new Set<string>();

  return types.map((type) => {
    const ofType = ordered.filter((list) => list.type === type);
    const picked: HttpTypes.StoreProduct[] = [];

    for (const r of ofType.flatMap((list) => list.relations)) {
      const product = byId.get(r.related_product_id);

      if (left <= 0 || !product || seen.has(product.id)) {
        continue;
      }

      // A relation to one variant offers only that variant.
      const variants = (product.variants ?? []).filter(
        (v) => !r.related_variant_id || v.id === r.related_variant_id,
      );

      if (!variants.some(purchasable)) {
        continue;
      }

      seen.add(product.id);
      picked.push({ ...product, variants });
      left--;
    }

    return { type, lists: ofType, products: picked };
  });
};

// Same query as core's GET /store/products: the request's fields, filters
// (published, sales channel), pricing and tax context.
const fetchProducts = async (
  req: MedusaStoreRequest<unknown>,
  ids: string[],
) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const { fields, withInventoryQuantity } = prepareInventoryQuantityFields(
    [
      ...new Set([
        ...req.queryConfig.fields,
        "id",
        "variants.id",
        "variants.manage_inventory",
        "variants.allow_backorder",
      ]),
    ],
    { relation: "variants" },
  );

  const context: Record<string, Record<string, unknown>> = {};

  if (req.pricingContext) {
    context.variants = {
      calculated_price: QueryContext(req.pricingContext),
    };
  }

  const { data: products } = await query.graph(
    {
      entity: "product",
      fields,
      filters: { ...req.filterableFields, id: ids },
      context,
    },
    { locale: req.locale },
  );

  if (withInventoryQuantity) {
    await wrapVariantsWithInventoryQuantityForSalesChannel(
      req,
      products.flatMap((product) => product.variants ?? []) as never,
    );
  }

  await wrapProductsWithTaxPrices(req as never, products as never);

  return products as unknown as HttpTypes.StoreProduct[];
};

// Available quantity of each managed variant without backorders.
const fetchStock = async (
  req: MedusaStoreRequest<unknown>,
  products: HttpTypes.StoreProduct[],
  salesChannelId?: string | null,
): Promise<Record<string, number>> => {
  const channel =
    salesChannelId ?? req.publishable_key_context?.sales_channel_ids?.[0];

  const managed = products.flatMap((p) =>
    (p.variants ?? [])
      .filter((v) => v.manage_inventory && !v.allow_backorder)
      .map((v) => v.id),
  );

  if (!channel || !managed.length) {
    return {};
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const availability = await getVariantAvailability(query, {
    variant_ids: managed,
    sales_channel_id: channel,
  });

  return Object.fromEntries(
    Object.entries(availability).map(([id, v]) => [id, v.availability ?? 0]),
  );
};
