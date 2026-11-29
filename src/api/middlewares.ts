import { defineMiddlewares } from "@medusajs/framework/http";
import { adminProductRoutesMiddlewares } from "./admin/products/middlewares";
import { storeCartRoutesMiddlewares } from "./store/carts/middlewares";
import { storeProductRoutesMiddlewares } from "./store/products/middlewares";

export default defineMiddlewares({
  routes: [
    ...adminProductRoutesMiddlewares,
    ...storeProductRoutesMiddlewares,
    ...storeCartRoutesMiddlewares,
  ],
});
