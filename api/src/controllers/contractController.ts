import { Request, Response } from "express";
import { ZodError } from "zod";
import { contractService } from "../services/contractService.js";
import {
  createContractSchema,
  updateContractSchema,
} from "../schemas/contractSchemas.js";
import { formatZodError } from "../utils/formatZodError.js";
import { handleServiceError } from "../utils/handleServiceError.js";

export const contractController = {
  async create(req: Request, res: Response) {
    try {
      const parsedBody = createContractSchema.parse(req.body);

      const contract = await contractService.createContract({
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
      });

      return res.status(201).json(contract);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json(formatZodError(error));
      }

      const { statusCode, body } = handleServiceError(
        error,
        {
          "Contract number already exists": 409,
          "startDate cannot be greater than endDate": 400,
          "Linked contracts must have a parentContractId": 400,
          "terminatedAt cannot be earlier than startDate": 400,
          "statusReason is required for RESCINDIDO or ANULADO": 400,
        },
        400,
      );

      return res.status(statusCode).json(body);
    }
  },

  async findAll(req: Request, res: Response) {
    try {
      const contracts = await contractService.listContracts();

      return res.status(200).json(contracts);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Internal server error";

      return res.status(500).json({ message });
    }
  },

  async findById(req: Request, res: Response) {
    try {
      const { id } = req.params;

      if (!id || Array.isArray(id)) {
        return res.status(400).json({ message: "Invalid contract id" });
      }

      const contract = await contractService.getContractById(id);

      return res.status(200).json(contract);
    } catch (error) {
      const { statusCode, body } = handleServiceError(
        error,
        {
          "Contract not found": 404,
        },
        400,
      );

      return res.status(statusCode).json(body);
    }
  },

  async update(req: Request, res: Response) {
    try {
      const { id } = req.params;

      if (!id || Array.isArray(id)) {
        return res.status(400).json({ message: "Invalid contract id" });
      }

      const parsedBody = updateContractSchema.parse(req.body);

      const updateData = {
        ...(parsedBody.contractNumber !== undefined && {
          contractNumber: parsedBody.contractNumber,
        }),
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

      const contract = await contractService.updateContract(id, updateData);

      return res.status(200).json(contract);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json(formatZodError(error));
      }

      const { statusCode, body } = handleServiceError(
        error,
        {
          "Contract not found": 404,
          "Contract number already exists": 409,
          "startDate cannot be greater than endDate": 400,
          "Linked contracts must have a parentContractId": 400,
          "terminatedAt cannot be earlier than startDate": 400,
          "statusReason is required for RESCINDIDO or ANULADO": 400,
        },
        400,
      );

      return res.status(statusCode).json(body);
    }
  },
};
