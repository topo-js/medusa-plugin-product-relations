import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk";
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";
import type { ProductRelationType } from "../../modules/product-relation/types";
import type { ProductRelationInput } from "../types";

export type ValidateProductRelationsStepInput = {
  product_id: string;
  type: ProductRelationType;
  relations: ProductRelationInput[];
  bidirectional?: boolean;
};

export const validateProductRelationsStepId = "validate-product-relations";

const invalid = (message: string) =>
  new MedusaError(MedusaError.Types.INVALID_DATA, message);

// Fails before anything is written: an unknown product, a product related to
// itself, the same product (and variant) twice, a variant of another product, or
// `bidirectional` on an upsell (the reverse of an upsell is not an upsell).
export const validateProductRelationsStep = createStep(
  validateProductRelationsStepId,
  async (input: ValidateProductRelationsStepInput, { container }) => {
    if (input.bidirectional && input.type !== "cross_sell") {
      throw invalid("bidirectional is only allowed for cross_sell");
    }

    const relatedIds = [
      ...new Set(input.relations.map((r) => r.related_product_id)),
    ];

    if (relatedIds.includes(input.product_id)) {
      throw invalid("A product cannot be related to itself");
    }

    const keys = input.relations.map(
      (r) => `${r.related_product_id}:${r.related_variant_id ?? ""}`,
    );

    if (new Set(keys).size !== keys.length) {
      throw invalid("The same product is listed twice");
    }

    const query = container.resolve(ContainerRegistrationKeys.QUERY);
    const { data: products } = await query.graph({
      entity: "product",
      fields: ["id", "variants.id"],
      filters: { id: [input.product_id, ...relatedIds] },
    });

    const variantsOf = new Map(
      products.map((p) => [p.id, (p.variants ?? []).map((v) => v?.id)]),
    );

    if (!variantsOf.has(input.product_id)) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Product with id: ${input.product_id} was not found`,
      );
    }

    for (const r of input.relations) {
      const variants = variantsOf.get(r.related_product_id);

      if (!variants) {
        throw invalid(`Product with id: ${r.related_product_id} was not found`);
      }

      if (r.related_variant_id && !variants.includes(r.related_variant_id)) {
        throw invalid(
          `Variant ${r.related_variant_id} is not a variant of product ${r.related_product_id}`,
        );
      }
    }

    return new StepResponse(undefined);
  },
);
