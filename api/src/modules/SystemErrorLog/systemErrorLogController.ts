import { Request, Response } from "express";
import { ZodError } from "zod";
import { systemErrorLogService } from "./systemErrorLogService.js";
import {
  listSystemErrorLogsQuerySchema,
  systemErrorLogIdParamsSchema,
  updateSystemErrorLogStatusSchema,
} from "./systemErrorLogSchemas.js";
import { formatZodError } from "../../utils/formatZodError.js";
import { handleServiceError } from "../../utils/handleServiceError.js";

const systemErrorLogErrorMap = {
  "System error log not found.": 404,
};

function getActorUserId(req: Request) {
  return (req as any).user.id as string;
}

export const systemErrorLogController = {
  async findAll(req: Request, res: Response) {
    try {
      const query = listSystemErrorLogsQuerySchema.parse(req.query);
      const result = await systemErrorLogService.list({
        ...(query.module !== undefined && { module: query.module }),
        ...(query.layer !== undefined && { layer: query.layer }),
        ...(query.severity !== undefined && { severity: query.severity }),
        ...(query.status !== undefined && { status: query.status }),
        ...(query.userId !== undefined && { userId: query.userId }),
        ...(query.referenceType !== undefined && {
          referenceType: query.referenceType,
        }),
        ...(query.referenceId !== undefined && {
          referenceId: query.referenceId,
        }),
        ...(query.message !== undefined && { message: query.message }),
        ...(query.dateFrom !== undefined && {
          dateFrom: new Date(query.dateFrom),
        }),
        ...(query.dateTo !== undefined && {
          dateTo: new Date(query.dateTo),
        }),
        page: query.page,
        pageSize: query.pageSize,
      });

      return res.status(200).json(result);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Erro de validacao",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, systemErrorLogErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async findById(req: Request, res: Response) {
    try {
      const { id } = systemErrorLogIdParamsSchema.parse(req.params);
      const result = await systemErrorLogService.findById(id);
      return res.status(200).json(result);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Erro de validacao",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, systemErrorLogErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async updateStatus(req: Request, res: Response) {
    try {
      const { id } = systemErrorLogIdParamsSchema.parse(req.params);
      const body = updateSystemErrorLogStatusSchema.parse(req.body);
      const result = await systemErrorLogService.updateStatus(
        id,
        {
          status: body.status,
          ...(body.resolutionNotes !== undefined && {
            resolutionNotes: body.resolutionNotes,
          }),
        },
        getActorUserId(req),
      );

      return res.status(200).json(result);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Erro de validacao",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, systemErrorLogErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },
};
