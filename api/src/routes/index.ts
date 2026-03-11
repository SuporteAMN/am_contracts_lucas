import { Router } from "express";
import userRoutes from "../modules/User/userRoutes.js";
import authRoutes from "../modules/Auth/authRoutes.js";
import contractRoutes from "../modules/Contract/contractRoutes.js";
import partnerRoutes from "../modules/Partner/partnerRoutes.js";

const router = Router();

router.use("/users", userRoutes);
router.use("/auth", authRoutes);
router.use("/contracts", contractRoutes);
router.use("/partners", partnerRoutes);

export default router;
