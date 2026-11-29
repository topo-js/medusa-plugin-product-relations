// cross_sell: products that go with this one. upsell: step-up versions or better
// alternatives. This order is the order everywhere: admin cards and store lists.
export const PRODUCT_RELATION_TYPES = ["cross_sell", "upsell"] as const;

export type ProductRelationType = (typeof PRODUCT_RELATION_TYPES)[number];
