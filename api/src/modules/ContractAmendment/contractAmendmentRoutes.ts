import { Router } from "express";
import { contractAmendmentController } from "./contractAmendmentController.js";
import { authMiddleware } from "../../middlewares/authMiddleware.js";
import { DOMAIN_OPERATOR_ROLES, requireRole } from "../../middlewares/requireRole.js";
import { requireUpToDatePassword } from "../../middlewares/requireUpToDatePassword.js";
import documentRoutes from "../Document/documentRoutes.js";

const contractAmendmentRoutes = Router({ mergeParams: true });

contractAmendmentRoutes.use(authMiddleware);
contractAmendmentRoutes.use(requireUpToDatePassword);

contractAmendmentRoutes.post(
  "/",
  requireRole(...DOMAIN_OPERATOR_ROLES),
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
  requireRole(...DOMAIN_OPERATOR_ROLES),
  contractAmendmentController.update,
);

contractAmendmentRoutes.use("/:amendmentId/documents", documentRoutes);

export default contractAmendmentRoutes;
