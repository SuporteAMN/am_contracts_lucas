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
  "effectiveDate cannot be earlier than signatureDate": 400,
  "START_DATE adjust must receive an ISO date string": 400,
  "START_DATE adjust must receive a valid ISO date string": 400,
  "END_DATE adjust must receive an ISO date string": 400,
  "END_DATE adjust must receive a valid ISO date string": 400,
  "CURRENT_VALUE adjust must receive a finite number": 400,
  "STATUS adjust must receive a contract status": 400,
  "STATUS adjust must receive a valid contract status": 400,
  "AUTO_RENEWAL adjust must receive a boolean value": 400,
  "PAYMENT_TERMS adjust must receive a string": 400,
  "SCOPE_SUMMARY adjust must receive a string": 400,
  "TERMINATION_DATE adjust must receive an ISO date string": 400,
  "TERMINATION_DATE adjust must receive a valid ISO date string": 400,
  "Duplicated adjustType is not allowed: START_DATE": 400,
  "Duplicated adjustType is not allowed: END_DATE": 400,
  "Duplicated adjustType is not allowed: CURRENT_VALUE": 400,
  "Duplicated adjustType is not allowed: STATUS": 400,
  "Duplicated adjustType is not allowed: AUTO_RENEWAL": 400,
  "Duplicated adjustType is not allowed: PAYMENT_TERMS": 400,
  "Duplicated adjustType is not allowed: SCOPE_SUMMARY": 400,
  "Duplicated adjustType is not allowed: TERMINATION_DATE": 400,
};

export const contractAmendmentController = {
  async create(req: Request, res: Response) {
    try {
      const { id } = contractIdParamSchema.parse(req.params);
      const data = createContractAmendmentSchema.parse(req.body);
      const actorUserId = (req as any).user.id;
      const amendment = await contractAmendmentService.create(
        id,
        data,
        actorUserId,
      );

      return res.status(201).json(amendment);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Erro de validação",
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
          message: "Erro de validação",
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
          message: "Erro de validação",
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
      const actorUserId = (req as any).user.id;
      const amendment = await contractAmendmentService.update(
        id,
        amendmentId,
        data,
        actorUserId,
      );

      return res.status(200).json(amendment);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Erro de validação",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, contractAmendmentErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },
};
