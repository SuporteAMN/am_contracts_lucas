import { Request, Response } from "express";
import { ZodError } from "zod";

import { auditLogService } from "./auditLogService.js";
import { listAuditLogsQuerySchema } from "./auditLogSchemas.js";
import { formatZodError } from "../../utils/formatZodError.js";
import { handleServiceError } from "../../utils/handleServiceError.js";

const auditLogErrorMap = {};

export const auditLogController = {
  async findAll(req: Request, res: Response) {
    try {
      const query = listAuditLogsQuerySchema.parse(req.query);
      const auditLogs = await auditLogService.list({
        ...(query.entityType !== undefined && { entityType: query.entityType }),
        ...(query.action !== undefined && { action: query.action }),
        ...(query.userId !== undefined && { userId: query.userId }),
        ...(query.entityId !== undefined && { entityId: query.entityId }),
        ...(query.search !== undefined && { search: query.search }),
        ...(query.from !== undefined && { from: new Date(query.from) }),
        ...(query.to !== undefined && { to: new Date(query.to) }),
        ...(query.limit !== undefined && { limit: query.limit }),
      });

      return res.status(200).json(auditLogs);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Erro de validação",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, auditLogErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },
};
