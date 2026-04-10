import { Router } from "express";
import { userController } from "./userController.js";
import { authMiddleware } from "../../middlewares/authMiddleware.js";
import { requireRole } from "../../middlewares/requireRole.js";
import { requireUpToDatePassword } from "../../middlewares/requireUpToDatePassword.js";

const userRoutes = Router();

userRoutes.use(authMiddleware);
userRoutes.use(requireUpToDatePassword);

userRoutes.post("/", requireRole("ADMIN"), userController.create);
userRoutes.get("/", requireRole("ADMIN"), userController.findAll);
userRoutes.patch("/:id", requireRole("ADMIN"), userController.update);
userRoutes.patch("/:id/password", requireRole("ADMIN"), userController.updatePassword);
userRoutes.post(
  "/:id/reissue-access",
  requireRole("ADMIN"),
  userController.reissueInitialAccess,
);
userRoutes.delete("/:id", requireRole("ADMIN"), userController.delete);

export default userRoutes;
