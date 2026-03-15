import { z } from "zod";

import {
  AuditAction,
  AuditEntityType,
} from "../../generated/prisma/enums.js";

export const listAuditLogsQuerySchema = z.object({
  entityType: z.nativeEnum(AuditEntityType).optional(),
  action: z.nativeEnum(AuditAction).optional(),
  userId: z.string().cuid("Invalid user id").optional(),
  entityId: z.string().trim().min(1).optional(),
  search: z.string().trim().min(1).optional(),
  from: z
    .string()
    .datetime({ message: "from must be a valid ISO datetime string" })
    .optional(),
  to: z
    .string()
    .datetime({ message: "to must be a valid ISO datetime string" })
    .optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
});
