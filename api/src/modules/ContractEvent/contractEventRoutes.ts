import { Router } from "express";
import { contractEventController } from "./contractEventController.js";
import { authMiddleware } from "../../middlewares/authMiddleware.js";
import { requireRole } from "../../middlewares/requireRole.js";
import { requireUpToDatePassword } from "../../middlewares/requireUpToDatePassword.js";

const contractEventRoutes = Router({ mergeParams: true });

contractEventRoutes.use(authMiddleware);
contractEventRoutes.use(requireUpToDatePassword);

contractEventRoutes.get(
  "/",
  requireRole("ADMIN", "EDITOR", "VIEWER"),
  contractEventController.findAll,
);

export default contractEventRoutes;
