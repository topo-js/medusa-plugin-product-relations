import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { refetchProductRelationLists } from "../../helpers";
import type { PostAdminUpdateProductRelationsSchemaType } from "../../validators";
import { updateProductRelationsWorkflow } from "../../../../../workflows/update-product-relations";

// The product page widget: GET reads the product's cross sell and upsell lists,
// POST saves one of them (`type`), replacing its products.
export const GET = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) => {
  res.json({
    product_relation_lists: await refetchProductRelationLists(
      req.scope,
      req.params.id,
    ),
  });
};

export const POST = async (
  req: AuthenticatedMedusaRequest<PostAdminUpdateProductRelationsSchemaType>,
  res: MedusaResponse,
) => {
  await updateProductRelationsWorkflow(req.scope).run({
    input: { ...req.validatedBody, product_id: req.params.id },
  });

  res.json({
    product_relation_lists: await refetchProductRelationLists(
      req.scope,
      req.params.id,
    ),
  });
};
