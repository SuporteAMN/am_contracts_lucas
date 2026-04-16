import { prisma } from "../../config/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import {
  ErrorSeverity,
  ErrorStatus,
  SystemLayer,
  SystemModule,
} from "../../generated/prisma/enums.js";

export type CreateSystemErrorLogData = {
  module: SystemModule;
  layer: SystemLayer;
  severity: ErrorSeverity;
  status?: ErrorStatus;
  message: string;
  errorCode?: string;
  errorName?: string;
  stackTrace?: string;
  detailsJson?: Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput;
  environment?: string;
  route?: string;
  httpMethod?: string;
  requestId?: string;
  serviceName?: string;
  hostName?: string;
  userId?: string;
  referenceType?: string;
  referenceId?: string;
  fingerprint?: string;
};

export type ListSystemErrorLogsFilters = {
  module?: SystemModule;
  layer?: SystemLayer;
  severity?: ErrorSeverity;
  status?: ErrorStatus;
  userId?: string;
  referenceType?: string;
  referenceId?: string;
  message?: string;
  dateFrom?: Date;
  dateTo?: Date;
  page: number;
  pageSize: number;
};

export type UpdateSystemErrorLogStatusData = {
  status: ErrorStatus;
  resolvedAt?: Date | null;
  resolvedByUserId?: string | null;
  resolutionNotes?: string | null;
};

const listSelect = {
  id: true,
  module: true,
  layer: true,
  severity: true,
  status: true,
  message: true,
  errorCode: true,
  errorName: true,
  environment: true,
  route: true,
  httpMethod: true,
  requestId: true,
  serviceName: true,
  hostName: true,
  userId: true,
  referenceType: true,
  referenceId: true,
  fingerprint: true,
  resolvedAt: true,
  resolvedByUserId: true,
  resolutionNotes: true,
  createdAt: true,
  updatedAt: true,
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  },
  resolvedByUser: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  },
} satisfies Prisma.SystemErrorLogSelect;

const detailSelect = {
  ...listSelect,
  stackTrace: true,
  detailsJson: true,
} satisfies Prisma.SystemErrorLogSelect;

function buildWhere(
  filters: ListSystemErrorLogsFilters,
): Prisma.SystemErrorLogWhereInput {
  return {
    ...(filters.module !== undefined && { module: filters.module }),
    ...(filters.layer !== undefined && { layer: filters.layer }),
    ...(filters.severity !== undefined && { severity: filters.severity }),
    ...(filters.status !== undefined && { status: filters.status }),
    ...(filters.userId !== undefined && { userId: filters.userId }),
    ...(filters.referenceType !== undefined && {
      referenceType: filters.referenceType,
    }),
    ...(filters.referenceId !== undefined && {
      referenceId: filters.referenceId,
    }),
    ...((filters.dateFrom !== undefined || filters.dateTo !== undefined) && {
      createdAt: {
        ...(filters.dateFrom !== undefined && { gte: filters.dateFrom }),
        ...(filters.dateTo !== undefined && { lte: filters.dateTo }),
      },
    }),
    ...(filters.message !== undefined && {
      message: {
        contains: filters.message,
        mode: "insensitive",
      },
    }),
  };
}

export const systemErrorLogRepository = {
  async create(data: CreateSystemErrorLogData) {
    return prisma.systemErrorLog.create({
      data: {
        module: data.module,
        layer: data.layer,
        severity: data.severity,
        status: data.status ?? ErrorStatus.OPEN,
        message: data.message,
        ...(data.errorCode !== undefined && { errorCode: data.errorCode }),
        ...(data.errorName !== undefined && { errorName: data.errorName }),
        ...(data.stackTrace !== undefined && { stackTrace: data.stackTrace }),
        ...(data.detailsJson !== undefined && { detailsJson: data.detailsJson }),
        ...(data.environment !== undefined && { environment: data.environment }),
        ...(data.route !== undefined && { route: data.route }),
        ...(data.httpMethod !== undefined && { httpMethod: data.httpMethod }),
        ...(data.requestId !== undefined && { requestId: data.requestId }),
        ...(data.serviceName !== undefined && { serviceName: data.serviceName }),
        ...(data.hostName !== undefined && { hostName: data.hostName }),
        ...(data.userId !== undefined && { userId: data.userId }),
        ...(data.referenceType !== undefined && {
          referenceType: data.referenceType,
        }),
        ...(data.referenceId !== undefined && { referenceId: data.referenceId }),
        ...(data.fingerprint !== undefined && { fingerprint: data.fingerprint }),
      },
      select: detailSelect,
    });
  },

  async findAll(filters: ListSystemErrorLogsFilters) {
    const where = buildWhere(filters);
    const skip = (filters.page - 1) * filters.pageSize;

    const [items, total] = await prisma.$transaction([
      prisma.systemErrorLog.findMany({
        where,
        select: listSelect,
        orderBy: {
          createdAt: "desc",
        },
        skip,
        take: filters.pageSize,
      }),
      prisma.systemErrorLog.count({ where }),
    ]);

    return {
      items,
      total,
    };
  },

  async findById(id: string) {
    return prisma.systemErrorLog.findUnique({
      where: { id },
      select: detailSelect,
    });
  },

  async updateStatus(id: string, data: UpdateSystemErrorLogStatusData) {
    return prisma.systemErrorLog.update({
      where: { id },
      data: {
        status: data.status,
        ...(data.resolvedAt !== undefined && {
          resolvedAt: data.resolvedAt,
        }),
        ...(data.resolvedByUserId !== undefined && {
          resolvedByUserId: data.resolvedByUserId,
        }),
        ...(data.resolutionNotes !== undefined && {
          resolutionNotes: data.resolutionNotes,
        }),
      },
      select: detailSelect,
    });
  },
};
