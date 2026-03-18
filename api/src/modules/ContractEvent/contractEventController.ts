import { Request, Response } from "express";
import { ZodError } from "zod";
import { contractEventParamsSchema } from "./contractEventSchemas.js";
import { contractEventService } from "./contractEventService.js";
import { formatZodError } from "../../utils/formatZodError.js";
import { handleServiceError } from "../../utils/handleServiceError.js";

const contractEventErrorMap = {
  "Contract not found": 404,
};

export const contractEventController = {
  async findAll(req: Request, res: Response) {
    try {
      const { id } = contractEventParamsSchema.parse(req.params);
      const events = await contractEventService.listByContractId(id);

      return res.status(200).json(events);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, contractEventErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },
};
