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
};

export const partnerController = {
  async create(req: Request, res: Response) {
    try {
      const data = createPartnerSchema.parse(req.body);
      const partner = await partnerService.createPartner(data);

      return res.status(201).json(partner);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json(formatZodError(error));
      }

      const { statusCode, body } = handleServiceError(error, {}, 400);
      return res.status(statusCode).json(body);
    }
  },

  async findAll(req: Request, res: Response) {
    try {
      const query = listPartnersQuerySchema.parse(req.query);
      const partners = await partnerService.listPartners(query);

      return res.status(200).json(partners);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json(formatZodError(error));
      }

      const { statusCode, body } = handleServiceError(error, {}, 400);
      return res.status(statusCode).json(body);
    }
  },

  async findById(req: Request, res: Response) {
    try {
      const { id } = partnerIdParamSchema.parse(req.params);
      const partner = await partnerService.getPartnerById(id);

      return res.status(200).json(partner);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json(formatZodError(error));
      }

      const { statusCode, body } = handleServiceError(
        error,
        partnerErrorStatusMap,
        400,
      );
      return res.status(statusCode).json(body);
    }
  },

  async update(req: Request, res: Response) {
    try {
      const { id } = partnerIdParamSchema.parse(req.params);
      const data = updatePartnerSchema.parse(req.body);

      const partner = await partnerService.updatePartner(id, data);

      return res.status(200).json(partner);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json(formatZodError(error));
      }

      const { statusCode, body } = handleServiceError(
        error,
        partnerErrorStatusMap,
        400,
      );
      return res.status(statusCode).json(body);
    }
  },
};
