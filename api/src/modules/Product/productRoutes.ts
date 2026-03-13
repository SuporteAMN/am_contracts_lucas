import { Router } from "express";

import { productController } from "./productController.js";
import { authMiddleware } from "../../middlewares/authMiddleware.js";
import { requireRole } from "../../middlewares/requireRole.js";

const productRoutes = Router();

productRoutes.use(authMiddleware);

productRoutes.post("/", requireRole("EDITOR"), productController.create);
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

export default productRoutes;
