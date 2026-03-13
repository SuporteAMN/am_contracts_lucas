import { Router } from "express";
import { authController } from "./authController.js";
import { authMiddleware } from "../../middlewares/authMiddleware.js";

const authRoutes = Router();

authRoutes.post("/login", authController.login);
authRoutes.post("/refresh", authController.refresh);
authRoutes.post("/logout", authController.logout);

authRoutes.get("/me", authMiddleware, authController.getProfile);
authRoutes.get("/profile", authMiddleware, authController.getProfile);

export default authRoutes;
