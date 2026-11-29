import { defineWidgetConfig } from "@medusajs/admin-sdk";
import type {
  AdminProduct,
  DetailWidgetProps,
} from "@medusajs/framework/types";
import { ProductRelationListSection } from "../components/product-relation-list-section";
import { useProductRelations } from "../lib/queries";
import { PRODUCT_RELATION_TYPES } from "../lib/types";

// One section per list type on the product page, cross sell then upsell (the
// order the store routes serve them in).
const ProductRelationsWidget = ({
  data: product,
}: DetailWidgetProps<AdminProduct>) => {
  const { data, isError, error } = useProductRelations(product.id);

  if (isError) {
    throw error;
  }

  if (!data) {
    return null;
  }

  return (
    <div className="flex flex-col gap-y-3">
      {PRODUCT_RELATION_TYPES.map((type) => (
        <ProductRelationListSection
          key={type}
          product={product}
          type={type}
          list={data.product_relation_lists.find((list) => list.type === type)}
        />
      ))}
    </div>
  );
};

export const config = defineWidgetConfig({
  zone: "product.details.after",
});

export default ProductRelationsWidget;
