import { Router } from "express";
import { contractAmendmentController } from "./contractAmendmentController.js";
import { authMiddleware } from "../../middlewares/authMiddleware.js";
import { requireRole } from "../../middlewares/requireRole.js";
import { requireUpToDatePassword } from "../../middlewares/requireUpToDatePassword.js";

const contractAmendmentRoutes = Router({ mergeParams: true });

contractAmendmentRoutes.use(authMiddleware);
contractAmendmentRoutes.use(requireUpToDatePassword);

contractAmendmentRoutes.post(
  "/",
  requireRole("EDITOR"),
  contractAmendmentController.create,
);

contractAmendmentRoutes.get(
  "/",
  requireRole("ADMIN", "EDITOR", "VIEWER"),
  contractAmendmentController.findAll,
);

contractAmendmentRoutes.get(
  "/:amendmentId",
  requireRole("ADMIN", "EDITOR", "VIEWER"),
  contractAmendmentController.findById,
);

contractAmendmentRoutes.put(
  "/:amendmentId",
  requireRole("EDITOR"),
  contractAmendmentController.update,
);

export default contractAmendmentRoutes;
