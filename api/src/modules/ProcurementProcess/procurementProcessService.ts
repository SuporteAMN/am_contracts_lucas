import {
  AuditAction,
  AuditEntityType,
  ProcurementStatus,
} from "../../generated/prisma/enums.js";
import { auditLogRepository } from "../AuditLog/auditLogRepository.js";
import { procurementProcessRepository } from "./procurementProcessRepository.js";
import type {
  CreateProcurementProcessInput,
  UpdateProcurementProcessInput,
} from "./procurementProcessSchemas.js";

function validateProcessDates(data: {
  publishedAt?: Date | null | undefined;
  openedAt?: Date | null | undefined;
  homologatedAt?: Date | null | undefined;
}) {
  if (data.publishedAt && data.openedAt && data.openedAt < data.publishedAt) {
    throw new Error("openedAt cannot be earlier than publishedAt");
  }

  if (data.openedAt && data.homologatedAt && data.homologatedAt < data.openedAt) {
    throw new Error("homologatedAt cannot be earlier than openedAt");
  }
}

const allowedTransitions: Record<ProcurementStatus, ProcurementStatus[]> = {
  [ProcurementStatus.PLANNED]: [ProcurementStatus.PUBLISHED, ProcurementStatus.CANCELLED],
  [ProcurementStatus.PUBLISHED]: [
    ProcurementStatus.OPEN,
    ProcurementStatus.CANCELLED,
  ],
  [ProcurementStatus.OPEN]: [
    ProcurementStatus.EVALUATION,
    ProcurementStatus.CANCELLED,
  ],
  [ProcurementStatus.EVALUATION]: [
    ProcurementStatus.AWARDED,
    ProcurementStatus.CANCELLED,
  ],
  [ProcurementStatus.AWARDED]: [
    ProcurementStatus.APPROVED,
    ProcurementStatus.CANCELLED,
  ],
  [ProcurementStatus.APPROVED]: [
    ProcurementStatus.CLOSED,
    ProcurementStatus.CANCELLED,
  ],
  [ProcurementStatus.CANCELLED]: [],
  [ProcurementStatus.CLOSED]: [],
};

const statusesRequiringOpenedAt = new Set<ProcurementStatus>([
  ProcurementStatus.OPEN,
  ProcurementStatus.EVALUATION,
  ProcurementStatus.AWARDED,
  ProcurementStatus.APPROVED,
  ProcurementStatus.CLOSED,
]);

const statusesRequiringHomologatedAt = new Set<ProcurementStatus>([
  ProcurementStatus.APPROVED,
  ProcurementStatus.CLOSED,
]);

const statusesAtOrBeyondOpen = new Set<ProcurementStatus>([
  ProcurementStatus.OPEN,
  ProcurementStatus.EVALUATION,
  ProcurementStatus.AWARDED,
  ProcurementStatus.APPROVED,
  ProcurementStatus.CLOSED,
  ProcurementStatus.CANCELLED,
]);

const statusesAtOrBeyondEvaluation = new Set<ProcurementStatus>([
  ProcurementStatus.EVALUATION,
  ProcurementStatus.AWARDED,
  ProcurementStatus.APPROVED,
  ProcurementStatus.CLOSED,
  ProcurementStatus.CANCELLED,
]);

function validateStatusDataConsistency(data: {
  status: ProcurementStatus;
  publishedAt?: Date | null | undefined;
  openedAt?: Date | null | undefined;
  homologatedAt?: Date | null | undefined;
}) {
  if (data.status !== ProcurementStatus.PLANNED && !data.publishedAt) {
    throw new Error("publishedAt is required for the current status");
  }

  if (
    statusesRequiringOpenedAt.has(data.status) &&
    !data.openedAt
  ) {
    throw new Error("openedAt is required for the current status");
  }

  if (statusesRequiringHomologatedAt.has(data.status) && !data.homologatedAt) {
    throw new Error("homologatedAt is required for the current status");
  }
}

function validateStatusTransition(
  currentStatus: ProcurementStatus,
  nextStatus: ProcurementStatus,
) {
  if (currentStatus === nextStatus) {
    return;
  }

  if (!allowedTransitions[currentStatus].includes(nextStatus)) {
    throw new Error("Invalid procurement process status transition");
  }
}

function validateImmutableFieldsAfterStatusChange(
  currentStatus: ProcurementStatus,
  nextStatus: ProcurementStatus,
  current: Awaited<ReturnType<typeof procurementProcessRepository.findById>>,
  data: UpdateProcurementProcessInput,
) {
  if (!current) {
    return;
  }

  const isAtOrBeyondOpen = statusesAtOrBeyondOpen.has(currentStatus);

  const isAtOrBeyondEvaluation = statusesAtOrBeyondEvaluation.has(currentStatus);

  if (isAtOrBeyondOpen) {
    if (data.number !== undefined && data.number !== current.number) {
      throw new Error("number cannot be changed after status OPEN");
    }

    if (data.modality !== undefined && data.modality !== current.modality) {
      throw new Error("modality cannot be changed after status OPEN");
    }

    if (
      data.publishedAt !== undefined &&
      new Date(data.publishedAt).getTime() !== current.publishedAt?.getTime()
    ) {
      throw new Error("publishedAt cannot be changed after status OPEN");
    }
  }

  if (isAtOrBeyondEvaluation) {
    if (
      data.openedAt !== undefined &&
      new Date(data.openedAt).getTime() !== current.openedAt?.getTime()
    ) {
      throw new Error("openedAt cannot be changed after status EVALUATION");
    }
  }

  if (
    currentStatus !== ProcurementStatus.APPROVED &&
    nextStatus !== ProcurementStatus.APPROVED &&
    data.homologatedAt !== undefined
  ) {
    const currentHomologatedAt = current.homologatedAt?.getTime();
    const nextHomologatedAt = new Date(data.homologatedAt).getTime();

    if (currentHomologatedAt !== nextHomologatedAt) {
      throw new Error("homologatedAt can only be changed in status APPROVED");
    }
  }
}

export const procurementProcessService = {
  async create(data: CreateProcurementProcessInput, actorUserId: string) {
    const existingProcess = await procurementProcessRepository.findByNumber(
      data.number,
    );

    if (existingProcess) {
      throw new Error("Procurement process number already exists");
    }

    validateProcessDates({
      publishedAt:
        data.publishedAt !== undefined ? new Date(data.publishedAt) : undefined,
      openedAt: data.openedAt !== undefined ? new Date(data.openedAt) : undefined,
      homologatedAt:
        data.homologatedAt !== undefined
          ? new Date(data.homologatedAt)
          : undefined,
    });

    validateStatusDataConsistency({
      status: data.status,
      publishedAt:
        data.publishedAt !== undefined ? new Date(data.publishedAt) : undefined,
      openedAt: data.openedAt !== undefined ? new Date(data.openedAt) : undefined,
      homologatedAt:
        data.homologatedAt !== undefined
          ? new Date(data.homologatedAt)
          : undefined,
    });

    const process = await procurementProcessRepository.create(data);

    await auditLogRepository.create({
      entityType: AuditEntityType.PROCUREMENT_PROCESS,
      entityId: process.id,
      action: AuditAction.CREATE,
      userId: actorUserId,
      description: "Procurement process created",
      changes: {
        number: process.number,
        status: process.status,
        modality: process.modality,
      },
    });

    return process;
  },

  async list() {
    return procurementProcessRepository.findAll();
  },

  async findById(id: string) {
    const process = await procurementProcessRepository.findById(id);

    if (!process) {
      throw new Error("Procurement process not found");
    }

    return process;
  },

  async update(id: string, data: UpdateProcurementProcessInput, actorUserId: string) {
    const existingProcess = await procurementProcessRepository.findById(id);

    if (!existingProcess) {
      throw new Error("Procurement process not found");
    }

    if (data.number !== undefined && data.number !== existingProcess.number) {
      const processWithSameNumber =
        await procurementProcessRepository.findByNumber(data.number);

      if (processWithSameNumber && processWithSameNumber.id !== id) {
        throw new Error("Procurement process number already exists");
      }
    }

    const nextStatus = data.status ?? existingProcess.status;

    validateImmutableFieldsAfterStatusChange(
      existingProcess.status,
      nextStatus,
      existingProcess,
      data,
    );

    validateStatusTransition(existingProcess.status, nextStatus);

    validateProcessDates({
      publishedAt:
        data.publishedAt !== undefined
          ? new Date(data.publishedAt)
          : existingProcess.publishedAt,
      openedAt:
        data.openedAt !== undefined
          ? new Date(data.openedAt)
          : existingProcess.openedAt,
      homologatedAt:
        data.homologatedAt !== undefined
          ? new Date(data.homologatedAt)
          : existingProcess.homologatedAt,
    });

    validateStatusDataConsistency({
      status: nextStatus,
      publishedAt:
        data.publishedAt !== undefined
          ? new Date(data.publishedAt)
          : existingProcess.publishedAt,
      openedAt:
        data.openedAt !== undefined
          ? new Date(data.openedAt)
          : existingProcess.openedAt,
      homologatedAt:
        data.homologatedAt !== undefined
          ? new Date(data.homologatedAt)
          : existingProcess.homologatedAt,
    });

    const process = await procurementProcessRepository.update(id, data);

    await auditLogRepository.create({
      entityType: AuditEntityType.PROCUREMENT_PROCESS,
      entityId: process.id,
      action:
        existingProcess.status !== process.status
          ? AuditAction.STATUS_CHANGE
          : AuditAction.UPDATE,
      userId: actorUserId,
      description:
        existingProcess.status !== process.status
          ? "Procurement process status changed"
          : "Procurement process updated",
      changes: {
        previousStatus: existingProcess.status,
        nextStatus: process.status,
        updatedFields: Object.keys(data),
      },
    });

    return process;
  },
};
