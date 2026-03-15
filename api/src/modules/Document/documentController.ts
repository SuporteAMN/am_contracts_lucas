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
} from "./documentSchemas.js";

const documentErrorMap = {
  "Contract not found": 404,
  "Contract amendment not found": 404,
  "Document not found": 404,
  "Document type requires a contractAmendmentId": 400,
  "Document type cannot have a contractAmendmentId": 400,
  "Contract amendment already has an active main document": 409,
  "Document is already archived": 409,
  "Replaced documents cannot be archived": 409,
  "Document cannot be replaced": 409,
};

function getActorUserId(req: Request) {
  return (req as any).user.id as string;
}

export const documentController = {
  async createForContract(req: Request, res: Response) {
    try {
      const { id } = contractDocumentParamsSchema.parse(req.params);
      const data = createDocumentSchema.parse(req.body);
      const document = await documentService.create(
        id,
        data,
        getActorUserId(req),
      );

      return res.status(201).json(document);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, documentErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async createForAmendment(req: Request, res: Response) {
    try {
      const { id, amendmentId } = contractAmendmentDocumentParamsSchema.parse(
        req.params,
      );
      const data = createDocumentSchema.parse(req.body);
      const document = await documentService.create(
        id,
        data,
        getActorUserId(req),
        amendmentId,
      );

      return res.status(201).json(document);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, documentErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async findAllByContract(req: Request, res: Response) {
    try {
      const { id } = contractDocumentParamsSchema.parse(req.params);
      const documents = await documentService.listByContractId(id);

      return res.status(200).json(documents);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, documentErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async findAllByAmendment(req: Request, res: Response) {
    try {
      const { id, amendmentId } = contractAmendmentDocumentParamsSchema.parse(
        req.params,
      );
      const documents = await documentService.listByAmendmentId(id, amendmentId);

      return res.status(200).json(documents);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, documentErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async findByIdForContract(req: Request, res: Response) {
    try {
      const { id, documentId } = contractDocumentByIdParamsSchema.parse(
        req.params,
      );
      const document = await documentService.findById(id, documentId);

      return res.status(200).json(document);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, documentErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async findByIdForAmendment(req: Request, res: Response) {
    try {
      const { id, amendmentId, documentId } =
        contractAmendmentDocumentByIdParamsSchema.parse(req.params);
      const document = await documentService.findById(
        id,
        documentId,
        amendmentId,
      );

      return res.status(200).json(document);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, documentErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async archiveForContract(req: Request, res: Response) {
    try {
      const { id, documentId } = contractDocumentByIdParamsSchema.parse(
        req.params,
      );
      const document = await documentService.archive(
        id,
        documentId,
        getActorUserId(req),
      );

      return res.status(200).json(document);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, documentErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async archiveForAmendment(req: Request, res: Response) {
    try {
      const { id, amendmentId, documentId } =
        contractAmendmentDocumentByIdParamsSchema.parse(req.params);
      const document = await documentService.archive(
        id,
        documentId,
        getActorUserId(req),
        amendmentId,
      );

      return res.status(200).json(document);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, documentErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async deleteForContract(req: Request, res: Response) {
    try {
      const { id, documentId } = contractDocumentByIdParamsSchema.parse(
        req.params,
      );
      const document = await documentService.softDelete(
        id,
        documentId,
        getActorUserId(req),
      );

      return res.status(200).json(document);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, documentErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async deleteForAmendment(req: Request, res: Response) {
    try {
      const { id, amendmentId, documentId } =
        contractAmendmentDocumentByIdParamsSchema.parse(req.params);
      const document = await documentService.softDelete(
        id,
        documentId,
        getActorUserId(req),
        amendmentId,
      );

      return res.status(200).json(document);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, documentErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async replaceForContract(req: Request, res: Response) {
    try {
      const { id, documentId } = contractDocumentByIdParamsSchema.parse(
        req.params,
      );
      const data = replaceDocumentSchema.parse(req.body);
      const document = await documentService.replace(
        id,
        documentId,
        data,
        getActorUserId(req),
      );

      return res.status(201).json(document);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, documentErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async replaceForAmendment(req: Request, res: Response) {
    try {
      const { id, amendmentId, documentId } =
        contractAmendmentDocumentByIdParamsSchema.parse(req.params);
      const data = replaceDocumentSchema.parse(req.body);
      const document = await documentService.replace(
        id,
        documentId,
        data,
        getActorUserId(req),
        amendmentId,
      );

      return res.status(201).json(document);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, documentErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },
};
