import { Router } from "express";
import { authMiddleware } from "../../middlewares/authMiddleware.js";
import { requireRole } from "../../middlewares/requireRole.js";
import { requireUpToDatePassword } from "../../middlewares/requireUpToDatePassword.js";
import { systemErrorLogController } from "./systemErrorLogController.js";

const systemErrorLogRoutes = Router();

systemErrorLogRoutes.use(authMiddleware);
systemErrorLogRoutes.use(requireUpToDatePassword);
systemErrorLogRoutes.use(requireRole("ADMIN"));

systemErrorLogRoutes.get("/", systemErrorLogController.findAll);
systemErrorLogRoutes.get("/:id", systemErrorLogController.findById);
systemErrorLogRoutes.patch("/:id/status", systemErrorLogController.updateStatus);

export default systemErrorLogRoutes;
