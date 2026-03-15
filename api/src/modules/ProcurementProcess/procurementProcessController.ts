import { Request, Response } from "express";
import { ZodError } from "zod";
import { procurementProcessService } from "./procurementProcessService.js";
import {
  createProcurementProcessSchema,
  procurementProcessIdParamSchema,
  updateProcurementProcessSchema,
} from "./procurementProcessSchemas.js";
import { formatZodError } from "../../utils/formatZodError.js";
import { handleServiceError } from "../../utils/handleServiceError.js";

const procurementProcessErrorMap = {
  "Procurement process not found": 404,
  "Procurement process number already exists": 409,
  "openedAt cannot be earlier than publishedAt": 400,
  "homologatedAt cannot be earlier than openedAt": 400,
  "Invalid procurement process status transition": 400,
  "publishedAt is required for the current status": 400,
  "openedAt is required for the current status": 400,
  "homologatedAt is required for the current status": 400,
  "number cannot be changed after status OPEN": 400,
  "modality cannot be changed after status OPEN": 400,
  "publishedAt cannot be changed after status OPEN": 400,
  "openedAt cannot be changed after status EVALUATION": 400,
  "homologatedAt can only be changed in status APPROVED": 400,
};

export const procurementProcessController = {
  async create(req: Request, res: Response) {
    try {
      const actorUserId = (req as Request & { user: { id: string } }).user.id;
      const data = createProcurementProcessSchema.parse(req.body);
      const process = await procurementProcessService.create(data, actorUserId);

      return res.status(201).json(process);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(
        error,
        procurementProcessErrorMap,
        500,
      );
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async findAll(_req: Request, res: Response) {
    try {
      const processes = await procurementProcessService.list();
      return res.status(200).json(processes);
    } catch (error) {
      const handled = handleServiceError(
        error,
        procurementProcessErrorMap,
        500,
      );
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async findById(req: Request, res: Response) {
    try {
      const { id } = procurementProcessIdParamSchema.parse(req.params);
      const process = await procurementProcessService.findById(id);

      return res.status(200).json(process);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(
        error,
        procurementProcessErrorMap,
        500,
      );
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async update(req: Request, res: Response) {
    try {
      const actorUserId = (req as Request & { user: { id: string } }).user.id;
      const { id } = procurementProcessIdParamSchema.parse(req.params);
      const data = updateProcurementProcessSchema.parse(req.body);
      const process = await procurementProcessService.update(
        id,
        data,
        actorUserId,
      );

      return res.status(200).json(process);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(
        error,
        procurementProcessErrorMap,
        500,
      );
      return res.status(handled.statusCode).json(handled.body);
    }
  },
};
