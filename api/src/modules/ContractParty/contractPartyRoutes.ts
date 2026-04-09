import { Router } from "express";
import { contractPartyController } from "./contractPartyController.js";
import { authMiddleware } from "../../middlewares/authMiddleware.js";
import { DOMAIN_OPERATOR_ROLES, requireRole } from "../../middlewares/requireRole.js";
import { requireUpToDatePassword } from "../../middlewares/requireUpToDatePassword.js";

// Atenção: as rotas para ContractParty são chamadas a partir de contractRoutes.ts, ou seja,
// começam com /contracts/:id/parties

const contractPartyRoutes = Router({ mergeParams: true });
// mergeParams permite acessar req.params.id (contractId)
// definido no router pai (/contracts/:id)

contractPartyRoutes.use(authMiddleware);
contractPartyRoutes.use(requireUpToDatePassword);

contractPartyRoutes.post("/", requireRole(...DOMAIN_OPERATOR_ROLES), contractPartyController.create);

contractPartyRoutes.get(
  "/",
  requireRole("ADMIN", "EDITOR", "VIEWER"),
  contractPartyController.findAllByContract,
);

contractPartyRoutes.patch(
  "/:partyId",
  requireRole(...DOMAIN_OPERATOR_ROLES),
  contractPartyController.update,
);

contractPartyRoutes.delete(
  "/:partyId",
  requireRole(...DOMAIN_OPERATOR_ROLES),
  contractPartyController.delete,
);

export default contractPartyRoutes;
