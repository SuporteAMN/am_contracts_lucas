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
    throw new Error("A data de abertura não pode ser anterior à publicação.");
  }

  if (data.openedAt && data.homologatedAt && data.homologatedAt < data.openedAt) {
    throw new Error("A data de aprovação não pode ser anterior à abertura.");
  }
}

const allowedTransitions: Record<ProcurementStatus, ProcurementStatus[]> = {
  [ProcurementStatus.PLANNED]: [ProcurementStatus.PUBLISHED, ProcurementStatus.CANCELLED],
  [ProcurementStatus.PUBLISHED]: [ProcurementStatus.OPEN, ProcurementStatus.CANCELLED],
  [ProcurementStatus.OPEN]: [ProcurementStatus.EVALUATION, ProcurementStatus.CANCELLED],
  [ProcurementStatus.EVALUATION]: [ProcurementStatus.AWARDED, ProcurementStatus.CANCELLED],
  [ProcurementStatus.AWARDED]: [ProcurementStatus.APPROVED, ProcurementStatus.CANCELLED],
  [ProcurementStatus.APPROVED]: [ProcurementStatus.CLOSED, ProcurementStatus.CANCELLED],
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
    throw new Error("A data de publicação é obrigatória para o status atual.");
  }

  if (statusesRequiringOpenedAt.has(data.status) && !data.openedAt) {
    throw new Error("A data de abertura é obrigatória para o status atual.");
  }

  if (statusesRequiringHomologatedAt.has(data.status) && !data.homologatedAt) {
    throw new Error("A data de aprovação é obrigatória para o status atual.");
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
    throw new Error("Transição de status do certame inválida.");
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
      throw new Error("O número não pode ser alterado após o status Aberto.");
    }

    if (data.modality !== undefined && data.modality !== current.modality) {
      throw new Error("A modalidade não pode ser alterada após o status Aberto.");
    }

    if (
      data.publishedAt !== undefined &&
      new Date(data.publishedAt).getTime() !== current.publishedAt?.getTime()
    ) {
      throw new Error("A data de publicação não pode ser alterada após o status Aberto.");
    }
  }

  if (isAtOrBeyondEvaluation) {
    if (
      data.openedAt !== undefined &&
      new Date(data.openedAt).getTime() !== current.openedAt?.getTime()
    ) {
      throw new Error("A data de abertura não pode ser alterada após o status Em avaliação.");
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
      throw new Error("A data de aprovação só pode ser alterada no status Aprovado.");
    }
  }
}

export const procurementProcessService = {
  async create(data: CreateProcurementProcessInput, actorUserId: string) {
    const existingProcess = await procurementProcessRepository.findByNumber(data.number);

    if (existingProcess) {
      throw new Error("Já existe um certame com este número.");
    }

    validateProcessDates({
      publishedAt: data.publishedAt !== undefined ? new Date(data.publishedAt) : undefined,
      openedAt: data.openedAt !== undefined ? new Date(data.openedAt) : undefined,
      homologatedAt: data.homologatedAt !== undefined ? new Date(data.homologatedAt) : undefined,
    });

    validateStatusDataConsistency({
      status: data.status,
      publishedAt: data.publishedAt !== undefined ? new Date(data.publishedAt) : undefined,
      openedAt: data.openedAt !== undefined ? new Date(data.openedAt) : undefined,
      homologatedAt: data.homologatedAt !== undefined ? new Date(data.homologatedAt) : undefined,
    });

    const process = await procurementProcessRepository.create(data);

    await auditLogRepository.create({
      entityType: AuditEntityType.PROCUREMENT_PROCESS,
      entityId: process.id,
      action: AuditAction.CREATE,
      userId: actorUserId,
      description: "Certame criado",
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
      throw new Error("Certame não encontrado.");
    }

    return process;
  },

  async update(id: string, data: UpdateProcurementProcessInput, actorUserId: string) {
    const existingProcess = await procurementProcessRepository.findById(id);

    if (!existingProcess) {
      throw new Error("Certame não encontrado.");
    }

    if (data.number !== undefined && data.number !== existingProcess.number) {
      const processWithSameNumber = await procurementProcessRepository.findByNumber(data.number);

      if (processWithSameNumber && processWithSameNumber.id !== id) {
        throw new Error("Já existe um certame com este número.");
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
        data.publishedAt !== undefined ? new Date(data.publishedAt) : existingProcess.publishedAt,
      openedAt: data.openedAt !== undefined ? new Date(data.openedAt) : existingProcess.openedAt,
      homologatedAt:
        data.homologatedAt !== undefined
          ? new Date(data.homologatedAt)
          : existingProcess.homologatedAt,
    });

    validateStatusDataConsistency({
      status: nextStatus,
      publishedAt:
        data.publishedAt !== undefined ? new Date(data.publishedAt) : existingProcess.publishedAt,
      openedAt: data.openedAt !== undefined ? new Date(data.openedAt) : existingProcess.openedAt,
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
        existingProcess.status !== process.status ? AuditAction.STATUS_CHANGE : AuditAction.UPDATE,
      userId: actorUserId,
      description:
        existingProcess.status !== process.status
          ? "Status do certame alterado"
          : "Certame atualizado",
      changes: {
        number: process.number,
        title: process.title,
        modality: process.modality,
        previousStatus: existingProcess.status,
        nextStatus: process.status,
        updatedFields: Object.keys(data),
      },
    });

    return process;
  },
};
