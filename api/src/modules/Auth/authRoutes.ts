import { Router } from "express";
import { authController } from "./authController.js";
import { authMiddleware } from "../../middlewares/authMiddleware.js";
import { authRateLimit } from "../../middlewares/authRateLimit.js";

const authRoutes = Router();

authRoutes.post("/login", authRateLimit, authController.login);
authRoutes.post("/request-password-reset", authRateLimit, authController.requestPasswordReset);
authRoutes.post("/reset-password", authRateLimit, authController.resetPassword);
authRoutes.post("/refresh", authRateLimit, authController.refresh);
authRoutes.post("/logout", authRateLimit, authController.logout);
// Password recovery must remain available even when business routes are blocked.
authRoutes.post(
  "/change-password",
  authRateLimit,
  authMiddleware,
  authController.changePassword,
);

authRoutes.get("/me", authMiddleware, authController.getProfile);
authRoutes.get("/profile", authMiddleware, authController.getProfile);

export default authRoutes;
