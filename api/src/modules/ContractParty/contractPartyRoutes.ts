import { Router } from "express";
import { contractPartyController } from "./contractPartyController.js";
import { authMiddleware } from "../../middlewares/authMiddleware.js";
import { requireRole } from "../../middlewares/requireRole.js";
import { requireUpToDatePassword } from "../../middlewares/requireUpToDatePassword.js";

// Atenção: as rotas para ContractParty são chamadas a partir de contractRoutes.ts, ou seja,
// começam com /contracts/:id/parties

const contractPartyRoutes = Router({ mergeParams: true });
// mergeParams permite acessar req.params.id (contractId)
// definido no router pai (/contracts/:id)

contractPartyRoutes.use(authMiddleware);
contractPartyRoutes.use(requireUpToDatePassword);

contractPartyRoutes.post("/", requireRole("EDITOR"), contractPartyController.create);

contractPartyRoutes.get(
  "/",
  requireRole("ADMIN", "EDITOR", "VIEWER"),
  contractPartyController.findAllByContract,
);

contractPartyRoutes.patch(
  "/:partyId",
  requireRole("EDITOR"),
  contractPartyController.update,
);

contractPartyRoutes.delete(
  "/:partyId",
  requireRole("EDITOR"),
  contractPartyController.delete,
);

export default contractPartyRoutes;
