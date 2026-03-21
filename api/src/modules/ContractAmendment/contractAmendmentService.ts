import { prisma } from "../../config/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";
import {
  AmendmentAdjustType,
  AmendmentType,
  AuditAction,
  AuditEntityType,
  ContractEventType,
  ContractStatus,
  ReferenceType,
} from "../../generated/prisma/enums.js";
import { auditLogRepository } from "../AuditLog/auditLogRepository.js";
import { contractRepository } from "../Contract/contractRepository.js";
import { contractAmendmentRepository } from "./contractAmendmentRepository.js";
import type {
  CreateContractAmendmentInput,
  UpdateContractAmendmentInput,
} from "./contractAmendmentSchemas.js";

type PrimitiveAdjustValue = string | number | boolean | null;

function formatDisplayValue(value: PrimitiveAdjustValue) {
  if (value === null) {
    return "vazio";
  }

  if (typeof value === "boolean") {
    return value ? "sim" : "não";
  }

  return String(value);
}

function validateAmendmentDates(data: {
  signatureDate?: Date | null | undefined;
  effectiveDate?: Date | null | undefined;
}) {
  if (
    data.signatureDate &&
    data.effectiveDate &&
    data.effectiveDate < data.signatureDate
  ) {
    throw new Error("effectiveDate cannot be earlier than signatureDate");
  }
}

function ensureNoDuplicatedAdjustTypes(
  adjusts: CreateContractAmendmentInput["adjusts"],
) {
  const seen = new Set<AmendmentAdjustType>();

  for (const adjust of adjusts) {
    if (adjust.adjustType === AmendmentAdjustType.OTHER) {
      continue;
    }

    if (seen.has(adjust.adjustType)) {
      throw new Error(`Duplicated adjustType is not allowed: ${adjust.adjustType}`);
    }

    seen.add(adjust.adjustType);
  }
}

function parseDateValue(
  value: PrimitiveAdjustValue | undefined,
  fieldName: string,
) {
  if (typeof value !== "string") {
    throw new Error(`${fieldName} adjust must receive an ISO date string`);
  }

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`${fieldName} adjust must receive a valid ISO date string`);
  }

  return parsed;
}

function parseNumberValue(
  value: PrimitiveAdjustValue | undefined,
  fieldName: string,
) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${fieldName} adjust must receive a finite number`);
  }

  return value;
}

function parseBooleanValue(
  value: PrimitiveAdjustValue | undefined,
  fieldName: string,
) {
  if (typeof value !== "boolean") {
    throw new Error(`${fieldName} adjust must receive a boolean value`);
  }

  return value;
}

function parseContractStatusValue(value: PrimitiveAdjustValue | undefined) {
  if (typeof value !== "string") {
    throw new Error("STATUS adjust must receive a contract status");
  }

  if (!Object.values(ContractStatus).includes(value as ContractStatus)) {
    throw new Error("STATUS adjust must receive a valid contract status");
  }

  return value as ContractStatus;
}

function extractPreviousValue(
  contract: Awaited<ReturnType<typeof contractRepository.findById>>,
  adjustType: AmendmentAdjustType,
): PrimitiveAdjustValue {
  if (!contract) {
    return null;
  }

  switch (adjustType) {
    case AmendmentAdjustType.START_DATE:
      return contract.startDate.toISOString();
    case AmendmentAdjustType.END_DATE:
      return contract.endDate.toISOString();
    case AmendmentAdjustType.CURRENT_VALUE:
      return contract.currentValue ? Number(contract.currentValue.toString()) : null;
    case AmendmentAdjustType.STATUS:
      return contract.status;
    case AmendmentAdjustType.AUTO_RENEWAL:
      return contract.autoRenewal ?? null;
    case AmendmentAdjustType.PAYMENT_TERMS:
      return contract.paymentTerms ?? null;
    case AmendmentAdjustType.SCOPE_SUMMARY:
      return contract.scopeSummary ?? null;
    case AmendmentAdjustType.TERMINATION_DATE:
      return contract.terminatedAt ? contract.terminatedAt.toISOString() : null;
    case AmendmentAdjustType.OTHER:
      return null;
  }
}

function buildApplicationPlan(
  contract: NonNullable<Awaited<ReturnType<typeof contractRepository.findById>>>,
  amendmentNumber: number,
  adjusts: CreateContractAmendmentInput["adjusts"],
) {
  const contractPatch: Prisma.ContractUpdateInput = {};
  const effectEvents: Array<{
    type: ContractEventType;
    description: string;
  }> = [];

  const normalizedAdjusts = adjusts.map((adjust) => {
    const previousValue =
      adjust.previousValue !== undefined
        ? adjust.previousValue
        : extractPreviousValue(contract, adjust.adjustType);
    const newValue =
      adjust.newValue !== undefined ? adjust.newValue : previousValue ?? null;

    switch (adjust.adjustType) {
      case AmendmentAdjustType.START_DATE: {
        const nextStartDate = parseDateValue(newValue, "START_DATE");
        contractPatch.startDate = nextStartDate;
        effectEvents.push({
          type: ContractEventType.AMENDMENT_APPLIED,
          description: `Data de início do contrato alterada de ${formatDisplayValue(
            previousValue,
          )} para ${formatDisplayValue(newValue)} via aditivo A-${String(
            amendmentNumber,
          ).padStart(3, "0")}.`,
        });
        break;
      }
      case AmendmentAdjustType.END_DATE: {
        const nextEndDate = parseDateValue(newValue, "END_DATE");
        contractPatch.endDate = nextEndDate;
        effectEvents.push({
          type:
            typeof previousValue === "string" &&
            nextEndDate > new Date(previousValue)
              ? ContractEventType.CONTRACT_RENEWED
              : ContractEventType.AMENDMENT_APPLIED,
          description: `Prazo contratual alterado de ${formatDisplayValue(
            previousValue,
          )} para ${formatDisplayValue(newValue)} via aditivo A-${String(
            amendmentNumber,
          ).padStart(3, "0")}.`,
        });
        break;
      }
      case AmendmentAdjustType.CURRENT_VALUE: {
        const nextCurrentValue = parseNumberValue(newValue, "CURRENT_VALUE");
        contractPatch.currentValue = new Prisma.Decimal(nextCurrentValue);
        effectEvents.push({
          type: ContractEventType.CONTRACT_VALUE_CHANGED,
          description: `Valor atual do contrato alterado de ${formatDisplayValue(
            previousValue,
          )} para ${formatDisplayValue(newValue)} via aditivo A-${String(
            amendmentNumber,
          ).padStart(3, "0")}.`,
        });
        break;
      }
      case AmendmentAdjustType.STATUS: {
        const nextStatus = parseContractStatusValue(newValue);
        contractPatch.status = nextStatus;
        effectEvents.push({
          type: ContractEventType.AMENDMENT_APPLIED,
          description: `Status do contrato alterado de ${formatDisplayValue(
            previousValue,
          )} para ${formatDisplayValue(newValue)} via aditivo A-${String(
            amendmentNumber,
          ).padStart(3, "0")}.`,
        });
        break;
      }
      case AmendmentAdjustType.AUTO_RENEWAL: {
        contractPatch.autoRenewal = parseBooleanValue(newValue, "AUTO_RENEWAL");
        effectEvents.push({
          type: ContractEventType.AMENDMENT_APPLIED,
          description: `Renovação automática ajustada de ${formatDisplayValue(
            previousValue,
          )} para ${formatDisplayValue(newValue)} via aditivo A-${String(
            amendmentNumber,
          ).padStart(3, "0")}.`,
        });
        break;
      }
      case AmendmentAdjustType.PAYMENT_TERMS: {
        if (typeof newValue !== "string") {
          throw new Error("PAYMENT_TERMS adjust must receive a string");
        }

        contractPatch.paymentTerms = newValue;
        effectEvents.push({
          type: ContractEventType.AMENDMENT_APPLIED,
          description: `Condições de pagamento atualizadas via aditivo A-${String(
            amendmentNumber,
          ).padStart(3, "0")}.`,
        });
        break;
      }
      case AmendmentAdjustType.SCOPE_SUMMARY: {
        if (typeof newValue !== "string") {
          throw new Error("SCOPE_SUMMARY adjust must receive a string");
        }

        contractPatch.scopeSummary = newValue;
        effectEvents.push({
          type: ContractEventType.AMENDMENT_APPLIED,
          description: `Resumo de escopo atualizado via aditivo A-${String(
            amendmentNumber,
          ).padStart(3, "0")}.`,
        });
        break;
      }
      case AmendmentAdjustType.TERMINATION_DATE: {
        const nextTerminationDate = parseDateValue(
          newValue,
          "TERMINATION_DATE",
        );
        contractPatch.terminatedAt = nextTerminationDate;
        if (!adjusts.some((item) => item.adjustType === AmendmentAdjustType.STATUS)) {
          contractPatch.status = ContractStatus.RESCINDIDO;
        }
        effectEvents.push({
          type: ContractEventType.CONTRACT_TERMINATED,
          description: `Contrato rescindido com data de término em ${formatDisplayValue(
            newValue,
          )} via aditivo A-${String(amendmentNumber).padStart(3, "0")}.`,
        });
        break;
      }
      case AmendmentAdjustType.OTHER:
        effectEvents.push({
          type: ContractEventType.OTHER,
          description: `Ajuste complementar registrado via aditivo A-${String(
            amendmentNumber,
          ).padStart(3, "0")}.`,
        });
        break;
    }

    return {
      adjustType: adjust.adjustType,
      previousValue,
      newValue,
      notes: adjust.notes,
    };
  });

  return {
    contractPatch,
    normalizedAdjusts,
    effectEvents,
  };
}

function withImplicitAdjusts(
  contract: NonNullable<Awaited<ReturnType<typeof contractRepository.findById>>>,
  amendmentType: AmendmentType,
  effectiveDateIso: string,
  adjusts: CreateContractAmendmentInput["adjusts"],
) {
  if (amendmentType !== AmendmentType.RENEWAL) {
    return adjusts;
  }

  const alreadyAdjustsEndDate = adjusts.some(
    (adjust) => adjust.adjustType === AmendmentAdjustType.END_DATE,
  );

  if (alreadyAdjustsEndDate) {
    return adjusts;
  }

  return [
    ...adjusts,
    {
      adjustType: AmendmentAdjustType.END_DATE,
      previousValue: contract.endDate.toISOString(),
      newValue: effectiveDateIso,
      notes:
        "Ajuste automático de vigência aplicado a partir da data efetiva do aditivo de renovação.",
    },
  ];
}

export const contractAmendmentService = {
  async create(
    contractId: string,
    data: CreateContractAmendmentInput,
    actorUserId: string,
  ) {
    const contract = await contractRepository.findById(contractId);

    if (!contract) {
      throw new Error("Contract not found");
    }

    const existingAmendment =
      await contractAmendmentRepository.findByContractIdAndAmendmentNumber(
        contractId,
        data.amendmentNumber,
      );

    if (existingAmendment) {
      throw new Error("Contract amendment number already exists");
    }

    const signatureDate =
      data.signatureDate !== undefined ? new Date(data.signatureDate) : undefined;
    const effectiveDate = new Date(data.effectiveDate);

    validateAmendmentDates({
      signatureDate,
      effectiveDate,
    });

    const normalizedInputAdjusts = withImplicitAdjusts(
      contract,
      data.type,
      effectiveDate.toISOString(),
      data.adjusts,
    );

    ensureNoDuplicatedAdjustTypes(normalizedInputAdjusts);

    const { contractPatch, normalizedAdjusts, effectEvents } = buildApplicationPlan(
      contract,
      data.amendmentNumber,
      normalizedInputAdjusts,
    );

    const amendment = await prisma.$transaction(async (tx) => {
      const createdAmendment = await tx.amendment.create({
        data: {
          contractId,
          amendmentNumber: data.amendmentNumber,
          ...(data.title !== undefined && { title: data.title }),
          type: data.type,
          effectiveDate,
          ...(signatureDate !== undefined && { signatureDate }),
          description: data.description,
          ...(data.notes !== undefined && { notes: data.notes }),
        },
      });

      if (normalizedAdjusts.length > 0) {
        const adjustRows = normalizedAdjusts.map((adjust) => {
          const row: Prisma.AmendmentAdjustCreateManyInput = {
            amendmentId: createdAmendment.id,
            adjustType: adjust.adjustType,
          };

          if (adjust.previousValue !== undefined) {
            row.previousValue =
              adjust.previousValue === null
                ? Prisma.JsonNull
                : adjust.previousValue;
          }

          if (adjust.newValue !== undefined) {
            row.newValue =
              adjust.newValue === null ? Prisma.JsonNull : adjust.newValue;
          }

          if (adjust.notes !== undefined) {
            row.notes = adjust.notes;
          }

          return row;
        });

        await tx.amendmentAdjust.createMany({
          data: adjustRows,
        });
      }

      if (Object.keys(contractPatch).length > 0) {
        await tx.contract.update({
          where: { id: contractId },
          data: contractPatch,
        });
      }

      await tx.contractEvent.createMany({
        data: [
          {
            contractId,
            type: ContractEventType.AMENDMENT_CREATED,
            referenceType: ReferenceType.AMENDMENT,
            referenceId: createdAmendment.id,
            description: `Aditivo A-${String(data.amendmentNumber).padStart(
              3,
              "0",
            )} criado para o contrato ${contract.contractNumber ?? contract.id}.`,
          },
          {
            contractId,
            type: ContractEventType.AMENDMENT_APPLIED,
            referenceType: ReferenceType.AMENDMENT,
            referenceId: createdAmendment.id,
            description: `Aditivo A-${String(data.amendmentNumber).padStart(
              3,
              "0",
            )} aplicado ao contrato ${contract.contractNumber ?? contract.id}.`,
          },
          ...effectEvents.map((event) => ({
            contractId,
            type: event.type,
            referenceType: ReferenceType.AMENDMENT,
            referenceId: createdAmendment.id,
            description: event.description,
          })),
        ],
      });

      return tx.amendment.findUniqueOrThrow({
        where: { id: createdAmendment.id },
        include: contractAmendmentRepository.amendmentInclude,
      });
    });

    await auditLogRepository.create({
      entityType: AuditEntityType.AMENDMENT,
      entityId: amendment.id,
      action: AuditAction.CREATE,
      userId: actorUserId,
      description: "Amendment created and applied to contract",
      changes: {
        contractId,
        amendmentId: amendment.id,
        amendmentNumber: amendment.amendmentNumber,
        type: amendment.type,
        adjusts: amendment.adjusts,
      },
    });

    return amendment;
  },

  async listByContractId(contractId: string) {
    const contract = await contractRepository.findById(contractId);

    if (!contract) {
      throw new Error("Contract not found");
    }

    return contractAmendmentRepository.findAllByContractId(contractId);
  },

  async findById(contractId: string, amendmentId: string) {
    const contract = await contractRepository.findById(contractId);

    if (!contract) {
      throw new Error("Contract not found");
    }

    const amendment = await contractAmendmentRepository.findById(amendmentId);

    if (!amendment || amendment.contractId !== contractId) {
      throw new Error("Contract amendment not found");
    }

    return amendment;
  },

  async update(
    contractId: string,
    amendmentId: string,
    data: UpdateContractAmendmentInput,
    actorUserId: string,
  ) {
    const amendment = await this.findById(contractId, amendmentId);

    if (
      data.amendmentNumber !== undefined &&
      data.amendmentNumber !== amendment.amendmentNumber
    ) {
      const amendmentWithSameNumber =
        await contractAmendmentRepository.findByContractIdAndAmendmentNumber(
          contractId,
          data.amendmentNumber,
        );

      if (amendmentWithSameNumber && amendmentWithSameNumber.id !== amendmentId) {
        throw new Error("Contract amendment number already exists");
      }
    }

    validateAmendmentDates({
      signatureDate:
        data.signatureDate !== undefined
          ? new Date(data.signatureDate)
          : amendment.signatureDate,
      effectiveDate:
        data.effectiveDate !== undefined
          ? new Date(data.effectiveDate)
          : amendment.effectiveDate,
    });

    const updatedAmendment = await contractAmendmentRepository.updateMetadata(
      amendmentId,
      data,
    );

    await auditLogRepository.create({
      entityType: AuditEntityType.AMENDMENT,
      entityId: updatedAmendment.id,
      action: AuditAction.UPDATE,
      userId: actorUserId,
      description: "Amendment metadata updated",
      changes: {
        previous: amendment,
        current: updatedAmendment,
      },
    });

    return updatedAmendment;
  },
};
