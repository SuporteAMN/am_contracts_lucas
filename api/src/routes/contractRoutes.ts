import { Router } from "express";
import { contractController } from "../controllers/contractController.js";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { requireRole } from "../middlewares/requireRole.js";

const contractRoutes = Router();

contractRoutes.post(
  "/",
  authMiddleware,
  requireRole("EDITOR"),
  contractController.create,
);

contractRoutes.get(
  "/",
  authMiddleware,
  requireRole("ADMIN", "EDITOR", "VIEWER"),
  contractController.findAll,
);

contractRoutes.get(
  "/:id",
  authMiddleware,
  requireRole("ADMIN", "EDITOR", "VIEWER"),
  contractController.findById,
);

contractRoutes.put(
  "/:id",
  authMiddleware,
  requireRole("EDITOR"),
  contractController.update,
);

contractRoutes.delete(
  "/:id",
  authMiddleware,
  requireRole("EDITOR"),
  contractController.delete,
);

export { contractRoutes };
