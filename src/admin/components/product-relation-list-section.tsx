import {
  ActionMenu,
  NoRecords,
  SectionRow,
  Thumbnail,
} from "@medusajs/dashboard/components";
import type { AdminProduct } from "@medusajs/framework/types";
import { PencilSquare, Plus } from "@medusajs/icons";
import { Badge, Container, Heading, Text } from "@medusajs/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import type { ProductRelationList, ProductRelationType } from "../lib/types";
import { EditProductRelationListForm } from "./edit-product-relation-list-form";
import { EditProductRelationsForm } from "./edit-product-relations-form";

type Props = {
  product: AdminProduct;
  type: ProductRelationType;
  // undefined until the list is first saved.
  list?: ProductRelationList;
};

// One list of the product (cross sell or upsell): its title and description,
// and its products in order. Edited in a drawer and a focus modal.
export const ProductRelationListSection = ({ product, type, list }: Props) => {
  const { t } = useTranslation();
  const [editing, setEditing] = useState<"details" | "products" | null>(null);
  const relations = list?.relations ?? [];

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div>
          <Heading level="h2">
            {t(`topojsProductRelations.types.${type}.title`)}
          </Heading>
          <Text size="small" className="text-ui-fg-subtle">
            {t(`topojsProductRelations.types.${type}.subtitle`)}
          </Text>
        </div>
        <ActionMenu
          groups={[
            {
              actions: [
                {
                  label: t("topojsProductRelations.actions.editDetails"),
                  icon: <PencilSquare />,
                  onClick: () => setEditing("details"),
                },
                {
                  label: t("topojsProductRelations.actions.editProducts"),
                  icon: <Plus />,
                  onClick: () => setEditing("products"),
                },
              ],
            },
          ]}
        />
      </div>

      <SectionRow
        title={t("topojsProductRelations.fields.title")}
        value={
          list?.title ?? (
            <Text size="small" className="text-ui-fg-muted">
              {t("topojsProductRelations.fields.defaultTitle")}
            </Text>
          )
        }
      />
      <SectionRow
        title={t("topojsProductRelations.fields.description")}
        value={list?.description}
      />

      {relations.length ? (
        <ol className="divide-y">
          {relations.map((relation, index) => (
            <li
              key={relation.id}
              className="flex items-center gap-x-3 px-6 py-3"
            >
              <Text size="small" className="text-ui-fg-muted w-5 tabular-nums">
                {index + 1}
              </Text>
              <Thumbnail src={relation.product?.thumbnail} />
              {relation.product ? (
                <Link
                  to={`/products/${relation.product.id}`}
                  className="text-ui-fg-base txt-compact-small-plus min-w-0 flex-1 truncate hover:underline"
                >
                  {relation.product.title}
                </Link>
              ) : (
                <Text size="small" className="text-ui-fg-muted flex-1">
                  {t("topojsProductRelations.products.deleted")}
                </Text>
              )}
              {relation.related_variant_id && (
                <Badge size="2xsmall">
                  {t("topojsProductRelations.products.variantOnly")}
                </Badge>
              )}
              {relation.product && relation.product.status !== "published" && (
                <Badge size="2xsmall" color="orange">
                  {t(`products.productStatus.${relation.product.status}`)}
                </Badge>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <div className="py-6">
          <NoRecords
            title={t("topojsProductRelations.products.empty")}
            message={t("topojsProductRelations.products.emptyMessage")}
          />
        </div>
      )}

      <EditProductRelationListForm
        open={editing === "details"}
        onClose={() => setEditing(null)}
        productId={product.id}
        type={type}
        list={list}
      />
      <EditProductRelationsForm
        open={editing === "products"}
        onClose={() => setEditing(null)}
        productId={product.id}
        type={type}
        list={list}
      />
    </Container>
  );
};
