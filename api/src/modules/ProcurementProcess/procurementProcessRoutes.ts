import { Router } from "express";
import { procurementProcessController } from "./procurementProcessController.js";
import { authMiddleware } from "../../middlewares/authMiddleware.js";
import { requireRole } from "../../middlewares/requireRole.js";
import { requireUpToDatePassword } from "../../middlewares/requireUpToDatePassword.js";

const procurementProcessRoutes = Router();

procurementProcessRoutes.use(authMiddleware);
procurementProcessRoutes.use(requireUpToDatePassword);

procurementProcessRoutes.post(
  "/",
  requireRole("EDITOR"),
  procurementProcessController.create,
);

procurementProcessRoutes.get(
  "/",
  requireRole("ADMIN", "EDITOR", "VIEWER"),
  procurementProcessController.findAll,
);

procurementProcessRoutes.get(
  "/:id",
  requireRole("ADMIN", "EDITOR", "VIEWER"),
  procurementProcessController.findById,
);

procurementProcessRoutes.put(
  "/:id",
  requireRole("EDITOR"),
  procurementProcessController.update,
);

export default procurementProcessRoutes;
