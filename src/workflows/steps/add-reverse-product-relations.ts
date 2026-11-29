import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk";
import { PRODUCT_RELATION_MODULE } from "../../modules/product-relation";
import type ProductRelationModuleService from "../../modules/product-relation/service";
import type { ProductRelationType } from "../../modules/product-relation/types";

export type AddReverseProductRelationsStepInput = {
  product_id: string;
  type: ProductRelationType;
  related_product_ids: string[];
};

export const addReverseProductRelationsStepId = "add-reverse-product-relations";

// Adds the product to the end of each related product's list of the same type,
// unless it is already there. Creates the list when a product has none.
export const addReverseProductRelationsStep = createStep(
  addReverseProductRelationsStepId,
  async (input: AddReverseProductRelationsStepInput, { container }) => {
    const service = container.resolve<ProductRelationModuleService>(
      PRODUCT_RELATION_MODULE,
    );

    const ids = [...new Set(input.related_product_ids)].filter(
      (id) => id !== input.product_id,
    );

    if (!ids.length) {
      return new StepResponse(undefined, { list_ids: [], relation_ids: [] });
    }

    const existing = await service.listProductRelationLists(
      { product_id: ids, type: input.type },
      { relations: ["relations"] },
    );

    const missing = ids.filter(
      (id) => !existing.some((list) => list.product_id === id),
    );

    const createdLists = missing.length
      ? await service.createProductRelationLists(
          missing.map((product_id) => ({ product_id, type: input.type })),
        )
      : [];

    const rows = [
      ...existing
        .filter(
          (list) =>
            !list.relations.some(
              (r) => r.related_product_id === input.product_id,
            ),
        )
        .map((list) => ({
          list_id: list.id,
          rank: Math.max(-1, ...list.relations.map((r) => r.rank)) + 1,
        })),
      ...createdLists.map((list) => ({ list_id: list.id, rank: 0 })),
    ].map((row) => ({ ...row, related_product_id: input.product_id }));

    const created = rows.length
      ? await service.createProductRelations(rows)
      : [];

    return new StepResponse(undefined, {
      list_ids: createdLists.map((list) => list.id),
      relation_ids: created.map((r) => r.id),
    });
  },
  async (compensation, { container }) => {
    if (!compensation) {
      return;
    }

    const service = container.resolve<ProductRelationModuleService>(
      PRODUCT_RELATION_MODULE,
    );

    if (compensation.relation_ids.length) {
      await service.deleteProductRelations(compensation.relation_ids);
    }

    if (compensation.list_ids.length) {
      await service.deleteProductRelationLists(compensation.list_ids);
    }
  },
);
