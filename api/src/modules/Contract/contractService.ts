import { contractRepository } from "./contractRepository.js";
import {
  AuditAction,
  AuditEntityType,
  ContractEventType,
  ContractStatus,
  ContractType,
  ProcurementStatus,
  ReferenceType,
} from "../../generated/prisma/enums.js";
import { auditLogRepository } from "../AuditLog/auditLogRepository.js";
import { contractEventRepository } from "../ContractEvent/contractEventRepository.js";

type CreateContractInput = {
  contractNumber: string;
  title: string;
  description?: string;
  signatureDate?: Date;
  contractType: ContractType;
  startDate: Date;
  endDate: Date;
  currentValue?: number;
  status?: ContractStatus;
  statusReason?: string | null;
  autoRenewal?: boolean;
  paymentTerms?: string;
  scopeSummary?: string;
  terminatedAt?: Date | null;
  procurementProcessId?: string;
  parentContractId?: string;
  notes?: string;
};

type UpdateContractInput = {
  title?: string;
  description?: string;
  signatureDate?: Date;
  contractType?: ContractType;
  startDate?: Date;
  endDate?: Date;
  currentValue?: number;
  status?: ContractStatus;
  statusReason?: string | null;
  autoRenewal?: boolean;
  paymentTerms?: string;
  scopeSummary?: string;
  terminatedAt?: Date | null;
  procurementProcessId?: string | null;
  parentContractId?: string | null;
  notes?: string;
};

type ContractNumberPattern = {
  prefix: string;
  separator: "-" | "/";
  order: "year-first" | "sequence-first";
  sequenceWidth: number;
};

function parseContractNumberPattern(
  contractNumber: string,
  year: number,
): (ContractNumberPattern & { sequence: number }) | null {
  const normalized = contractNumber.trim().toUpperCase();
  const yearToken = String(year);
  const patterns: Array<{
    regex: RegExp;
    order: ContractNumberPattern["order"];
  }> = [
    {
      regex: /^(?<prefix>[A-Z]+-)?(?<year>\d{4})(?<separator>[-/])(?<sequence>\d{1,6})$/,
      order: "year-first",
    },
    {
      regex: /^(?<prefix>[A-Z]+-)?(?<sequence>\d{1,6})(?<separator>[-/])(?<year>\d{4})$/,
      order: "sequence-first",
    },
  ];

  for (const pattern of patterns) {
    const match = normalized.match(pattern.regex);

    if (!match?.groups || match.groups.year !== yearToken) {
      continue;
    }

      const sequenceToken = match.groups.sequence;

      if (!sequenceToken) {
        continue;
      }

      const sequence = Number(sequenceToken);

    if (!Number.isInteger(sequence) || sequence <= 0) {
      continue;
    }

    return {
      prefix: (match.groups.prefix ?? "CT-").replace(/-?$/, "-"),
      separator: (match.groups.separator as "-" | "/") ?? "-",
      order: pattern.order,
        sequenceWidth: Math.max(3, sequenceToken.length),
      sequence,
    };
  }

  return null;
}

function findNextAvailableSequence(usedSequences: number[]) {
  const used = new Set(usedSequences.filter((value) => Number.isInteger(value) && value > 0));
  let sequence = 1;

  while (used.has(sequence)) {
    sequence += 1;
  }

  return sequence;
}

function buildSuggestedContractNumber(
  pattern: ContractNumberPattern,
  year: number,
  sequence: number,
) {
  const sequenceToken = String(sequence).padStart(pattern.sequenceWidth, "0");

  if (pattern.order === "sequence-first") {
    return `${pattern.prefix}${sequenceToken}${pattern.separator}${year}`;
  }

  return `${pattern.prefix}${year}${pattern.separator}${sequenceToken}`;
}

function requiresStatusReason(status: ContractStatus) {
  return status === ContractStatus.RESCINDIDO || status === ContractStatus.ANULADO;
}

async function validateContractRelations(data: {
  contractType: ContractType;
  parentContractId?: string | null | undefined;
  procurementProcessId?: string | null | undefined;
  currentContractId?: string | undefined;
}) {
  if (data.contractType === ContractType.VINCULADO && !data.parentContractId) {
    throw new Error("Contratos vinculados exigem contrato pai.");
  }

  if (data.contractType === ContractType.PRINCIPAL && data.parentContractId) {
    throw new Error("Contratos principais não podem ter contrato pai.");
  }

  if (data.parentContractId) {
    if (data.currentContractId && data.parentContractId === data.currentContractId) {
      throw new Error("O contrato não pode ser pai de si mesmo.");
    }

    const parentContract = await contractRepository.findById(data.parentContractId);

    if (!parentContract) {
      throw new Error("Contrato pai não encontrado.");
    }

    if (parentContract.contractType !== ContractType.PRINCIPAL) {
      throw new Error("O contrato pai deve ser um contrato principal.");
    }
  }

  if (data.procurementProcessId) {
    const procurementProcess = await contractRepository.findProcurementProcessById(
      data.procurementProcessId,
    );

    if (!procurementProcess) {
      throw new Error("Certame não encontrado.");
    }

    if (procurementProcess.status === ProcurementStatus.CANCELLED) {
      throw new Error("Contratos não podem ser vinculados a certames cancelados.");
    }
  }
}

export const contractService = {
  async suggestNextContractNumber(referenceYear = new Date().getFullYear()) {
    const contractNumbers = await contractRepository.findAllContractNumbers();
    const parsedPatterns = contractNumbers
      .filter((contractNumber): contractNumber is string => typeof contractNumber === "string")
      .map((contractNumber) => parseContractNumberPattern(contractNumber, referenceYear))
      .filter((item): item is NonNullable<typeof item> => Boolean(item));

    const styleVotes = new Map<string, { pattern: ContractNumberPattern; count: number }>();

    for (const item of parsedPatterns) {
      const key = `${item.prefix}|${item.separator}|${item.order}|${item.sequenceWidth}`;
      const current = styleVotes.get(key);

      if (current) {
        current.count += 1;
      } else {
        styleVotes.set(key, {
          count: 1,
          pattern: {
            prefix: item.prefix,
            separator: item.separator,
            order: item.order,
            sequenceWidth: item.sequenceWidth,
          },
        });
      }
    }

    const chosenPattern =
      [...styleVotes.values()].sort((left, right) => {
        if (right.count !== left.count) {
          return right.count - left.count;
        }

        return right.pattern.sequenceWidth - left.pattern.sequenceWidth;
      })[0]?.pattern ?? {
        prefix: "CT-",
        separator: "-",
        order: "sequence-first",
        sequenceWidth: 3,
      };

    const usedSequences = parsedPatterns.map((item) => item.sequence);
    const nextSequence = findNextAvailableSequence(usedSequences);

    return {
      year: referenceYear,
      sequence: nextSequence,
      contractNumber: buildSuggestedContractNumber(chosenPattern, referenceYear, nextSequence),
    };
  },

  async create(data: CreateContractInput, actorUserId: string) {
    if (data.startDate > data.endDate) {
      throw new Error("A data de início não pode ser posterior à data de fim.");
    }

    if (data.terminatedAt && data.terminatedAt < data.startDate) {
      throw new Error("A data de encerramento não pode ser anterior à data de início.");
    }

    const existing = await contractRepository.findByContractNumber(data.contractNumber);

    if (existing) {
      throw new Error("Já existe um contrato com este número.");
    }

    const status = data.status ?? ContractStatus.ATIVO;

    if (requiresStatusReason(status) && !data.statusReason?.trim()) {
      throw new Error("O motivo é obrigatório para contratos rescindidos ou anulados.");
    }

    await validateContractRelations({
      contractType: data.contractType,
      parentContractId: data.parentContractId,
      procurementProcessId: data.procurementProcessId,
    });

    const createPayload = {
      contractNumber: data.contractNumber,
      title: data.title,
      contractType: data.contractType,
      startDate: data.startDate,
      endDate: data.endDate,
      status,
      ...(data.description !== undefined && { description: data.description }),
      ...(data.signatureDate !== undefined && { signatureDate: data.signatureDate }),
      ...(data.currentValue !== undefined && { currentValue: data.currentValue }),
      ...(data.statusReason !== undefined && { statusReason: data.statusReason }),
      ...(data.autoRenewal !== undefined && { autoRenewal: data.autoRenewal }),
      ...(data.paymentTerms !== undefined && { paymentTerms: data.paymentTerms }),
      ...(data.scopeSummary !== undefined && { scopeSummary: data.scopeSummary }),
      ...(data.terminatedAt !== undefined && { terminatedAt: data.terminatedAt }),
      ...(data.procurementProcessId !== undefined && {
        procurementProcessId: data.procurementProcessId,
      }),
      ...(data.parentContractId !== undefined && {
        parentContractId: data.parentContractId,
      }),
      ...(data.notes !== undefined && { notes: data.notes }),
    };

    const contract =
      data.contractType === ContractType.PRINCIPAL
        ? await (async () => {
            const defaultContractingPartner =
              await contractRepository.findDefaultContractingPartner();

            if (!defaultContractingPartner) {
              throw new Error(
                "Parceiro contratante padrão da AMN não encontrado. Cadastre o parceiro institucional antes de criar um contrato principal.",
              );
            }

            return contractRepository.createWithDefaultContractingParty(
              createPayload,
              defaultContractingPartner.id,
            );
          })()
        : await contractRepository.create(createPayload);

    await Promise.all([
      auditLogRepository.create({
        entityType: AuditEntityType.CONTRACT,
        entityId: contract.id,
        action: AuditAction.CREATE,
        userId: actorUserId,
        description: "Contrato criado",
        changes: contract,
      }),
      contractEventRepository.create({
        contractId: contract.id,
        type: ContractEventType.CONTRACT_CREATED,
        referenceType: ReferenceType.CONTRACT,
        referenceId: contract.id,
        description: `Contrato ${contract.contractNumber ?? contract.id} criado.`,
      }),
    ]);

    return contract;
  },

  async list() {
    return contractRepository.findAll();
  },

  async findById(id: string) {
    const contract = await contractRepository.findById(id);

    if (!contract) {
      throw new Error("Contrato não encontrado.");
    }

    return contract;
  },

  async update(id: string, data: UpdateContractInput, actorUserId: string) {
    const existingContract = await contractRepository.findById(id);

    if (!existingContract) {
      throw new Error("Contrato não encontrado.");
    }

    const nextStartDate = data.startDate ?? existingContract.startDate;
    const nextEndDate = data.endDate ?? existingContract.endDate;
    const nextContractType = data.contractType ?? existingContract.contractType;
    const nextParentContractId =
      data.parentContractId !== undefined
        ? data.parentContractId
        : existingContract.parentContractId;
    const nextStatus = data.status ?? existingContract.status;
    const nextStatusReason =
      data.statusReason !== undefined ? data.statusReason : existingContract.statusReason;
    const nextTerminatedAt =
      data.terminatedAt !== undefined ? data.terminatedAt : existingContract.terminatedAt;

    if (nextStartDate > nextEndDate) {
      throw new Error("A data de início não pode ser posterior à data de fim.");
    }

    if (nextTerminatedAt && nextTerminatedAt < nextStartDate) {
      throw new Error("A data de encerramento não pode ser anterior à data de início.");
    }

    if (requiresStatusReason(nextStatus) && !nextStatusReason?.trim()) {
      throw new Error("O motivo é obrigatório para contratos rescindidos ou anulados.");
    }

    await validateContractRelations({
      contractType: nextContractType,
      parentContractId: nextParentContractId,
      procurementProcessId:
        data.procurementProcessId !== undefined
          ? data.procurementProcessId
          : existingContract.procurementProcessId,
      currentContractId: id,
    });

    const updatedContract = await contractRepository.update(id, data);

    await Promise.all([
      auditLogRepository.create({
        entityType: AuditEntityType.CONTRACT,
        entityId: updatedContract.id,
        action: AuditAction.UPDATE,
        userId: actorUserId,
        description: "Contrato atualizado",
        changes: {
          previous: existingContract,
          current: updatedContract,
        },
      }),
      contractEventRepository.create({
        contractId: updatedContract.id,
        type: ContractEventType.CONTRACT_UPDATED,
        referenceType: ReferenceType.CONTRACT,
        referenceId: updatedContract.id,
        description: `Contrato ${
          updatedContract.contractNumber ?? updatedContract.id
        } atualizado.`,
      }),
    ]);

    return updatedContract;
  },
};
