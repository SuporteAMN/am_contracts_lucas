import { Router } from "express";
import { partnerController } from "./partnerController.js";
import { authMiddleware } from "../../middlewares/authMiddleware.js";
import { requireRole } from "../../middlewares/requireRole.js";

const partnerRoutes = Router();

partnerRoutes.post(
  "/",
  authMiddleware,
  requireRole("EDITOR"),
  partnerController.create,
);

partnerRoutes.get(
  "/",
  authMiddleware,
  requireRole("ADMIN", "EDITOR", "VIEWER"),
  partnerController.findAll,
);

partnerRoutes.get(
  "/:id",
  authMiddleware,
  requireRole("ADMIN", "EDITOR", "VIEWER"),
  partnerController.findById,
);

partnerRoutes.put(
  "/:id",
  authMiddleware,
  requireRole("EDITOR"),
  partnerController.update,
);

export default partnerRoutes;
