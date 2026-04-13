import { Request, Response } from "express";
import { ZodError } from "zod";
import { formatZodError } from "../../utils/formatZodError.js";
import { handleServiceError } from "../../utils/handleServiceError.js";
import { documentService } from "./documentService.js";
import {
  contractAmendmentDocumentByIdParamsSchema,
  contractAmendmentDocumentParamsSchema,
  contractDocumentByIdParamsSchema,
  contractDocumentParamsSchema,
  createDocumentSchema,
  replaceDocumentSchema,
  uploadDocumentFormSchema,
} from "./documentSchemas.js";
import { sanitizeDownloadFileName } from "./documentUpload.js";

const documentErrorMap = {
  "Contract not found": 404,
  "Contract amendment not found": 404,
  "Document not found": 404,
  "Document type requires an amendmentId": 400,
  "Document type cannot have an amendmentId": 400,
  "Contract amendment already has an active main document": 409,
  "Document is already archived": 409,
  "Replaced documents cannot be archived": 409,
  "Document cannot be replaced": 409,
  "Document file is required": 400,
  "Unsupported document mime type": 400,
  "Document exceeds maximum allowed size": 400,
  "Invalid PDF file": 400,
};

function getActorUserId(req: Request) {
  return (req as any).user.id as string;
}

function parseCreatePayload(req: Request) {
  const formData = uploadDocumentFormSchema.parse(req.body);
  return createDocumentSchema.parse(formData);
}

function parseReplacePayload(req: Request) {
  const formData = uploadDocumentFormSchema.partial({ type: true }).parse(req.body);
  return replaceDocumentSchema.parse(formData);
}

function handleDocumentError(error: unknown, res: Response) {
  if (error instanceof ZodError) {
    return res.status(400).json({
      message: "Validation error",
      errors: formatZodError(error),
    });
  }

  const handled = handleServiceError(error, documentErrorMap, 500);

  if (handled.statusCode >= 500) {
    console.error("Document controller error", error);
  }

  return res.status(handled.statusCode).json(handled.body);
}

export const documentController = {
  async createForContract(req: Request, res: Response) {
    try {
      const { id } = contractDocumentParamsSchema.parse(req.params);
      const data = parseCreatePayload(req);
      const document = await documentService.create(
        id,
        data,
        req.file,
        getActorUserId(req),
      );

      return res.status(201).json(document);
    } catch (error) {
      return handleDocumentError(error, res);
    }
  },

  async createForAmendment(req: Request, res: Response) {
    try {
      const { id, amendmentId } = contractAmendmentDocumentParamsSchema.parse(req.params);
      const data = parseCreatePayload(req);
      const document = await documentService.create(
        id,
        data,
        req.file,
        getActorUserId(req),
        amendmentId,
      );

      return res.status(201).json(document);
    } catch (error) {
      return handleDocumentError(error, res);
    }
  },

  async findAllByContract(req: Request, res: Response) {
    try {
      const { id } = contractDocumentParamsSchema.parse(req.params);
      const documents = await documentService.listByContractId(id);
      return res.status(200).json(documents);
    } catch (error) {
      return handleDocumentError(error, res);
    }
  },

  async findAllByAmendment(req: Request, res: Response) {
    try {
      const { id, amendmentId } = contractAmendmentDocumentParamsSchema.parse(req.params);
      const documents = await documentService.listByAmendmentId(id, amendmentId);
      return res.status(200).json(documents);
    } catch (error) {
      return handleDocumentError(error, res);
    }
  },

  async findByIdForContract(req: Request, res: Response) {
    try {
      const { id, documentId } = contractDocumentByIdParamsSchema.parse(req.params);
      const document = await documentService.findById(id, documentId);
      return res.status(200).json(document);
    } catch (error) {
      return handleDocumentError(error, res);
    }
  },

  async findByIdForAmendment(req: Request, res: Response) {
    try {
      const { id, amendmentId, documentId } = contractAmendmentDocumentByIdParamsSchema.parse(req.params);
      const document = await documentService.findById(id, documentId, amendmentId);
      return res.status(200).json(document);
    } catch (error) {
      return handleDocumentError(error, res);
    }
  },

  async downloadForContract(req: Request, res: Response) {
    try {
      const { id, documentId } = contractDocumentByIdParamsSchema.parse(req.params);
      const payload = await documentService.getDownloadPayload(id, documentId);

      if (payload.redirectTo) {
        return res.redirect(payload.redirectTo);
      }

      res.setHeader("Content-Type", payload.contentType ?? payload.document.mimeType);
      res.setHeader(
        "Content-Disposition",
        `inline; filename="${sanitizeDownloadFileName(payload.document.originalFileName)}"; filename*=UTF-8''${encodeURIComponent(payload.document.originalFileName)}`,
      );

      if (payload.contentLength !== undefined) {
        res.setHeader("Content-Length", String(payload.contentLength));
      }

      if (!payload.stream) {
        throw new Error("Stored document stream is unavailable");
      }

      payload.stream.pipe(res);
    } catch (error) {
      return handleDocumentError(error, res);
    }
  },

  async downloadForAmendment(req: Request, res: Response) {
    try {
      const { id, amendmentId, documentId } = contractAmendmentDocumentByIdParamsSchema.parse(req.params);
      const payload = await documentService.getDownloadPayload(id, documentId, amendmentId);

      if (payload.redirectTo) {
        return res.redirect(payload.redirectTo);
      }

      res.setHeader("Content-Type", payload.contentType ?? payload.document.mimeType);
      res.setHeader(
        "Content-Disposition",
        `inline; filename="${sanitizeDownloadFileName(payload.document.originalFileName)}"; filename*=UTF-8''${encodeURIComponent(payload.document.originalFileName)}`,
      );

      if (payload.contentLength !== undefined) {
        res.setHeader("Content-Length", String(payload.contentLength));
      }

      if (!payload.stream) {
        throw new Error("Stored document stream is unavailable");
      }

      payload.stream.pipe(res);
    } catch (error) {
      return handleDocumentError(error, res);
    }
  },

  async archiveForContract(req: Request, res: Response) {
    try {
      const { id, documentId } = contractDocumentByIdParamsSchema.parse(req.params);
      const document = await documentService.archive(id, documentId, getActorUserId(req));
      return res.status(200).json(document);
    } catch (error) {
      return handleDocumentError(error, res);
    }
  },

  async archiveForAmendment(req: Request, res: Response) {
    try {
      const { id, amendmentId, documentId } = contractAmendmentDocumentByIdParamsSchema.parse(req.params);
      const document = await documentService.archive(
        id,
        documentId,
        getActorUserId(req),
        amendmentId,
      );
      return res.status(200).json(document);
    } catch (error) {
      return handleDocumentError(error, res);
    }
  },

  async deleteForContract(req: Request, res: Response) {
    try {
      const { id, documentId } = contractDocumentByIdParamsSchema.parse(req.params);
      const document = await documentService.softDelete(id, documentId, getActorUserId(req));
      return res.status(200).json(document);
    } catch (error) {
      return handleDocumentError(error, res);
    }
  },

  async deleteForAmendment(req: Request, res: Response) {
    try {
      const { id, amendmentId, documentId } = contractAmendmentDocumentByIdParamsSchema.parse(req.params);
      const document = await documentService.softDelete(
        id,
        documentId,
        getActorUserId(req),
        amendmentId,
      );
      return res.status(200).json(document);
    } catch (error) {
      return handleDocumentError(error, res);
    }
  },

  async replaceForContract(req: Request, res: Response) {
    try {
      const { id, documentId } = contractDocumentByIdParamsSchema.parse(req.params);
      const data = parseReplacePayload(req);
      const document = await documentService.replace(
        id,
        documentId,
        data,
        req.file,
        getActorUserId(req),
      );
      return res.status(201).json(document);
    } catch (error) {
      return handleDocumentError(error, res);
    }
  },

  async replaceForAmendment(req: Request, res: Response) {
    try {
      const { id, amendmentId, documentId } = contractAmendmentDocumentByIdParamsSchema.parse(req.params);
      const data = parseReplacePayload(req);
      const document = await documentService.replace(
        id,
        documentId,
        data,
        req.file,
        getActorUserId(req),
        amendmentId,
      );
      return res.status(201).json(document);
    } catch (error) {
      return handleDocumentError(error, res);
    }
  },
};
