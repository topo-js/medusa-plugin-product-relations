import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk";
import { PRODUCT_RELATION_MODULE } from "../../modules/product-relation";
import type ProductRelationModuleService from "../../modules/product-relation/service";
import type { UpsertProductRelationListInput } from "../types";

export const upsertProductRelationListStepId = "upsert-product-relation-list";

type RelationRow = {
  id: string;
  list_id: string;
  related_product_id: string;
  related_variant_id: string | null;
  rank: number;
  metadata: Record<string, unknown> | null;
};

type Compensation =
  | { created: true; list_id: string }
  | {
      created: false;
      list: {
        id: string;
        title: string | null;
        description: string | null;
        metadata: Record<string, unknown> | null;
      };
      previous: RelationRow[];
      created_relation_ids: string[];
    };

// A relation as the module service returns it.
type StoredRelation = {
  id: string;
  list_id: string;
  related_product_id: string;
  related_variant_id?: string | null;
  rank: number;
  metadata?: Record<string, unknown> | null;
};

const toRow = (r: StoredRelation): RelationRow => ({
  id: r.id,
  list_id: r.list_id,
  related_product_id: r.related_product_id,
  related_variant_id: r.related_variant_id ?? null,
  rank: r.rank,
  metadata: r.metadata ?? null,
});

// Creates the product's list of that type, or updates it, and replaces its
// products. Compensation puts the previous list back.
export const upsertProductRelationListStep = createStep(
  upsertProductRelationListStepId,
  async (input: UpsertProductRelationListInput, { container }) => {
    const service = container.resolve<ProductRelationModuleService>(
      PRODUCT_RELATION_MODULE,
    );

    const [existing] = await service.listProductRelationLists(
      { product_id: input.product_id, type: input.type },
      { relations: ["relations"] },
    );

    const fields = Object.fromEntries(
      (["title", "description", "metadata"] as const)
        .filter((key) => input[key] !== undefined)
        .map((key) => [key, input[key]]),
    );

    const list = existing
      ? Object.keys(fields).length
        ? await service.updateProductRelationLists({
            id: existing.id,
            ...fields,
          })
        : existing
      : await service.createProductRelationLists({
          product_id: input.product_id,
          type: input.type,
          ...fields,
        });

    const previous = (existing?.relations ?? []).map(toRow);

    if (previous.length) {
      await service.deleteProductRelations(previous.map((r) => r.id));
    }

    const created = input.relations.length
      ? await service.createProductRelations(
          input.relations.map((r, rank) => ({
            list_id: list.id,
            related_product_id: r.related_product_id,
            related_variant_id: r.related_variant_id ?? null,
            metadata: r.metadata ?? null,
            rank,
          })),
        )
      : [];

    const compensation: Compensation = existing
      ? {
          created: false,
          list: {
            id: existing.id,
            title: existing.title ?? null,
            description: existing.description ?? null,
            metadata: (existing.metadata as Record<string, unknown>) ?? null,
          },
          previous,
          created_relation_ids: created.map((r) => r.id),
        }
      : { created: true, list_id: list.id };

    const [result] = await service.listProductRelationLists(
      { id: list.id },
      { relations: ["relations"] },
    );

    return new StepResponse(result, compensation);
  },
  async (compensation, { container }) => {
    if (!compensation) {
      return;
    }

    const service = container.resolve<ProductRelationModuleService>(
      PRODUCT_RELATION_MODULE,
    );

    if (compensation.created) {
      const relations = await service.listProductRelations({
        list_id: compensation.list_id,
      });

      if (relations.length) {
        await service.deleteProductRelations(relations.map((r) => r.id));
      }

      await service.deleteProductRelationLists(compensation.list_id);

      return;
    }

    if (compensation.created_relation_ids.length) {
      await service.deleteProductRelations(compensation.created_relation_ids);
    }

    await service.updateProductRelationLists(compensation.list);

    if (compensation.previous.length) {
      await service.createProductRelations(compensation.previous);
    }
  },
);
