import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { deleteProductRelationsStep } from "./steps/delete-product-relations";

export type DeleteProductRelationsWorkflowInput = { product_ids: string[] };

export const deleteProductRelationsWorkflowId = "delete-product-relations";

// Run on product.deleted: the products leave no list behind, and disappear from
// every other product's lists.
export const deleteProductRelationsWorkflow = createWorkflow(
  deleteProductRelationsWorkflowId,
  (input: DeleteProductRelationsWorkflowInput) => {
    deleteProductRelationsStep(input);

    return new WorkflowResponse(undefined);
  },
);
