import { Router } from "express";

import { auditLogController } from "./auditLogController.js";
import { authMiddleware } from "../../middlewares/authMiddleware.js";
import { requireRole } from "../../middlewares/requireRole.js";
import { requireUpToDatePassword } from "../../middlewares/requireUpToDatePassword.js";

const auditLogRoutes = Router();

auditLogRoutes.use(authMiddleware);
auditLogRoutes.use(requireUpToDatePassword);

auditLogRoutes.get("/", requireRole("ADMIN"), auditLogController.findAll);

export default auditLogRoutes;
