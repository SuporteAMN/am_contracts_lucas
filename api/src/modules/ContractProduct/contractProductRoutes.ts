import { Router } from "express";

import { contractProductController } from "./contractProductController.js";
import { authMiddleware } from "../../middlewares/authMiddleware.js";
import { requireRole } from "../../middlewares/requireRole.js";
import { requireUpToDatePassword } from "../../middlewares/requireUpToDatePassword.js";

// Usamos mergeParams para acessar os parâmetros da rota pai (contractId)
// Isso permite que as rotas de ContractProduct acessem o :id do contrato
// As rotas de ContractProduct serão aninhadas dentro das rotas de Contract.

const contractProductRoutes = Router({ mergeParams: true });

contractProductRoutes.use(authMiddleware);
contractProductRoutes.use(requireUpToDatePassword);

contractProductRoutes.post(
  "/",
  requireRole("EDITOR"),
  contractProductController.create,
);

contractProductRoutes.get(
  "/",
  requireRole("ADMIN", "EDITOR", "VIEWER"),
  contractProductController.findByContractId,
);

contractProductRoutes.delete(
  "/:productId",
  requireRole("EDITOR"),
  contractProductController.delete,
);

export default contractProductRoutes;
