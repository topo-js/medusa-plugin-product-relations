import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  KeyboundForm,
  ProductCell,
  ProductHeader,
  ProductStatusCell,
  ProductStatusHeader,
  Thumbnail,
} from "@medusajs/dashboard/components";
import { DotsSix, XMarkMini } from "@medusajs/icons";
import {
  Badge,
  Button,
  Checkbox,
  createDataTableColumnHelper,
  DataTable,
  type DataTablePaginationState,
  type DataTableRowSelectionState,
  FocusModal,
  Heading,
  IconButton,
  Label,
  Switch,
  Text,
  toast,
  useDataTable,
} from "@medusajs/ui";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useProducts, useUpdateProductRelations } from "../lib/queries";
import type {
  ProductRelation,
  ProductRelationList,
  ProductRelationType,
  RelatedProduct,
  UpdateProductRelationsInput,
} from "../lib/types";

const PAGE_SIZE = 20;

// A product in the selected list. related_variant_id and metadata of saved
// relations are kept as they are.
type Picked = {
  related_product_id: string;
  related_variant_id: string | null;
  metadata: Record<string, unknown> | null;
  product: RelatedProduct | null;
};

export const toRelationInputs = (
  rows: (Picked | ProductRelation)[],
): UpdateProductRelationsInput["relations"] =>
  rows.map((row) => ({
    related_product_id: row.related_product_id,
    related_variant_id: row.related_variant_id,
    metadata: row.metadata,
  }));

const toPicked = (list?: ProductRelationList): Picked[] =>
  (list?.relations ?? []).map(
    ({ related_product_id, related_variant_id, metadata, product }) => ({
      related_product_id,
      related_variant_id,
      metadata,
      product,
    }),
  );

const columnHelper = createDataTableColumnHelper<RelatedProduct>();

type Props = {
  open: boolean;
  onClose: () => void;
  productId: string;
  type: ProductRelationType;
  list?: ProductRelationList;
};

// "Edit products": pick products in the table (as in "Add products" on a
// collection) and drag the selected ones into order.
export const EditProductRelationsForm = ({
  open,
  onClose,
  productId,
  type,
  list,
}: Props) => {
  const { t } = useTranslation();
  const [picked, setPicked] = useState<Picked[]>(() => toPicked(list));
  const [bidirectional, setBidirectional] = useState(false);
  const [search, setSearch] = useState("");
  const [pagination, setPagination] = useState<DataTablePaginationState>({
    pageIndex: 0,
    pageSize: PAGE_SIZE,
  });

  useEffect(() => {
    if (open) {
      setPicked(toPicked(list));
      setBidirectional(false);
      setSearch("");
    }
  }, [open, list]);

  const { data, isLoading } = useProducts({
    q: search,
    limit: pagination.pageSize,
    offset: pagination.pageIndex * pagination.pageSize,
  });

  const { mutateAsync, isPending } = useUpdateProductRelations(productId);

  // The product itself is never offered: it cannot be related to itself.
  const rows = useMemo(
    () => (data?.products ?? []).filter((p) => p.id !== productId),
    [data, productId],
  );

  const rowCount = Math.max(
    0,
    (data?.count ?? 0) - ((data?.products.length ?? 0) - rows.length),
  );

  const selection = useMemo<DataTableRowSelectionState>(
    () =>
      Object.fromEntries(picked.map((row) => [row.related_product_id, true])),
    [picked],
  );

  // The table selects by product: checking adds it to the end of the list,
  // unchecking removes it (with any variant-only relation to it).
  const onRowSelectionChange = (next: DataTableRowSelectionState) => {
    setPicked((current) => [
      ...current.filter((row) => next[row.related_product_id]),
      ...Object.keys(next)
        .filter(
          (id) =>
            next[id] && !current.some((row) => row.related_product_id === id),
        )
        .map((id) => ({
          related_product_id: id,
          related_variant_id: null,
          metadata: null,
          product: rows.find((p) => p.id === id) ?? null,
        })),
    ]);
  };

  const columns = useMemo(
    () => [
      columnHelper.display({
        id: "select",
        header: ({ table }) => (
          <Checkbox
            checked={
              table.getIsSomePageRowsSelected()
                ? "indeterminate"
                : table.getIsAllPageRowsSelected()
            }
            onCheckedChange={(value) =>
              table.toggleAllPageRowsSelected(!!value)
            }
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={row.getIsSelected()}
            disabled={!row.getCanSelect()}
            onCheckedChange={(value) => row.toggleSelected(!!value)}
            onClick={(e) => e.stopPropagation()}
          />
        ),
      }),
      columnHelper.accessor("title", {
        header: () => <ProductHeader />,
        cell: ({ row }) => <ProductCell product={row.original as never} />,
      }),
      columnHelper.accessor("status", {
        header: () => <ProductStatusHeader />,
        cell: ({ row }) => <ProductStatusCell status={row.original.status} />,
      }),
    ],
    [],
  );

  const table = useDataTable({
    columns,
    data: rows,
    getRowId: (product) => product.id,
    rowCount,
    isLoading,
    search: { state: search, onSearchChange: setSearch },
    pagination: { state: pagination, onPaginationChange: setPagination },
    rowSelection: {
      state: selection,
      onRowSelectionChange,
    },
  });

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) {
      return;
    }

    setPicked((current) =>
      arrayMove(
        current,
        current.findIndex((row) => keyOf(row) === active.id),
        current.findIndex((row) => keyOf(row) === over.id),
      ),
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    await mutateAsync(
      {
        type,
        relations: toRelationInputs(picked),
        ...(type === "cross_sell" && bidirectional
          ? { bidirectional: true }
          : {}),
      },
      {
        onSuccess: () => {
          toast.success(
            t("topojsProductRelations.toast.saved", {
              type: t(`topojsProductRelations.types.${type}.title`),
            }),
          );
          onClose();
        },
        onError: (err) =>
          toast.error(
            t("topojsProductRelations.toast.saveFailed", {
              message: err.message,
            }),
          ),
      },
    );
  };

  return (
    <FocusModal open={open} onOpenChange={(value) => !value && onClose()}>
      <FocusModal.Content>
        <KeyboundForm
          onSubmit={handleSubmit}
          className="flex h-full flex-col overflow-hidden"
        >
          <FocusModal.Header>
            {/* The heading is in the body; the dialog keeps a title for screen readers. */}
            <FocusModal.Title asChild>
              <span className="sr-only">
                {t(`topojsProductRelations.types.${type}.title`)}
              </span>
            </FocusModal.Title>
          </FocusModal.Header>
          <FocusModal.Body className="flex size-full overflow-hidden">
            <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
              <DataTable instance={table}>
                <DataTable.Toolbar className="flex items-center justify-between gap-x-4">
                  <div>
                    <Heading>
                      {t(`topojsProductRelations.types.${type}.title`)}
                    </Heading>
                    <Text size="small" className="text-ui-fg-subtle">
                      {t(`topojsProductRelations.types.${type}.subtitle`)}
                    </Text>
                  </div>
                  <DataTable.Search
                    placeholder={t("general.search")}
                    autoFocus
                  />
                </DataTable.Toolbar>
                <DataTable.Table
                  emptyState={{
                    empty: {
                      heading: t("topojsProductRelations.products.noResults"),
                    },
                    filtered: {
                      heading: t("topojsProductRelations.products.noResults"),
                    },
                  }}
                />
                <DataTable.Pagination />
              </DataTable>
            </div>
            <aside className="bg-ui-bg-subtle flex w-full max-w-[400px] flex-col overflow-hidden border-l">
              <div className="border-b px-6 py-4">
                <Text size="small" weight="plus">
                  {t("topojsProductRelations.products.selected", {
                    count: picked.length,
                  })}
                </Text>
              </div>
              {picked.length ? (
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={onDragEnd}
                >
                  <SortableContext
                    items={picked.map(keyOf)}
                    strategy={verticalListSortingStrategy}
                  >
                    <ol className="flex flex-col gap-y-2 overflow-y-auto p-4">
                      {picked.map((row) => (
                        <SortableRelatedProduct
                          key={keyOf(row)}
                          row={row}
                          onRemove={() =>
                            setPicked((current) =>
                              current.filter((r) => keyOf(r) !== keyOf(row)),
                            )
                          }
                        />
                      ))}
                    </ol>
                  </SortableContext>
                </DndContext>
              ) : (
                <Text size="small" className="text-ui-fg-subtle px-6 py-4">
                  {t("topojsProductRelations.products.selectedEmpty")}
                </Text>
              )}
            </aside>
          </FocusModal.Body>
          <FocusModal.Footer>
            <div className="flex w-full items-center justify-between gap-x-4">
              {type === "cross_sell" ? (
                <div className="flex items-center gap-x-2">
                  <Switch
                    id="topojs-product-relations-bidirectional"
                    checked={bidirectional}
                    onCheckedChange={setBidirectional}
                  />
                  <Label
                    size="small"
                    htmlFor="topojs-product-relations-bidirectional"
                  >
                    {t("topojsProductRelations.products.bidirectional")}
                  </Label>
                </div>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-x-2">
                <FocusModal.Close asChild>
                  <Button size="small" variant="secondary">
                    {t("actions.cancel")}
                  </Button>
                </FocusModal.Close>
                <Button size="small" type="submit" isLoading={isPending}>
                  {t("actions.save")}
                </Button>
              </div>
            </div>
          </FocusModal.Footer>
        </KeyboundForm>
      </FocusModal.Content>
    </FocusModal>
  );
};

const keyOf = (row: Picked) =>
  `${row.related_product_id}:${row.related_variant_id ?? ""}`;

const SortableRelatedProduct = ({
  row,
  onRemove,
}: {
  row: Picked;
  onRemove: () => void;
}) => {
  const { t } = useTranslation();
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: keyOf(row) });

  const title =
    row.product?.title ?? t("topojsProductRelations.products.deleted");

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className="bg-ui-bg-base shadow-elevation-card-rest flex items-center gap-x-3 rounded-lg px-3 py-2"
    >
      <IconButton
        type="button"
        size="small"
        variant="transparent"
        className="cursor-grab touch-none"
        aria-label={t("topojsProductRelations.products.drag", { title })}
        {...attributes}
        {...listeners}
      >
        <DotsSix className="text-ui-fg-muted" />
      </IconButton>
      <Thumbnail src={row.product?.thumbnail} />
      <Text size="small" weight="plus" className="min-w-0 flex-1 truncate">
        {title}
      </Text>
      {row.related_variant_id && (
        <Badge size="2xsmall">
          {t("topojsProductRelations.products.variantOnly")}
        </Badge>
      )}
      <IconButton
        type="button"
        size="small"
        variant="transparent"
        aria-label={t("topojsProductRelations.products.remove", { title })}
        onClick={onRemove}
      >
        <XMarkMini className="text-ui-fg-muted" />
      </IconButton>
    </li>
  );
};
