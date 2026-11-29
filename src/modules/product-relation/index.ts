import { Module } from "@medusajs/framework/utils";
import ProductRelationModuleService from "./service";

export const PRODUCT_RELATION_MODULE = "productRelation";

export default Module(PRODUCT_RELATION_MODULE, {
  service: ProductRelationModuleService,
});
