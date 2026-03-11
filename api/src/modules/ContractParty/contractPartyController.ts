import { Request, Response } from "express";
import { ZodError } from "zod";
import { formatZodError } from "../../utils/formatZodError.js";
import { handleServiceError } from "../../utils/handleServiceError.js";
import { contractPartyService } from "./contractPartyService.js";
import {
  contractIdParamSchema,
  contractPartyParamsSchema,
  createContractPartySchema,
} from "./contractPartySchemas.js";

const contractPartyErrorStatusMap = {
  "Contract not found": 404,
  "Partner not found": 404,
  "Contract party not found": 404,
  "Contract party already exists": 409,
  "Primary contract party already exists": 409,
  "Contract must keep at least 2 parties": 409,
  "Role cannot be primary": 400,
};

export const contractPartyController = {
  async create(req: Request, res: Response) {
    try {
      const { id } = contractIdParamSchema.parse(req.params);
      const data = createContractPartySchema.parse(req.body);

      const contractParty = await contractPartyService.createContractParty(
        id,
        data,
      );

      return res.status(201).json(contractParty);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json(formatZodError(error));
      }

      const { statusCode, body } = handleServiceError(
        error,
        contractPartyErrorStatusMap,
        400,
      );

      return res.status(statusCode).json(body);
    }
  },

  async findAllByContract(req: Request, res: Response) {
    try {
      const { id } = contractIdParamSchema.parse(req.params);

      const contractParties =
        await contractPartyService.listContractParties(id);

      return res.status(200).json(contractParties);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json(formatZodError(error));
      }

      const { statusCode, body } = handleServiceError(
        error,
        contractPartyErrorStatusMap,
        400,
      );

      return res.status(statusCode).json(body);
    }
  },

  async delete(req: Request, res: Response) {
    try {
      const { id, partyId } = contractPartyParamsSchema.parse(req.params);

      const result = await contractPartyService.deleteContractParty(
        id,
        partyId,
      );

      return res.status(200).json(result);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json(formatZodError(error));
      }

      const { statusCode, body } = handleServiceError(
        error,
        contractPartyErrorStatusMap,
        400,
      );

      return res.status(statusCode).json(body);
    }
  },
};
