import {
  createHook,
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import type { AdditionalData } from "@medusajs/framework/types";
import { addReverseProductRelationsStep } from "./steps/add-reverse-product-relations";
import { upsertProductRelationListStep } from "./steps/upsert-product-relation-list";
import { validateProductRelationsStep } from "./steps/validate-product-relations";
import type { UpsertProductRelationListInput } from "./types";

export type UpdateProductRelationsWorkflowInput =
  UpsertProductRelationListInput & {
    // cross_sell only: also adds this product to each related product's list.
    bidirectional?: boolean;
  } & AdditionalData;

export const updateProductRelationsWorkflowId = "update-product-relations";

// Saves one of a product's lists (one admin card): its title, description and
// products in order. Everything rolls back on failure.
export const updateProductRelationsWorkflow = createWorkflow(
  updateProductRelationsWorkflowId,
  (input: UpdateProductRelationsWorkflowInput) => {
    validateProductRelationsStep(input);

    const listInput = transform(
      input,
      ({ bidirectional: _b, additional_data: _a, ...list }) => list,
    );

    const productRelationList = upsertProductRelationListStep(listInput);

    when(
      "add-reverse-product-relations",
      input,
      ({ bidirectional, type }) => !!bidirectional && type === "cross_sell",
    ).then(() => {
      addReverseProductRelationsStep(
        transform(input, ({ product_id, type, relations }) => ({
          product_id,
          type,
          related_product_ids: relations.map((r) => r.related_product_id),
        })),
      );
    });

    const productRelationsUpdated = createHook("productRelationsUpdated", {
      product_relation_list: productRelationList,
      additional_data: input.additional_data,
    });

    return new WorkflowResponse(productRelationList, {
      hooks: [productRelationsUpdated],
    });
  },
);
