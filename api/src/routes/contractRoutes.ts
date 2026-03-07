import { Router } from "express";
import { contractController } from "../controllers/contractController.js";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { requireRole } from "../middlewares/requireRole.js";

const contractRoutes = Router();

/**
 * Criar contrato
 */
contractRoutes.post(
  "/contracts",
  authMiddleware,
  requireRole("EDITOR"),
  contractController.create,
);

/**
 * Listar contratos
 */
contractRoutes.get(
  "/contracts",
  authMiddleware,
  requireRole("ADMIN", "EDITOR", "VIEWER"),
  contractController.findAll,
);

/**
 * Buscar contrato por ID
 */
contractRoutes.get(
  "/contracts/:id",
  authMiddleware,
  requireRole("ADMIN", "EDITOR", "VIEWER"),
  contractController.findById,
);

export { contractRoutes };
