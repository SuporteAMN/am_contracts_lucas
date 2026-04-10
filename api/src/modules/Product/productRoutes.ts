import { Router } from "express";

import { productController } from "./productController.js";
import { authMiddleware } from "../../middlewares/authMiddleware.js";
import { DOMAIN_OPERATOR_ROLES, requireRole } from "../../middlewares/requireRole.js";
import { requireUpToDatePassword } from "../../middlewares/requireUpToDatePassword.js";

const productRoutes = Router();

productRoutes.use(authMiddleware);
productRoutes.use(requireUpToDatePassword);

productRoutes.post("/", requireRole(...DOMAIN_OPERATOR_ROLES), productController.create);
productRoutes.get(
  "/",
  requireRole("ADMIN", "EDITOR", "VIEWER"),
  productController.findAll,
);
productRoutes.get(
  "/:id",
  requireRole("ADMIN", "EDITOR", "VIEWER"),
  productController.findById,
);
productRoutes.put("/:id", requireRole(...DOMAIN_OPERATOR_ROLES), productController.update);

export default productRoutes;
