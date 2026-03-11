import type { Request, Response } from "express";
import {
  createPartnerSchema,
  listPartnersQuerySchema,
  partnerIdParamSchema,
} from "./partnerSchemas.js";
import { partnerService } from "./partnerService.js";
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
      const handled = handleServiceError(error, {}, 400);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async findAll(req: Request, res: Response) {
    try {
      const query = listPartnersQuerySchema.parse(req.query);
      const partners = await partnerService.listPartners(query);

      return res.status(200).json(partners);
    } catch (error) {
      const handled = handleServiceError(error, {}, 400);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async findById(req: Request, res: Response) {
    try {
      const { id } = partnerIdParamSchema.parse(req.params);
      const partner = await partnerService.getPartnerById(id);

      return res.status(200).json(partner);
    } catch (error) {
      const handled = handleServiceError(error, partnerErrorStatusMap, 400);
      return res.status(handled.statusCode).json(handled.body);
    }
  },
};
