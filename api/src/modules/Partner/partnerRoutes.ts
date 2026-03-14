import { Router } from "express";
import { partnerController } from "./partnerController.js";
import { authMiddleware } from "../../middlewares/authMiddleware.js";
import { requireRole } from "../../middlewares/requireRole.js";
import { requireUpToDatePassword } from "../../middlewares/requireUpToDatePassword.js";

const partnerRoutes = Router();

partnerRoutes.use(authMiddleware);
partnerRoutes.use(requireUpToDatePassword);

partnerRoutes.post("/", requireRole("EDITOR"), partnerController.create);

partnerRoutes.get(
  "/",
  requireRole("ADMIN", "EDITOR", "VIEWER"),
  partnerController.findAll,
);

partnerRoutes.get(
  "/:id",
  requireRole("ADMIN", "EDITOR", "VIEWER"),
  partnerController.findById,
);

partnerRoutes.put("/:id", requireRole("EDITOR"), partnerController.update);

export default partnerRoutes;
