import { Request, Response } from "express";
import { contractService } from "../services/contractService.js";

export const contractController = {
  async create(req: Request, res: Response) {
    try {
      const {
        contractNumber,
        title,
        description,
        provider,
        startDate,
        endDate,
        status,
      } = req.body;

      const parsedStartDate = new Date(startDate);

      if (Number.isNaN(parsedStartDate.getTime())) {
        return res.status(400).json({ message: "Invalid startDate" });
      }

      const parsedEndDate =
        endDate !== undefined && endDate !== null && endDate !== ""
          ? new Date(endDate)
          : undefined;

      if (parsedEndDate && Number.isNaN(parsedEndDate.getTime())) {
        return res.status(400).json({ message: "Invalid endDate" });
      }

      const contract = await contractService.createContract({
        contractNumber,
        title,
        description,
        provider,
        startDate: parsedStartDate,
        endDate: parsedEndDate,
        status,
      });

      return res.status(201).json(contract);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Internal server error";

      return res.status(400).json({ message });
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

      const {
        contractNumber,
        title,
        description,
        provider,
        startDate,
        endDate,
        status,
      } = req.body;

      const updateData = {
        ...(contractNumber !== undefined && { contractNumber }),
        ...(title !== undefined && { title }),
        ...(description !== undefined && { description }),
        ...(provider !== undefined && { provider }),
        ...(status !== undefined && { status }),
        ...(startDate !== undefined && {
          startDate: new Date(startDate),
        }),
        ...(endDate !== undefined &&
          endDate !== null &&
          endDate !== "" && {
            endDate: new Date(endDate),
          }),
      };

      if (
        "startDate" in updateData &&
        updateData.startDate instanceof Date &&
        Number.isNaN(updateData.startDate.getTime())
      ) {
        return res.status(400).json({ message: "Invalid startDate" });
      }

      if (
        "endDate" in updateData &&
        updateData.endDate instanceof Date &&
        Number.isNaN(updateData.endDate.getTime())
      ) {
        return res.status(400).json({ message: "Invalid endDate" });
      }

      const contract = await contractService.updateContract(id, updateData);

      return res.status(200).json(contract);
    } catch (error) {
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
