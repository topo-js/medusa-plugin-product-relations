import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk";
import { PRODUCT_RELATION_MODULE } from "../../modules/product-relation";
import type ProductRelationModuleService from "../../modules/product-relation/service";

export type DeleteProductRelationsStepInput = { product_ids: string[] };

export const deleteProductRelationsStepId = "delete-product-relations";

const strip = <T extends Record<string, unknown>>(rows: T[]) =>
  rows.map(
    ({ created_at: _c, updated_at: _u, deleted_at: _d, list: _l, ...r }) => r,
  );

// Removes the products' own lists and every relation that points at them.
// Compensation creates them again with the same ids.
export const deleteProductRelationsStep = createStep(
  deleteProductRelationsStepId,
  async ({ product_ids }: DeleteProductRelationsStepInput, { container }) => {
    const service = container.resolve<ProductRelationModuleService>(
      PRODUCT_RELATION_MODULE,
    );

    if (!product_ids.length) {
      return new StepResponse(undefined, { lists: [], relations: [] });
    }

    const lists = await service.listProductRelationLists(
      { product_id: product_ids },
      { relations: ["relations"] },
    );

    const pointing = await service.listProductRelations({
      related_product_id: product_ids,
    });

    const relations = [
      ...new Map(
        [...lists.flatMap((list) => list.relations), ...pointing].map((r) => [
          r.id,
          r,
        ]),
      ).values(),
    ];

    if (relations.length) {
      await service.deleteProductRelations(relations.map((r) => r.id));
    }

    if (lists.length) {
      await service.deleteProductRelationLists(lists.map((list) => list.id));
    }

    return new StepResponse(undefined, {
      lists: strip(
        lists.map(({ relations: _r, ...list }) => list) as Record<
          string,
          unknown
        >[],
      ),
      relations: strip(relations as unknown as Record<string, unknown>[]),
    });
  },
  async (compensation, { container }) => {
    if (!compensation) {
      return;
    }

    const service = container.resolve<ProductRelationModuleService>(
      PRODUCT_RELATION_MODULE,
    );

    if (compensation.lists.length) {
      await service.createProductRelationLists(compensation.lists as never);
    }

    if (compensation.relations.length) {
      await service.createProductRelations(compensation.relations as never);
    }
  },
);
