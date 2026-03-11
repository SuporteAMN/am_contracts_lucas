import { Router } from "express";
import { contractController } from "./contractController.js";
import { authMiddleware } from "../../middlewares/authMiddleware.js";
import { requireRole } from "../../middlewares/requireRole.js";
import contractPartyRoutes from "../ContractParty/contractPartyRoutes.js";

const contractRoutes = Router();

contractRoutes.post(
  "/",
  authMiddleware,
  requireRole("EDITOR"),
  contractController.create,
);

contractRoutes.get(
  "/",
  authMiddleware,
  requireRole("ADMIN", "EDITOR", "VIEWER"),
  contractController.findAll,
);

contractRoutes.get(
  "/:id",
  authMiddleware,
  requireRole("ADMIN", "EDITOR", "VIEWER"),
  contractController.findById,
);

contractRoutes.put(
  "/:id",
  authMiddleware,
  requireRole("EDITOR"),
  contractController.update,
);

// Rotas para ContractParty, aninhadas dentro de Contract
contractRoutes.use("/:id/parties", contractPartyRoutes);

export default contractRoutes;
