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

type ListAuditLogFilters = {
  entityType?: AuditEntityType;
  action?: AuditAction;
  userId?: string;
  entityId?: string;
  search?: string;
  from?: Date;
  to?: Date;
  limit?: number;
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

  async findAll(filters: ListAuditLogFilters) {
    return prisma.auditLog.findMany({
      where: {
        ...(filters.entityType !== undefined && {
          entityType: filters.entityType,
        }),
        ...(filters.action !== undefined && {
          action: filters.action,
        }),
        ...(filters.userId !== undefined && {
          userId: filters.userId,
        }),
        ...(filters.entityId !== undefined && {
          entityId: filters.entityId,
        }),
        ...((filters.from !== undefined || filters.to !== undefined) && {
          timestamp: {
            ...(filters.from !== undefined && { gte: filters.from }),
            ...(filters.to !== undefined && { lte: filters.to }),
          },
        }),
        ...(filters.search !== undefined && {
          OR: [
            {
              description: {
                contains: filters.search,
                mode: "insensitive",
              },
            },
            {
              user: {
                name: {
                  contains: filters.search,
                  mode: "insensitive",
                },
              },
            },
            {
              user: {
                email: {
                  contains: filters.search,
                  mode: "insensitive",
                },
              },
            },
          ],
        }),
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
      orderBy: {
        timestamp: "desc",
      },
      take: filters.limit ?? 100,
    });
  },
};
