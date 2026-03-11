import { Router } from "express";
import { contractPartyController } from "./contractPartyController.js";
import { authMiddleware } from "../../middlewares/authMiddleware.js";
import { requireRole } from "../../middlewares/requireRole.js";

// Atenção: as rotas para ContractParty são chamadas a partir de contractRoutes.ts, ou seja,
// começam com /contracts/:id/parties

const contractPartyRoutes = Router({ mergeParams: true });
// mergeParams permite acessar req.params.id (contractId)
// definido no router pai (/contracts/:id)

contractPartyRoutes.post(
  "/",
  authMiddleware,
  requireRole("EDITOR"),
  contractPartyController.create,
);

contractPartyRoutes.get(
  "/",
  authMiddleware,
  requireRole("ADMIN", "EDITOR", "VIEWER"),
  contractPartyController.findAllByContract,
);

contractPartyRoutes.delete(
  "/:partyId",
  authMiddleware,
  requireRole("EDITOR"),
  contractPartyController.delete,
);

export default contractPartyRoutes;
