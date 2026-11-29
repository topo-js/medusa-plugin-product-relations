import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { deleteProductRelationsWorkflow } from "../workflows/delete-product-relations";

// A deleted product leaves no list behind and leaves every other product's lists.
export default async function productDeletedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  await deleteProductRelationsWorkflow(container).run({
    input: { product_ids: [data.id] },
  });
}

export const config: SubscriberConfig = {
  event: "product.deleted",
};
