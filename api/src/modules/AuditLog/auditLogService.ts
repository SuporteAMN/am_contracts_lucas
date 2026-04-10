import { auditLogRepository } from "./auditLogRepository.js";
import { prisma } from "../../config/prisma.js";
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
    const auditLogs = await auditLogRepository.findAll(filters);
    const documentEntityIds = [
      ...new Set(
        auditLogs
          .filter((entry) => entry.entityType === "DOCUMENT")
          .map((entry) => entry.entityId),
      ),
    ];

    if (documentEntityIds.length === 0) {
      return auditLogs;
    }

    const documents = await prisma.document.findMany({
      where: {
        id: {
          in: documentEntityIds,
        },
      },
      select: {
        id: true,
        type: true,
        contract: {
          select: {
            contractNumber: true,
          },
        },
      },
    });

    const documentMap = new Map(documents.map((document) => [document.id, document]));

    return auditLogs.map((entry) => {
      if (entry.entityType !== "DOCUMENT") {
        return entry;
      }

      const document = documentMap.get(entry.entityId);

      if (!document) {
        return entry;
      }

      const changes =
        entry.changes && typeof entry.changes === "object"
          ? { ...(entry.changes as Record<string, unknown>) }
          : {};

      if (!changes.type) {
        changes.type = document.type;
      }

      if (!changes.contractNumber && document.contract.contractNumber) {
        changes.contractNumber = document.contract.contractNumber;
      }

      return {
        ...entry,
        changes,
      };
    });
  },
};
