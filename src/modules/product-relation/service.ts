import { MedusaService } from "@medusajs/framework/utils";
import ProductRelation from "./models/product-relation";
import ProductRelationList from "./models/product-relation-list";

// Generated CRUD: listProductRelationLists, createProductRelationLists,
// listProductRelations, deleteProductRelations...
class ProductRelationModuleService extends MedusaService({
  ProductRelationList,
  ProductRelation,
}) {}

export default ProductRelationModuleService;
