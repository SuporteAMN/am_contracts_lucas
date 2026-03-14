import { prisma } from "../../config/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import {
  AuditAction,
  AuditEntityType,
} from "../../generated/prisma/enums.js";

type CreateAuditLogData = {
  entityType: AuditEntityType;
  entityId: string;
  action: AuditAction;
  userId: string;
  changes?: Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput;
  description?: string;
};

export const auditLogRepository = {
  async create(data: CreateAuditLogData) {
    const createData = {
      entityType: data.entityType,
      entityId: data.entityId,
      action: data.action,
      userId: data.userId,
      ...(data.changes !== undefined && { changes: data.changes }),
      ...(data.description !== undefined && {
        description: data.description,
      }),
    };

    return prisma.auditLog.create({
      data: createData,
    });
  },

  async deleteByUserId(userId: string) {
    return prisma.auditLog.deleteMany({
      where: {
        userId,
      },
    });
  },
};
