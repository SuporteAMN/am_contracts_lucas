import { Router } from "express";
import { contractController } from "./contractController.js";
import { authMiddleware } from "../../middlewares/authMiddleware.js";
import { artifactRateLimit } from "../../middlewares/artifactRateLimit.js";
import { DOMAIN_OPERATOR_ROLES, requireRole } from "../../middlewares/requireRole.js";
import { requireUpToDatePassword } from "../../middlewares/requireUpToDatePassword.js";
import contractPartyRoutes from "../ContractParty/contractPartyRoutes.js";
import contractProductRoutes from "../ContractProduct/contractProductRoutes.js";
import contractAmendmentRoutes from "../ContractAmendment/contractAmendmentRoutes.js";
import documentRoutes from "../Document/documentRoutes.js";
import contractEventRoutes from "../ContractEvent/contractEventRoutes.js";

const contractRoutes = Router();

contractRoutes.use(authMiddleware);
contractRoutes.use(requireUpToDatePassword);

contractRoutes.post("/", requireRole(...DOMAIN_OPERATOR_ROLES), contractController.create);

contractRoutes.get(
  "/",
  requireRole("ADMIN", "EDITOR", "VIEWER"),
  contractController.findAll,
);

contractRoutes.get(
  "/suggest-number",
  requireRole(...DOMAIN_OPERATOR_ROLES),
  contractController.suggestNumber,
);

contractRoutes.get(
  "/reports/expiring-workbook",
  requireRole("ADMIN", "EDITOR", "VIEWER"),
  artifactRateLimit,
  contractController.downloadExpiringWorkbook,
);

contractRoutes.get(
  "/:id",
  requireRole("ADMIN", "EDITOR", "VIEWER"),
  contractController.findById,
);

contractRoutes.put("/:id", requireRole(...DOMAIN_OPERATOR_ROLES), contractController.update);

// Rotas para ContractParty, aninhadas dentro de Contract
contractRoutes.use("/:id/parties", contractPartyRoutes);

// Rotas para ContractProduct, aninhadas dentro de Contract
contractRoutes.use("/:id/products", contractProductRoutes);

// Rotas para Document, aninhadas dentro de Contract
contractRoutes.use("/:id/documents", documentRoutes);

// Rotas para ContractAmendment, aninhadas dentro de Contract
contractRoutes.use("/:id/amendments", contractAmendmentRoutes);

// Rotas para ContractEvent, aninhadas dentro de Contract
contractRoutes.use("/:id/events", contractEventRoutes);

export default contractRoutes;
