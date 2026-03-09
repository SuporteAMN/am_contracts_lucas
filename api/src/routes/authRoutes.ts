import { Router } from "express";
import { authController } from "../controllers/authController.js";
import { authMiddleware } from "../middlewares/authMiddleware.js";

const router = Router();

router.post("/login", authController.login);

router.get("/auth/profile", authMiddleware, authController.getProfile);

export default router;
