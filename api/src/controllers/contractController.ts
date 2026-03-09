import { Request, Response } from "express";
import { contractService } from "../services/contractService.js";
import {
  createContractSchema,
  updateContractSchema,
} from "../schemas/contractSchemas.js";
import { ZodError } from "zod";

export const contractController = {
  async create(req: Request, res: Response) {
    try {
      const parsedBody = createContractSchema.parse(req.body);

      const contract = await contractService.createContract({
        contractNumber: parsedBody.contractNumber,
        title: parsedBody.title,
        description: parsedBody.description,
        provider: parsedBody.provider,
        startDate: new Date(parsedBody.startDate),
        endDate: parsedBody.endDate ? new Date(parsedBody.endDate) : undefined,
        status: parsedBody.status,
      });

      return res.status(201).json(contract);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })),
        });
      }

      const message =
        error instanceof Error ? error.message : "Internal server error";

      const statusCode =
        message === "Contract number already exists" ? 409 : 400;

      return res.status(statusCode).json({ message });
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
      const message =
        error instanceof Error ? error.message : "Internal server error";

      const statusCode = message === "Contract not found" ? 404 : 400;

      return res.status(statusCode).json({ message });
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
        ...(parsedBody.provider !== undefined && {
          provider: parsedBody.provider,
        }),
        ...(parsedBody.status !== undefined && {
          status: parsedBody.status,
        }),
        ...(parsedBody.startDate !== undefined && {
          startDate: new Date(parsedBody.startDate),
        }),
        ...(parsedBody.endDate !== undefined && {
          endDate: new Date(parsedBody.endDate),
        }),
      };

      const contract = await contractService.updateContract(id, updateData);

      return res.status(200).json(contract);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })),
        });
      }

      const message =
        error instanceof Error ? error.message : "Internal server error";

      const statusCode =
        message === "Contract not found"
          ? 404
          : message === "Contract number already exists"
            ? 409
            : 400;

      return res.status(statusCode).json({ message });
    }
  },

  async delete(req: Request, res: Response) {
    try {
      const { id } = req.params;

      if (!id || Array.isArray(id)) {
        return res.status(400).json({ message: "Invalid contract id" });
      }

      await contractService.deleteContract(id);

      return res.status(204).send();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Internal server error";

      const statusCode = message === "Contract not found" ? 404 : 400;

      return res.status(statusCode).json({ message });
    }
  },
};
