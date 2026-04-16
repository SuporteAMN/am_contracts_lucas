import { Router } from "express";
import userRoutes from "../modules/User/userRoutes.js";
import authRoutes from "../modules/Auth/authRoutes.js";
import contractRoutes from "../modules/Contract/contractRoutes.js";
import partnerRoutes from "../modules/Partner/partnerRoutes.js";
import productRoutes from "../modules/Product/productRoutes.js";
import procurementProcessRoutes from "../modules/ProcurementProcess/procurementProcessRoutes.js";
import auditLogRoutes from "../modules/AuditLog/auditLogRoutes.js";
import systemErrorLogRoutes from "../modules/SystemErrorLog/systemErrorLogRoutes.js";

const router = Router();

router.use("/users", userRoutes);
router.use("/auth", authRoutes);
router.use("/contracts", contractRoutes);
router.use("/partners", partnerRoutes);
router.use("/products", productRoutes);
router.use("/procurement-processes", procurementProcessRoutes);
router.use("/audit-logs", auditLogRoutes);
router.use("/system-error-logs", systemErrorLogRoutes);

export default router;
