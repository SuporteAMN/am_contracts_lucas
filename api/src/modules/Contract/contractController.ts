import { Request, Response } from "express";
import { ZodError } from "zod";

import { contractService } from "./contractService.js";
import {
  contractIdParamSchema,
  createContractSchema,
  updateContractSchema,
} from "./contractSchemas.js";
import { formatZodError } from "../../utils/formatZodError.js";
import { handleServiceError } from "../../utils/handleServiceError.js";

const contractErrorMap = {
  "Contract not found": 404,
  "Contract number already exists": 409,
  "Contract number cannot be changed after creation": 409,
  "Parent contract not found": 404,
  "Parent contract must be a principal contract": 400,
  "Procurement process not found": 404,
  "Contracts cannot be linked to cancelled procurement processes": 400,
  "startDate cannot be greater than endDate": 400,
  "Linked contracts must have a parentContractId": 400,
  "Principal contracts cannot have a parentContractId": 400,
  "Contract cannot be its own parent": 400,
  "terminatedAt cannot be earlier than startDate": 400,
  "statusReason is required for RESCINDIDO or ANULADO": 400,
};

export const contractController = {
  async create(req: Request, res: Response) {
    try {
      const parsedBody = createContractSchema.parse(req.body);
      const actorUserId = (req as any).user.id;

      const contract = await contractService.create({
        contractNumber: parsedBody.contractNumber,
        title: parsedBody.title,
        contractType: parsedBody.contractType,
        startDate: new Date(parsedBody.startDate),
        endDate: new Date(parsedBody.endDate),
        ...(parsedBody.description !== undefined && {
          description: parsedBody.description,
        }),
        ...(parsedBody.status !== undefined && {
          status: parsedBody.status,
        }),
        ...(parsedBody.statusReason !== undefined && {
          statusReason: parsedBody.statusReason,
        }),
        ...(parsedBody.terminatedAt !== undefined && {
          terminatedAt: new Date(parsedBody.terminatedAt),
        }),
        ...(parsedBody.procurementProcessId !== undefined && {
          procurementProcessId: parsedBody.procurementProcessId,
        }),
        ...(parsedBody.parentContractId !== undefined && {
          parentContractId: parsedBody.parentContractId,
        }),
        ...(parsedBody.notes !== undefined && {
          notes: parsedBody.notes,
        }),
      }, actorUserId);

      return res.status(201).json(contract);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, contractErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async findAll(_req: Request, res: Response) {
    try {
      const contracts = await contractService.list();
      return res.status(200).json(contracts);
    } catch (error) {
      const handled = handleServiceError(error, contractErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async findById(req: Request, res: Response) {
    try {
      const { id } = contractIdParamSchema.parse(req.params);

      const contract = await contractService.findById(id);
      return res.status(200).json(contract);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, contractErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async update(req: Request, res: Response) {
    try {
      const { id } = contractIdParamSchema.parse(req.params);

      const parsedBody = updateContractSchema.parse(req.body);
      const actorUserId = (req as any).user.id;

      const updateData = {
        ...(parsedBody.title !== undefined && {
          title: parsedBody.title,
        }),
        ...(parsedBody.description !== undefined && {
          description: parsedBody.description,
        }),
        ...(parsedBody.contractType !== undefined && {
          contractType: parsedBody.contractType,
        }),
        ...(parsedBody.status !== undefined && {
          status: parsedBody.status,
        }),
        ...(parsedBody.statusReason !== undefined && {
          statusReason: parsedBody.statusReason,
        }),
        ...(parsedBody.startDate !== undefined && {
          startDate: new Date(parsedBody.startDate),
        }),
        ...(parsedBody.endDate !== undefined && {
          endDate: new Date(parsedBody.endDate),
        }),
        ...(parsedBody.terminatedAt !== undefined && {
          terminatedAt: new Date(parsedBody.terminatedAt),
        }),
        ...(parsedBody.procurementProcessId !== undefined && {
          procurementProcessId: parsedBody.procurementProcessId,
        }),
        ...(parsedBody.parentContractId !== undefined && {
          parentContractId: parsedBody.parentContractId,
        }),
        ...(parsedBody.notes !== undefined && {
          notes: parsedBody.notes,
        }),
      };

      const contract = await contractService.update(id, updateData, actorUserId);
      return res.status(200).json(contract);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, contractErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },
};
