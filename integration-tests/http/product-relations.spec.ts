import path from "path";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { Modules, ProductStatus } from "@medusajs/framework/utils";
import {
  createCartWorkflow,
  createProductsWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  deleteProductsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
} from "@medusajs/medusa/core-flows";
// Import the workflow file directly: the workflows index would load the link twice.
import { updateProductRelationsWorkflow } from "@topo-js/medusa-plugin-product-relations/workflows/update-product-relations";
import { createAdminHeaders } from "../helpers/auth";

jest.setTimeout(120 * 1000);

type Headers = { headers: Record<string, string> };

// What a project's hook would receive, see the plugin README.
const hookCalls: { listId: string; additional_data: unknown }[] = [];

updateProductRelationsWorkflow.hooks.productRelationsUpdated(
  ({ product_relation_list, additional_data }) => {
    hookCalls.push({ listId: product_relation_list.id, additional_data });
  },
);

medusaIntegrationTestRunner({
  cwd: path.join(__dirname, "../app"),
  env: {},
  testSuite: ({ api, getContainer }) => {
    describe("Product relations", () => {
      let admin: Headers;
      let store: Headers;
      let regionId: string;
      let salesChannelId: string;
      // main, a, b, c (published, priced, no inventory managed), draft, outOfStock.
      let p: Record<string, any>;

      const relations = (id: string) =>
        api.get(`/admin/products/${id}/relations`, admin);

      const save = (id: string, body: Record<string, unknown>) =>
        api.post(`/admin/products/${id}/relations`, body, admin);

      const ids = (products: { id: string }[]) => products.map((x) => x.id);

      beforeEach(async () => {
        const container = getContainer();
        admin = await createAdminHeaders(container);

        const {
          result: [region],
        } = await createRegionsWorkflow(container).run({
          input: { regions: [{ name: "Europe", currency_code: "eur" }] },
        });
        regionId = region.id;

        const {
          result: [channel],
        } = await createSalesChannelsWorkflow(container).run({
          input: { salesChannelsData: [{ name: "Web" }] },
        });
        salesChannelId = channel.id;

        const key = await container.resolve(Modules.API_KEY).createApiKeys({
          title: "test",
          type: "publishable",
          created_by: "test",
        });

        await linkSalesChannelsToApiKeyWorkflow(container).run({
          input: { id: key.id, add: [salesChannelId] },
        });

        store = { headers: { "x-publishable-api-key": key.token } };

        const product = (
          title: string,
          overrides: Record<string, unknown> = {},
          manageInventory = false,
        ) => ({
          title,
          status: ProductStatus.PUBLISHED,
          options: [{ title: "Size", values: ["S", "M"] }],
          sales_channels: [{ id: salesChannelId }],
          variants: ["S", "M"].map((size) => ({
            title: size,
            options: { Size: size },
            manage_inventory: manageInventory,
            prices: [{ amount: 10, currency_code: "eur" }],
          })),
          ...overrides,
        });

        const { result } = await createProductsWorkflow(container).run({
          input: {
            products: [
              product("Main"),
              product("A"),
              product("B"),
              product("C"),
              product("Draft", { status: ProductStatus.DRAFT }),
              product("Out of stock", {}, true),
            ],
          },
        });

        const [main, a, b, c, draft, outOfStock] = result;
        p = { main, a, b, c, draft, outOfStock };
      });

      it("saves a list in order with its title, and runs the hook", async () => {
        const res = await save(p.main.id, {
          type: "cross_sell",
          title: "Completa tu compra",
          description: "  ",
          relations: [
            { related_product_id: p.b.id },
            { related_product_id: p.a.id },
          ],
          additional_data: { source: "test" },
        });

        expect(res.status).toBe(200);

        const [list] = res.data.product_relation_lists;

        expect(list).toMatchObject({
          id: expect.stringMatching(/^prlist_/),
          product_id: p.main.id,
          type: "cross_sell",
          title: "Completa tu compra",
          description: null,
        });
        expect(list.relations.map((r) => r.product.title)).toEqual(["B", "A"]);
        expect(hookCalls.at(-1)).toEqual({
          listId: list.id,
          additional_data: { source: "test" },
        });

        // Saving again replaces the products and keeps the title when omitted.
        await save(p.main.id, {
          type: "cross_sell",
          relations: [{ related_product_id: p.c.id }],
        });

        await save(p.main.id, {
          type: "upsell",
          relations: [{ related_product_id: p.a.id }],
        });

        const { data } = await relations(p.main.id);

        expect(
          data.product_relation_lists.map((l) => [
            l.type,
            l.title,
            l.relations.map((r) => r.related_product_id),
          ]),
        ).toEqual([
          ["cross_sell", "Completa tu compra", [p.c.id]],
          ["upsell", null, [p.a.id]],
        ]);
      });

      it("rejects invalid lists without writing anything", async () => {
        const attempts = [
          { type: "cross_sell", relations: [{ related_product_id: p.main.id }] },
          {
            type: "cross_sell",
            relations: [
              { related_product_id: p.a.id },
              { related_product_id: p.a.id },
            ],
          },
          { type: "cross_sell", relations: [{ related_product_id: "prod_x" }] },
          {
            type: "cross_sell",
            relations: [
              {
                related_product_id: p.a.id,
                related_variant_id: p.b.variants[0].id,
              },
            ],
          },
          {
            type: "upsell",
            bidirectional: true,
            relations: [{ related_product_id: p.a.id }],
          },
          { type: "downsell", relations: [] },
        ];

        for (const body of attempts) {
          const res = await save(p.main.id, body).catch((e) => e.response);

          expect(res.status).toBe(400);
        }

        const { data } = await relations(p.main.id);

        expect(data.product_relation_lists).toEqual([]);
      });

      it("adds the reverse cross sells with bidirectional", async () => {
        await save(p.a.id, {
          type: "cross_sell",
          relations: [{ related_product_id: p.c.id }],
        });

        await save(p.main.id, {
          type: "cross_sell",
          bidirectional: true,
          relations: [
            { related_product_id: p.a.id },
            { related_product_id: p.b.id },
          ],
        });

        // Running it twice adds nothing twice.
        await save(p.main.id, {
          type: "cross_sell",
          bidirectional: true,
          relations: [{ related_product_id: p.a.id }],
        });

        const a = await relations(p.a.id);
        const b = await relations(p.b.id);

        expect(
          a.data.product_relation_lists[0].relations.map(
            (r) => r.related_product_id,
          ),
        ).toEqual([p.c.id, p.main.id]);
        expect(
          b.data.product_relation_lists[0].relations.map(
            (r) => r.related_product_id,
          ),
        ).toEqual([p.main.id]);
      });

      it("serves only products that can be bought, priced like /store/products", async () => {
        await save(p.main.id, {
          type: "cross_sell",
          title: "Goes with",
          relations: [
            { related_product_id: p.draft.id },
            { related_product_id: p.outOfStock.id },
            { related_product_id: p.a.id },
            {
              related_product_id: p.b.id,
              related_variant_id: p.b.variants[1].id,
            },
          ],
        });

        await save(p.main.id, {
          type: "upsell",
          relations: [
            // Already in the cross sells: not suggested twice.
            { related_product_id: p.a.id },
            { related_product_id: p.c.id },
          ],
        });

        const res = await api.get(
          `/store/products/${p.main.id}/relations?region_id=${regionId}&fields=*variants.calculated_price`,
          store,
        );

        expect(res.status).toBe(200);

        const [crossSell, upsell] = res.data.product_relation_lists;

        expect(crossSell).toMatchObject({ type: "cross_sell", title: "Goes with" });
        expect(ids(crossSell.products)).toEqual([p.a.id, p.b.id]);
        expect(ids(crossSell.products[1].variants)).toEqual([
          p.b.variants[1].id,
        ]);
        expect(
          crossSell.products[0].variants[0].calculated_price,
        ).toMatchObject({ calculated_amount: 10, currency_code: "eur" });

        expect(upsell.type).toBe("upsell");
        expect(ids(upsell.products)).toEqual([p.c.id]);

        const limited = await api.get(
          `/store/products/${p.main.id}/relations?region_id=${regionId}&type=upsell&limit=1`,
          store,
        );

        expect(limited.data.product_relation_lists).toHaveLength(1);
        expect(ids(limited.data.product_relation_lists[0].products)).toEqual([
          p.a.id,
        ]);
      });

      it("serves the cross sells of a cart without its products", async () => {
        await save(p.main.id, {
          type: "cross_sell",
          relations: [
            { related_product_id: p.a.id },
            { related_product_id: p.b.id },
          ],
        });

        await save(p.b.id, {
          type: "cross_sell",
          relations: [
            { related_product_id: p.main.id },
            { related_product_id: p.c.id },
          ],
        });

        const { result: cart } = await createCartWorkflow(getContainer()).run({
          input: {
            region_id: regionId,
            sales_channel_id: salesChannelId,
            currency_code: "eur",
            items: [
              { variant_id: p.main.variants[0].id, quantity: 1 },
              { variant_id: p.b.variants[0].id, quantity: 1 },
            ],
          },
        });

        const res = await api.get(`/store/carts/${cart.id}/relations`, store);

        expect(res.status).toBe(200);
        expect(ids(res.data.products)).toEqual([p.a.id, p.c.id]);

        // The product page with the cart never suggests what is in it.
        const page = await api.get(
          `/store/products/${p.main.id}/relations?cart_id=${cart.id}`,
          store,
        );

        expect(ids(page.data.product_relation_lists[0].products)).toEqual([
          p.a.id,
        ]);

        const missing = await api
          .get(`/store/carts/cart_missing/relations`, store)
          .catch((e) => e.response);

        expect(missing.status).toBe(404);
      });

      it("removes a deleted product's lists and the relations to it", async () => {
        await save(p.main.id, {
          type: "cross_sell",
          relations: [
            { related_product_id: p.a.id },
            { related_product_id: p.b.id },
          ],
        });

        await save(p.a.id, {
          type: "upsell",
          relations: [{ related_product_id: p.c.id }],
        });

        await deleteProductsWorkflow(getContainer()).run({
          input: { ids: [p.a.id] },
        });

        // product.deleted is handled by the subscriber.
        await new Promise((resolve) => setTimeout(resolve, 1000));

        const main = await relations(p.main.id);

        expect(
          main.data.product_relation_lists[0].relations.map(
            (r) => r.related_product_id,
          ),
        ).toEqual([p.b.id]);

        const a = await relations(p.a.id);

        expect(a.data.product_relation_lists).toEqual([]);
      });
    });
  },
});
