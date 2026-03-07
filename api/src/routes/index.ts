import { Router } from "express";
import userRoutes from "./userRoutes.js";
import authRoutes from "./authRoutes.js";
import { contractRoutes } from "./contractRoutes.js";

const router = Router();

router.use(userRoutes);
router.use(authRoutes);
router.use(contractRoutes);

export default router;
