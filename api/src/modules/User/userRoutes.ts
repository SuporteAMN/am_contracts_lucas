import { Router } from "express";
import { userController } from "./userController.js";
import { authMiddleware } from "../../middlewares/authMiddleware.js";
import { requireRole } from "../../middlewares/requireRole.js";

const userRoutes = Router();

userRoutes.post(
  "/",
  authMiddleware,
  requireRole("ADMIN"),
  userController.create,
);

userRoutes.get(
  "/test",
  authMiddleware,
  requireRole("ADMIN"),
  userController.listUsers,
); // Rota de teste - remover depois.

export default userRoutes;
