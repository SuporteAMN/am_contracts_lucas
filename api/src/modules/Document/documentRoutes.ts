import { Router } from "express";
import multer from "multer";
import { authMiddleware } from "../../middlewares/authMiddleware.js";
import { artifactRateLimit } from "../../middlewares/artifactRateLimit.js";
import { DOMAIN_OPERATOR_ROLES, requireRole } from "../../middlewares/requireRole.js";
import { requireUpToDatePassword } from "../../middlewares/requireUpToDatePassword.js";
import { documentController } from "./documentController.js";
import { documentUploadMiddleware } from "./documentUpload.js";

const documentRoutes = Router({ mergeParams: true });

function singleDocumentUpload(req: any, res: any, next: any) {
  documentUploadMiddleware.single("file")(req, res, (error) => {
    if (!error) {
      next();
      return;
    }

    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      res.status(400).json({
        message: "Document exceeds maximum allowed size",
      });
      return;
    }

    res.status(400).json({
      message: error.message || "Document upload could not be processed",
    });
  });
}

documentRoutes.use(authMiddleware);
documentRoutes.use(requireUpToDatePassword);

documentRoutes.post("/", requireRole(...DOMAIN_OPERATOR_ROLES), singleDocumentUpload, (req, res) => {
  if ("amendmentId" in req.params) {
    return documentController.createForAmendment(req, res);
  }

  return documentController.createForContract(req, res);
});

documentRoutes.get("/", requireRole("ADMIN", "EDITOR", "VIEWER"), (req, res) => {
  if ("amendmentId" in req.params) {
    return documentController.findAllByAmendment(req, res);
  }

  return documentController.findAllByContract(req, res);
});

documentRoutes.get("/:documentId", requireRole("ADMIN", "EDITOR", "VIEWER"), (req, res) => {
  if ("amendmentId" in req.params) {
    return documentController.findByIdForAmendment(req, res);
  }

  return documentController.findByIdForContract(req, res);
});

documentRoutes.get("/:documentId/file", requireRole("ADMIN", "EDITOR", "VIEWER"), (req, res) =>
  artifactRateLimit(req, res, () => {
    if ("amendmentId" in req.params) {
      return documentController.downloadForAmendment(req, res);
    }

    return documentController.downloadForContract(req, res);
  }),
);

documentRoutes.patch("/:documentId/archive", requireRole(...DOMAIN_OPERATOR_ROLES), (req, res) => {
  if ("amendmentId" in req.params) {
    return documentController.archiveForAmendment(req, res);
  }

  return documentController.archiveForContract(req, res);
});

documentRoutes.patch("/:documentId/delete", requireRole(...DOMAIN_OPERATOR_ROLES), (req, res) => {
  if ("amendmentId" in req.params) {
    return documentController.deleteForAmendment(req, res);
  }

  return documentController.deleteForContract(req, res);
});

documentRoutes.post("/:documentId/replace", requireRole(...DOMAIN_OPERATOR_ROLES), singleDocumentUpload, (req, res) => {
  if ("amendmentId" in req.params) {
    return documentController.replaceForAmendment(req, res);
  }

  return documentController.replaceForContract(req, res);
});

export default documentRoutes;
