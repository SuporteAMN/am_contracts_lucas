import { auditLogRepository } from "./auditLogRepository.js";
import type {
  AuditAction,
  AuditEntityType,
} from "../../generated/prisma/enums.js";

type ListAuditLogsFilters = {
  entityType?: AuditEntityType;
  action?: AuditAction;
  userId?: string;
  entityId?: string;
  search?: string;
  from?: Date;
  to?: Date;
  limit?: number;
};

export const auditLogService = {
  async list(filters: ListAuditLogsFilters) {
    return auditLogRepository.findAll(filters);
  },
};
