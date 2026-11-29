import { zodResolver } from "@hookform/resolvers/zod";
import { Form, KeyboundForm } from "@medusajs/dashboard/components";
import { Button, Drawer, Input, Textarea, toast } from "@medusajs/ui";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import * as zod from "zod";
import { useUpdateProductRelations } from "../lib/queries";
import {
  PRODUCT_RELATION_LIST_DESCRIPTION_MAX,
  PRODUCT_RELATION_LIST_TITLE_MAX,
  type ProductRelationList,
  type ProductRelationType,
} from "../lib/types";
import { toRelationInputs } from "./edit-product-relations-form";

export const schema = zod.object({
  title: zod.string().max(PRODUCT_RELATION_LIST_TITLE_MAX),
  description: zod.string().max(PRODUCT_RELATION_LIST_DESCRIPTION_MAX),
});

type Props = {
  open: boolean;
  onClose: () => void;
  productId: string;
  type: ProductRelationType;
  list?: ProductRelationList;
};

const toFormValues = (list?: ProductRelationList) => ({
  title: list?.title ?? "",
  description: list?.description ?? "",
});

// The list's title and description, in a drawer as Medusa's edit forms.
export const EditProductRelationListForm = ({
  open,
  onClose,
  productId,
  type,
  list,
}: Props) => {
  const { t } = useTranslation();
  const { mutateAsync, isPending } = useUpdateProductRelations(productId);

  const form = useForm<zod.infer<typeof schema>>({
    defaultValues: toFormValues(list),
    resolver: zodResolver(schema),
  });

  useEffect(() => {
    if (open) {
      form.reset(toFormValues(list));
    }
  }, [open, list, form]);

  const handleSubmit = form.handleSubmit(async (values) => {
    await mutateAsync(
      {
        type,
        title: values.title.trim() || null,
        description: values.description.trim() || null,
        relations: toRelationInputs(list?.relations ?? []),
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
  });

  return (
    <Drawer open={open} onOpenChange={(value) => !value && onClose()}>
      <Drawer.Content>
        <Form {...form}>
          <KeyboundForm
            onSubmit={handleSubmit}
            className="flex flex-1 flex-col overflow-hidden"
          >
            <Drawer.Header>
              <Drawer.Title>
                {t(`topojsProductRelations.types.${type}.title`)}
              </Drawer.Title>
            </Drawer.Header>
            <Drawer.Body className="flex flex-1 flex-col gap-y-8 overflow-y-auto">
              <Form.Field
                control={form.control}
                name="title"
                render={({ field }) => (
                  <Form.Item>
                    <Form.Label
                      optional
                      tooltip={t("topojsProductRelations.fields.titleHint")}
                    >
                      {t("topojsProductRelations.fields.title")}
                    </Form.Label>
                    <Form.Control>
                      <Input
                        {...field}
                        autoFocus
                        maxLength={PRODUCT_RELATION_LIST_TITLE_MAX}
                      />
                    </Form.Control>
                    <Form.ErrorMessage />
                  </Form.Item>
                )}
              />
              <Form.Field
                control={form.control}
                name="description"
                render={({ field }) => (
                  <Form.Item>
                    <Form.Label optional>
                      {t("topojsProductRelations.fields.description")}
                    </Form.Label>
                    <Form.Control>
                      <Textarea
                        {...field}
                        rows={3}
                        maxLength={PRODUCT_RELATION_LIST_DESCRIPTION_MAX}
                      />
                    </Form.Control>
                    <Form.ErrorMessage />
                  </Form.Item>
                )}
              />
            </Drawer.Body>
            <Drawer.Footer>
              <div className="flex items-center justify-end gap-x-2">
                <Drawer.Close asChild>
                  <Button size="small" variant="secondary">
                    {t("actions.cancel")}
                  </Button>
                </Drawer.Close>
                <Button size="small" type="submit" isLoading={isPending}>
                  {t("actions.save")}
                </Button>
              </div>
            </Drawer.Footer>
          </KeyboundForm>
        </Form>
      </Drawer.Content>
    </Drawer>
  );
};
