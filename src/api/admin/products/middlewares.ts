import {
  type MiddlewareRoute,
  validateAndTransformBody,
} from "@medusajs/framework/http";
import { PostAdminUpdateProductRelationsSchema } from "./validators";

export const adminProductRoutesMiddlewares: MiddlewareRoute[] = [
  {
    method: ["POST"],
    matcher: "/admin/products/:id/relations",
    middlewares: [
      validateAndTransformBody(PostAdminUpdateProductRelationsSchema),
    ],
  },
];
