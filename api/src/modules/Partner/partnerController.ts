import { Request, Response } from "express";
import { ZodError } from "zod";
import { partnerService } from "./partnerService.js";
import {
  createPartnerSchema,
  listPartnersQuerySchema,
  partnerIdParamSchema,
  updatePartnerSchema,
} from "./partnerSchemas.js";
import { formatZodError } from "../../utils/formatZodError.js";
import { handleServiceError } from "../../utils/handleServiceError.js";

const partnerErrorStatusMap = {
  "Partner not found": 404,
  "Partner CNPJ already exists": 409,
  "Partner name cannot be changed after contract linkage": 409,
  "Partner CNPJ cannot be changed after contract linkage": 409,
  "Partner type cannot be changed after contract linkage": 409,
};

export const partnerController = {
  async create(req: Request, res: Response) {
    try {
      const data = createPartnerSchema.parse(req.body);
      const actorUserId = (req as any).user.id;
      const partner = await partnerService.create(data, actorUserId);

      return res.status(201).json(partner);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const { statusCode, body } = handleServiceError(
        error,
        partnerErrorStatusMap,
        500,
      );
      return res.status(statusCode).json(body);
    }
  },

  async findAll(req: Request, res: Response) {
    try {
      const query = listPartnersQuerySchema.parse(req.query);
      const partners = await partnerService.list(query);

      return res.status(200).json(partners);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const { statusCode, body } = handleServiceError(
        error,
        partnerErrorStatusMap,
        500,
      );
      return res.status(statusCode).json(body);
    }
  },

  async findById(req: Request, res: Response) {
    try {
      const { id } = partnerIdParamSchema.parse(req.params);
      const partner = await partnerService.findById(id);

      return res.status(200).json(partner);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const { statusCode, body } = handleServiceError(
        error,
        partnerErrorStatusMap,
        500,
      );
      return res.status(statusCode).json(body);
    }
  },

  async update(req: Request, res: Response) {
    try {
      const { id } = partnerIdParamSchema.parse(req.params);
      const data = updatePartnerSchema.parse(req.body);
      const actorUserId = (req as any).user.id;

      const partner = await partnerService.update(id, data, actorUserId);

      return res.status(200).json(partner);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const { statusCode, body } = handleServiceError(
        error,
        partnerErrorStatusMap,
        500,
      );
      return res.status(statusCode).json(body);
    }
  },
};
