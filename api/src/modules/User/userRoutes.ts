import { Router } from "express";
import { userController } from "./userController.js";
import { authMiddleware } from "../../middlewares/authMiddleware.js";
import { requireRole } from "../../middlewares/requireRole.js";

const userRoutes = Router();

userRoutes.use(authMiddleware);

userRoutes.post("/", requireRole("ADMIN"), userController.create);
userRoutes.get("/", requireRole("ADMIN"), userController.findAll);

export default userRoutes;
