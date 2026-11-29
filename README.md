# @topo-js/medusa-plugin-product-relations

Cross-sells and upsells for [Medusa](https://medusajs.com) 2.23+: hand-picked, ordered product lists per product, edited on the admin product page and served by store routes that return products priced and shaped like core's `/store/products`.

- **Cross sell**: products that go with this one ("Complete your purchase").
- **Upsell**: step-up versions or better alternatives ("Upgrade your choice").

## Install

```bash
npm install @topo-js/medusa-plugin-product-relations
```

```ts
// medusa-config.ts
module.exports = defineConfig({
  // ...
  plugins: [
    { resolve: "@topo-js/medusa-plugin-product-relations", options: {} },
  ],
});
```

```bash
npx medusa db:migrate
```

## Data model

Module `productRelation`. Tables are prefixed with `topojs_` so they never clash with your own.

**`product_relation_list`** (`topojs_product_relation_list`): one per product and type, unique on `(product_id, type)`.

| Field         | Type                         | Notes                                         |
| ------------- | ---------------------------- | --------------------------------------------- |
| `id`          | `prlist_...`                 |                                               |
| `product_id`  | text                         | the product whose page shows the list         |
| `type`        | `cross_sell` \| `upsell`     |                                               |
| `title`       | text, nullable, translatable | null lets the storefront show its own default |
| `description` | text, nullable, translatable |                                               |
| `metadata`    | JSON, nullable               |                                               |
| `relations`   | `product_relation[]`         |                                               |

**`product_relation`** (`topojs_product_relation`): a product of a list.

| Field                | Type           | Notes                                               |
| -------------------- | -------------- | --------------------------------------------------- |
| `id`                 | `prel_...`     |                                                     |
| `related_product_id` | text           | `product_relation.product` through a read-only link |
| `related_variant_id` | text, nullable | set: only that variant is offered                   |
| `rank`               | number         | order in the list, from 0                           |
| `metadata`           | JSON, nullable |                                                     |

A deleted product loses its lists and leaves every other product's lists (subscriber on `product.deleted`).

## Store API

Both routes take the same query params as core's `GET /store/products/:id` (`fields`, `region_id`, `country_code`, `province`) and run the same middlewares, so products come with `calculated_price`, tax amounts and `inventory_quantity` exactly as there, and accept the same `fields` (for example `fields=*variants.calculated_price,+brand.title`). A signed-in customer gets their customer group prices.

A product is suggested only if it is published, sold in the publishable key's sales channel, has a price (when prices are requested), has stock or allows backorders, is not the product itself or already in the cart, and was not suggested earlier in the same response.

| Route                               | Query                                                                      | Response                     |
| ----------------------------------- | -------------------------------------------------------------------------- | ---------------------------- |
| `GET /store/products/:id/relations` | `type` (one or both, default both), `limit` (products in total), `cart_id` | `{ product_relation_lists }` |
| `GET /store/carts/:id/relations`    | `type` (default `cross_sell`), `limit`                                     | `{ products }`               |

`/store/products/:id/relations` is for the product page: cross sell then upsell, each with its `title` and `description` (in the request locale). A list with nothing to sell is left out, so an empty array means "render nothing". With `cart_id`, prices use the cart and its products are never suggested.

```json
{
  "product_relation_lists": [
    {
      "id": "prlist_...",
      "type": "cross_sell",
      "title": "Complete your purchase",
      "description": null,
      "metadata": null,
      "products": [{ "id": "prod_...", "title": "Serum", "variants": [...] }]
    }
  ]
}
```

`/store/carts/:id/relations` is for the cart page and the panel after an add to cart: the cross sells of the cart's products, in cart order, without the products already in it. An unknown or completed cart is a 404.

## Admin API

| Route                                | Description                                                                                                                                                        |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /admin/products/:id/relations`  | `{ product_relation_lists }`: the product's lists, each with its `relations` in order and their `product`                                                          |
| `POST /admin/products/:id/relations` | Saves one list: `{ type, title?, description?, metadata?, relations: [{ related_product_id, related_variant_id?, metadata? }], bidirectional?, additional_data? }` |

`POST` replaces the list's products (the array order is the rank); `title`, `description` and `metadata` left out keep their value, `null` or an empty text clears them. `bidirectional` (cross sell only) also adds this product to the end of each related product's cross sells, unless it is already there. It fails with a 400, writing nothing, on a product related to itself, a product listed twice, an unknown product or a variant of another product.

## Admin

On the product page (`product.details.after`), one section per list, **Cross sell** then **Upsell**, with the list's title (or "Storefront default"), description and products in order (draft products and variant-only relations are flagged). Each section's menu has:

- **Edit title and description**: a drawer with `Form` from `@medusajs/dashboard/components`, validated with Zod. The title and description are translatable in Settings > Translations.
- **Edit products**: a focus modal with the dashboard's product table (search, pagination, checkboxes) and the selected products beside it, reordered by dragging (mouse or keyboard). On cross sells, a switch also adds this product to the selected products' cross sells (`bidirectional`).

UI texts in English and Spanish (`src/admin/i18n`), keys under `topojsProductRelations.*`.

## Workflows

Exported from `@topo-js/medusa-plugin-product-relations/workflows`. Each step compensates on failure.

| Workflow                         | Hook                      | Hook input                                   |
| -------------------------------- | ------------------------- | -------------------------------------------- |
| `updateProductRelationsWorkflow` | `productRelationsUpdated` | `{ product_relation_list, additional_data }` |
| `deleteProductRelationsWorkflow` |                           |                                              |

## Extend

Add your own data the way Medusa extends products: validate [`additional_data`](https://docs.medusajs.com/learn/fundamentals/api-routes/additional-data) on `POST /admin/products/:id/relations` and save it in the [workflow hook](https://docs.medusajs.com/learn/fundamentals/workflows/workflow-hooks).

```ts
// src/api/middlewares.ts
import { defineMiddlewares } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";

export default defineMiddlewares({
  routes: [
    {
      matcher: "/admin/products/:id/relations",
      methods: ["POST"],
      additionalDataValidator: { campaign: z.string().optional() },
    },
  ],
});
```

```ts
// src/workflows/hooks/product-relations-updated.ts
import { updateProductRelationsWorkflow } from "@topo-js/medusa-plugin-product-relations/workflows";
import { StepResponse } from "@medusajs/framework/workflows-sdk";

updateProductRelationsWorkflow.hooks.productRelationsUpdated(
  async ({ product_relation_list, additional_data }, { container }) => {
    // e.g. save additional_data.campaign in a module of yours, linked to
    // product_relation_list.id, and return what the compensation needs.
    return new StepResponse(undefined, undefined);
  },
);
```

## Development

```bash
npm install
npm run build                    # medusa plugin:build, into .medusa/server
npm run lint
npm run typecheck
npm run test:integration:http    # needs Postgres, see below
npx medusa plugin:db:generate    # after changing a model
```

The integration tests boot a bare Medusa app (`integration-tests/app/medusa-config.ts`) that loads the plugin from its build, so run `npm run build` first. They create their own database with `DB_HOST`, `DB_PORT`, `DB_USERNAME` and `DB_PASSWORD` (default `postgres` on `localhost:5432`).

To try it in a Medusa app while developing, use `npx medusa plugin:publish` here and `npx medusa plugin:add @topo-js/medusa-plugin-product-relations` in the app, then `npm run dev` here to rebuild on change.

## Release

```bash
npm version minor        # or patch / major
git push --follow-tags   # the Release workflow publishes the tag to npm
```

The workflow publishes with npm [Trusted Publishing](https://docs.npmjs.com/trusted-publishers), no token: the package's settings on npmjs.com trust this repository and `release.yml`.

## License

MIT
