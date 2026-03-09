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
};
