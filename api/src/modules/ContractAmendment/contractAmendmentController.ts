import { Request, Response } from "express";
import { ZodError } from "zod";
import { contractAmendmentService } from "./contractAmendmentService.js";
import {
  contractAmendmentParamsSchema,
  contractIdParamSchema,
  createContractAmendmentSchema,
  updateContractAmendmentSchema,
} from "./contractAmendmentSchemas.js";
import { formatZodError } from "../../utils/formatZodError.js";
import { handleServiceError } from "../../utils/handleServiceError.js";

const contractAmendmentErrorMap = {
  "Contract not found": 404,
  "Contract amendment not found": 404,
  "Contract amendment number already exists": 409,
  "effectiveDate cannot be earlier than signedAt": 400,
};

export const contractAmendmentController = {
  async create(req: Request, res: Response) {
    try {
      const { id } = contractIdParamSchema.parse(req.params);
      const data = createContractAmendmentSchema.parse(req.body);
      const amendment = await contractAmendmentService.create(id, data);

      return res.status(201).json(amendment);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, contractAmendmentErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async findAll(req: Request, res: Response) {
    try {
      const { id } = contractIdParamSchema.parse(req.params);
      const amendments = await contractAmendmentService.listByContractId(id);

      return res.status(200).json(amendments);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, contractAmendmentErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async findById(req: Request, res: Response) {
    try {
      const { id, amendmentId } = contractAmendmentParamsSchema.parse(req.params);
      const amendment = await contractAmendmentService.findById(id, amendmentId);

      return res.status(200).json(amendment);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, contractAmendmentErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async update(req: Request, res: Response) {
    try {
      const { id, amendmentId } = contractAmendmentParamsSchema.parse(req.params);
      const data = updateContractAmendmentSchema.parse(req.body);
      const amendment = await contractAmendmentService.update(
        id,
        amendmentId,
        data,
      );

      return res.status(200).json(amendment);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, contractAmendmentErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },
};
