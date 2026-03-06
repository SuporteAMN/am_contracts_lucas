import { Router } from "express";
import { userController } from "../controllers/userController.js";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { requireRole } from "../middlewares/requireRole.js";

const router = Router();

router.post("/users", userController.create);

router.get(
  "/users-test",
  authMiddleware,
  requireRole("ADMIN"),
  userController.listUsers,
); // Rota de teste - remover depois.

export default router;
