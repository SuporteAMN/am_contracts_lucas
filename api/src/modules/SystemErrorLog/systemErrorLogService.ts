import {
  ErrorSeverity,
  ErrorStatus,
  SystemLayer,
  SystemModule,
} from "../../generated/prisma/enums.js";
import {
  systemErrorLogRepository,
  type CreateSystemErrorLogData,
  type ListSystemErrorLogsFilters,
} from "./systemErrorLogRepository.js";

export type CreateSystemErrorLogInput = CreateSystemErrorLogData;

export type UpdateSystemErrorLogStatusInput = {
  status: ErrorStatus;
  resolutionNotes?: string;
};

function normalizeReferenceType(referenceType: string) {
  return referenceType.trim().toUpperCase().replace(/\s+/g, "_");
}

export const systemErrorLogService = {
  async create(input: CreateSystemErrorLogInput) {
    return systemErrorLogRepository.create({
      module: input.module,
      layer: input.layer,
      severity: input.severity,
      ...(input.status !== undefined && { status: input.status }),
      message: input.message,
      ...(input.errorCode !== undefined && { errorCode: input.errorCode }),
      ...(input.errorName !== undefined && { errorName: input.errorName }),
      ...(input.stackTrace !== undefined && { stackTrace: input.stackTrace }),
      ...(input.detailsJson !== undefined && { detailsJson: input.detailsJson }),
      ...(input.environment !== undefined && { environment: input.environment }),
      ...(input.route !== undefined && { route: input.route }),
      ...(input.httpMethod !== undefined && { httpMethod: input.httpMethod }),
      ...(input.requestId !== undefined && { requestId: input.requestId }),
      ...(input.serviceName !== undefined && { serviceName: input.serviceName }),
      ...(input.hostName !== undefined && { hostName: input.hostName }),
      ...(input.userId !== undefined && { userId: input.userId }),
      ...(input.referenceType !== undefined && {
        referenceType: normalizeReferenceType(input.referenceType),
      }),
      ...(input.referenceId !== undefined && { referenceId: input.referenceId }),
      ...(input.fingerprint !== undefined && { fingerprint: input.fingerprint }),
    });
  },

  async list(filters: ListSystemErrorLogsFilters) {
    const page = Math.max(1, filters.page);
    const pageSize = Math.max(1, Math.min(filters.pageSize, 100));
    const result = await systemErrorLogRepository.findAll({
      ...(filters.module !== undefined && { module: filters.module }),
      ...(filters.layer !== undefined && { layer: filters.layer }),
      ...(filters.severity !== undefined && { severity: filters.severity }),
      ...(filters.status !== undefined && { status: filters.status }),
      ...(filters.userId !== undefined && { userId: filters.userId }),
      ...(filters.referenceId !== undefined && { referenceId: filters.referenceId }),
      ...(filters.message !== undefined && { message: filters.message }),
      ...(filters.dateFrom !== undefined && { dateFrom: filters.dateFrom }),
      ...(filters.dateTo !== undefined && { dateTo: filters.dateTo }),
      page,
      pageSize,
      ...(filters.referenceType !== undefined && {
        referenceType: normalizeReferenceType(filters.referenceType),
      }),
    });

    return {
      ...result,
      page,
      pageSize,
      pageCount: Math.max(1, Math.ceil(result.total / pageSize)),
    };
  },

  async findById(id: string) {
    const log = await systemErrorLogRepository.findById(id);

    if (!log) {
      throw new Error("System error log not found.");
    }

    return log;
  },

  async updateStatus(
    id: string,
    data: UpdateSystemErrorLogStatusInput,
    actorUserId: string,
  ) {
    await this.findById(id);

    const isResolved = data.status === ErrorStatus.RESOLVED;
    const isAcknowledged = data.status === ErrorStatus.ACKNOWLEDGED;

    return systemErrorLogRepository.updateStatus(id, {
      status: data.status,
      resolvedAt: isResolved ? new Date() : null,
      resolvedByUserId: isResolved ? actorUserId : null,
      resolutionNotes:
        isResolved || isAcknowledged ? data.resolutionNotes ?? null : null,
    });
  },

  async acknowledge(id: string, actorUserId: string, resolutionNotes?: string) {
    return this.updateStatus(
      id,
      {
        status: ErrorStatus.ACKNOWLEDGED,
        ...(resolutionNotes !== undefined && { resolutionNotes }),
      },
      actorUserId,
    );
  },

  async resolve(id: string, actorUserId: string, resolutionNotes?: string) {
    return this.updateStatus(
      id,
      {
        status: ErrorStatus.RESOLVED,
        ...(resolutionNotes !== undefined && { resolutionNotes }),
      },
      actorUserId,
    );
  },
};

export {
  ErrorSeverity,
  ErrorStatus,
  SystemLayer,
  SystemModule,
};
