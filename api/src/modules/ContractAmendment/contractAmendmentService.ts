import { prisma } from "../../config/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";
import {
  AmendmentAdjustmentType,
  AuditAction,
  AuditEntityType,
  ContractEventType,
  ContractLandmarkType,
  ContractStatus,
  ReferenceType,
} from "../../generated/prisma/enums.js";
import { auditLogRepository } from "../AuditLog/auditLogRepository.js";
import { contractRepository } from "../Contract/contractRepository.js";
import { contractAmendmentRepository } from "./contractAmendmentRepository.js";
import type {
  AmendmentAdjustmentInput,
  CreateContractAmendmentInput,
  UpdateContractAmendmentInput,
} from "./contractAmendmentSchemas.js";

type ContractRecord = NonNullable<
  Awaited<ReturnType<typeof contractRepository.findById>>
>;

type ProductRecord = Awaited<ReturnType<typeof prisma.product.findUnique>>;

type ApplicationPlan = {
  contractPatch: Prisma.ContractUpdateInput;
  landmarks: Prisma.ContractLandmarkCreateManyInput[];
  contractEvents: Array<{
    type: ContractEventType;
    description: string;
  }>;
  effectSummaries: string[];
  productLinksToCreate: string[];
  productLinksToRemove: string[];
  normalizedAdjustments: Array<{
    adjustType: AmendmentAdjustmentType;
    parameters: Prisma.InputJsonValue;
    effectSummary?: string;
  }>;
};

function toDate(value: string, fieldName: string) {
  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`${fieldName} must be a valid ISO date string`);
  }

  return parsed;
}

function formatDate(value: Date | string) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(typeof value === "string" ? new Date(value) : value);
}

function formatPercentage(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 4,
  }).format(value);
}

function decimalToNumber(value: Prisma.Decimal | null | undefined) {
  return value ? Number(value.toString()) : null;
}

function asString(value: unknown) {
  return typeof value === "string" ? value : null;
}

function asNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function asBoolean(value: unknown) {
  return typeof value === "boolean" ? value : null;
}

type MutableContractState = {
  startDate: Date;
  endDate: Date;
  currentValue: number | null;
  status: ContractStatus;
  statusReason: string | null;
  terminatedAt: Date | null;
  autoRenewal: boolean | null;
  paymentTerms: string | null;
  scopeSummary: string | null;
};

function buildMutableContractState(contract: ContractRecord): MutableContractState {
  return {
    startDate: new Date(contract.startDate),
    endDate: new Date(contract.endDate),
    currentValue: decimalToNumber(contract.currentValue),
    status: contract.status,
    statusReason: contract.statusReason ?? null,
    terminatedAt: contract.terminatedAt ? new Date(contract.terminatedAt) : null,
    autoRenewal: contract.autoRenewal ?? null,
    paymentTerms: contract.paymentTerms ?? null,
    scopeSummary: contract.scopeSummary ?? null,
  };
}

function buildContractPatchFromState(
  contract: ContractRecord,
  state: MutableContractState,
): Prisma.ContractUpdateInput {
  const patch: Prisma.ContractUpdateInput = {};

  if (contract.startDate.getTime() !== state.startDate.getTime()) {
    patch.startDate = state.startDate;
  }

  if (contract.endDate.getTime() !== state.endDate.getTime()) {
    patch.endDate = state.endDate;
  }

  if (decimalToNumber(contract.currentValue) !== state.currentValue) {
    patch.currentValue = state.currentValue;
  }

  if (contract.status !== state.status) {
    patch.status = state.status;
  }

  if ((contract.statusReason ?? null) !== state.statusReason) {
    patch.statusReason = state.statusReason;
  }

  if (
    (contract.terminatedAt?.getTime() ?? null) !==
    (state.terminatedAt?.getTime() ?? null)
  ) {
    patch.terminatedAt = state.terminatedAt;
  }

  if ((contract.autoRenewal ?? null) !== state.autoRenewal) {
    patch.autoRenewal = state.autoRenewal;
  }

  if ((contract.paymentTerms ?? null) !== state.paymentTerms) {
    patch.paymentTerms = state.paymentTerms;
  }

  if ((contract.scopeSummary ?? null) !== state.scopeSummary) {
    patch.scopeSummary = state.scopeSummary;
  }

  return patch;
}

function materializeContractRecord(
  contract: ContractRecord,
  state: MutableContractState,
): ContractRecord {
  return {
    ...contract,
    startDate: state.startDate,
    endDate: state.endDate,
    currentValue:
      state.currentValue === null ? null : new Prisma.Decimal(state.currentValue),
    status: state.status,
    statusReason: state.statusReason,
    terminatedAt: state.terminatedAt,
    autoRenewal: state.autoRenewal,
    paymentTerms: state.paymentTerms,
    scopeSummary: state.scopeSummary,
  };
}

function buildLegacyAdjust(
  adjustment: {
    adjustType: AmendmentAdjustmentType;
    parameters: Record<string, unknown>;
    effectSummary: string | null;
  },
  amendmentId: string,
  index: number,
) {
  switch (adjustment.adjustType) {
    case AmendmentAdjustmentType.TERM_EXTENSION:
      return {
        id: `${amendmentId}:${index}`,
        adjustType: "END_DATE",
        previousValue: adjustment.parameters.previousEndDate ?? null,
        newValue: adjustment.parameters.newEndDate ?? null,
        notes: adjustment.parameters.reason ?? adjustment.effectSummary ?? null,
      };
    case AmendmentAdjustmentType.PRICE_ADJUSTMENT:
      return {
        id: `${amendmentId}:${index}`,
        adjustType: "CURRENT_VALUE",
        previousValue: adjustment.parameters.baseCurrentValue ?? null,
        newValue: adjustment.parameters.percentage ?? null,
        notes: adjustment.parameters.notes ?? adjustment.effectSummary ?? null,
      };
    case AmendmentAdjustmentType.TERMINATION:
      return {
        id: `${amendmentId}:${index}`,
        adjustType: "TERMINATION_DATE",
        previousValue: adjustment.parameters.previousTerminationDate ?? null,
        newValue: adjustment.parameters.terminationDate ?? null,
        notes: adjustment.parameters.reason ?? adjustment.effectSummary ?? null,
      };
    case AmendmentAdjustmentType.SERVICE_ADDITION:
      return {
        id: `${amendmentId}:${index}`,
        adjustType: "OTHER",
        previousValue: null,
        newValue: adjustment.parameters.productId ?? null,
        notes: adjustment.effectSummary ?? null,
      };
    case AmendmentAdjustmentType.SERVICE_REMOVAL:
      return {
        id: `${amendmentId}:${index}`,
        adjustType: "OTHER",
        previousValue: adjustment.parameters.productId ?? null,
        newValue: null,
        notes: adjustment.effectSummary ?? null,
      };
    case AmendmentAdjustmentType.SCOPE_CHANGE:
      return {
        id: `${amendmentId}:${index}`,
        adjustType: "SCOPE_SUMMARY",
        previousValue: adjustment.parameters.previousScopeSummary ?? null,
        newValue: adjustment.parameters.scopeSummary ?? null,
        notes: adjustment.effectSummary ?? null,
      };
    case AmendmentAdjustmentType.PAYMENT_TERMS_CHANGE:
      return {
        id: `${amendmentId}:${index}`,
        adjustType: "PAYMENT_TERMS",
        previousValue: adjustment.parameters.previousPaymentTerms ?? null,
        newValue: adjustment.parameters.paymentTerms ?? null,
        notes: adjustment.effectSummary ?? null,
      };
    case AmendmentAdjustmentType.AUTO_RENEWAL_CHANGE:
      return {
        id: `${amendmentId}:${index}`,
        adjustType: "AUTO_RENEWAL",
        previousValue: adjustment.parameters.previousAutoRenewal ?? null,
        newValue: adjustment.parameters.autoRenewal ?? null,
        notes: adjustment.effectSummary ?? null,
      };
    case AmendmentAdjustmentType.START_DATE_CHANGE:
      return {
        id: `${amendmentId}:${index}`,
        adjustType: "START_DATE",
        previousValue: adjustment.parameters.previousStartDate ?? null,
        newValue: adjustment.parameters.newStartDate ?? null,
        notes: adjustment.effectSummary ?? null,
      };
    case AmendmentAdjustmentType.OTHER:
      return {
        id: `${amendmentId}:${index}`,
        adjustType: "OTHER",
        previousValue: null,
        newValue: adjustment.parameters.label ?? null,
        notes: adjustment.parameters.details ?? adjustment.effectSummary ?? null,
      };
  }
}

function presentAmendment(
  amendment: Awaited<ReturnType<typeof contractAmendmentRepository.findById>>,
) {
  if (!amendment) {
    return amendment;
  }

  const sortedEffectiveDates = amendment.adjustments
    .map((adjustment) => {
      const parameters = adjustment.parameters as Record<string, unknown>;
      return typeof parameters.effectiveDate === "string"
        ? parameters.effectiveDate
        : null;
    })
    .filter((value): value is string => Boolean(value))
    .sort();

  const description =
    amendment.adjustments
      .map((adjustment) => adjustment.effectSummary)
      .filter((value): value is string => Boolean(value))
      .join(" | ") || null;

  return {
    ...amendment,
    title: `Aditivo A-${String(amendment.amendmentNumber).padStart(3, "0")}`,
    type:
      amendment.adjustments.length === 1
        ? amendment.adjustments[0]!.adjustType
        : "MULTI_ADJUSTMENT",
    description,
    effectiveDate: sortedEffectiveDates[0] ?? amendment.signatureDate.toISOString(),
    documents: amendment.referencedDocuments,
    adjusts: amendment.adjustments.map((adjustment, index) =>
      buildLegacyAdjust(
        {
          adjustType: adjustment.adjustType,
          parameters: adjustment.parameters as Record<string, unknown>,
          effectSummary: adjustment.effectSummary,
        },
        amendment.id,
        index,
      ),
    ),
  };
}

function ensureNoDuplicatedAdjustmentTypes(adjustments: AmendmentAdjustmentInput[]) {
  const repeatableTypes = new Set<AmendmentAdjustmentType>([
    AmendmentAdjustmentType.SERVICE_ADDITION,
    AmendmentAdjustmentType.SERVICE_REMOVAL,
    AmendmentAdjustmentType.OTHER,
  ]);
  const seen = new Set<AmendmentAdjustmentType>();

  for (const adjustment of adjustments) {
    if (repeatableTypes.has(adjustment.adjustType)) {
      continue;
    }

    if (seen.has(adjustment.adjustType)) {
      throw new Error(
        `Duplicated adjustment type is not allowed: ${adjustment.adjustType}`,
      );
    }

    seen.add(adjustment.adjustType);
  }
}

async function loadProductsById(adjustments: AmendmentAdjustmentInput[]) {
  const productIds = [
    ...new Set(
      adjustments
        .filter(
          (adjustment) =>
            adjustment.adjustType === AmendmentAdjustmentType.SERVICE_ADDITION ||
            adjustment.adjustType === AmendmentAdjustmentType.SERVICE_REMOVAL,
        )
        .map((adjustment) => adjustment.productId),
    ),
  ];

  if (productIds.length === 0) {
    return new Map<string, ProductRecord>();
  }

  const products = await prisma.product.findMany({
    where: {
      id: {
        in: productIds,
      },
    },
  });

  return new Map(products.map((product) => [product.id, product]));
}

function validateFinalContractDates(
  contract: ContractRecord,
  contractPatch: Prisma.ContractUpdateInput,
) {
  const startDate =
    contractPatch.startDate instanceof Date ? contractPatch.startDate : contract.startDate;
  const endDate =
    contractPatch.endDate instanceof Date ? contractPatch.endDate : contract.endDate;

  if (startDate > endDate) {
    throw new Error("Contract endDate cannot be earlier than startDate");
  }
}

function buildApplicationPlan(
  contract: ContractRecord,
  adjustments: AmendmentAdjustmentInput[],
  productsById: Map<string, ProductRecord>,
): ApplicationPlan {
  const contractPatch: Prisma.ContractUpdateInput = {};
  const landmarks: Prisma.ContractLandmarkCreateManyInput[] = [];
  const contractEvents: ApplicationPlan["contractEvents"] = [];
  const effectSummaries: string[] = [];
  const productLinksToCreate: string[] = [];
  const productLinksToRemove: string[] = [];
  const normalizedAdjustments: ApplicationPlan["normalizedAdjustments"] = [];

  for (const adjustment of adjustments) {
    const effectiveDate = toDate(
      adjustment.effectiveDate,
      "effectiveDate",
    );

    switch (adjustment.adjustType) {
      case AmendmentAdjustmentType.TERM_EXTENSION: {
        const newEndDate = toDate(adjustment.newEndDate, "newEndDate");
        const summary = `Prazo contratual alterado para ${formatDate(newEndDate)}.`;
        contractPatch.endDate = newEndDate;
        landmarks.push({
          contractId: contract.id,
          type: ContractLandmarkType.TERM_EXTENDED,
          effectiveDate,
          referenceType: ReferenceType.AMENDMENT,
          summary,
          payload: {
            previousEndDate: contract.endDate.toISOString(),
            newEndDate: newEndDate.toISOString(),
            reason: adjustment.reason ?? null,
          },
        });
        contractEvents.push({
          type:
            newEndDate > contract.endDate
              ? ContractEventType.CONTRACT_RENEWED
              : ContractEventType.AMENDMENT_APPLIED,
          description: summary,
        });
        effectSummaries.push(summary);
        normalizedAdjustments.push({
          adjustType: adjustment.adjustType,
          effectSummary: summary,
          parameters: {
            effectiveDate: adjustment.effectiveDate,
            previousEndDate: contract.endDate.toISOString(),
            newEndDate: adjustment.newEndDate,
            reason: adjustment.reason ?? null,
          },
        });
        break;
      }
      case AmendmentAdjustmentType.PRICE_ADJUSTMENT: {
        const summary = `Reajuste de ${formatPercentage(adjustment.percentage)}% registrado com produção de efeitos em ${formatDate(effectiveDate)}.`;
        landmarks.push({
          contractId: contract.id,
          type: ContractLandmarkType.PRICE_ADJUSTED,
          effectiveDate,
          referenceType: ReferenceType.AMENDMENT,
          summary,
          payload: {
            percentage: adjustment.percentage,
            baseCurrentValue: decimalToNumber(contract.currentValue),
            notes: adjustment.notes ?? null,
          },
        });
        contractEvents.push({
          type: ContractEventType.AMENDMENT_APPLIED,
          description: summary,
        });
        effectSummaries.push(summary);
        normalizedAdjustments.push({
          adjustType: adjustment.adjustType,
          effectSummary: summary,
          parameters: {
            effectiveDate: adjustment.effectiveDate,
            percentage: adjustment.percentage,
            baseCurrentValue: decimalToNumber(contract.currentValue),
            notes: adjustment.notes ?? null,
          },
        });
        break;
      }
      case AmendmentAdjustmentType.TERMINATION: {
        const terminationDate = toDate(
          adjustment.terminationDate,
          "terminationDate",
        );
        const summary = `Contrato rescindido em ${formatDate(terminationDate)}.`;
        contractPatch.terminatedAt = terminationDate;
        contractPatch.endDate = terminationDate;
        contractPatch.status = ContractStatus.RESCINDIDO;
        contractPatch.statusReason = adjustment.reason;
        landmarks.push({
          contractId: contract.id,
          type: ContractLandmarkType.TERMINATED,
          effectiveDate,
          referenceType: ReferenceType.AMENDMENT,
          summary,
          payload: {
            previousTerminationDate: contract.terminatedAt?.toISOString() ?? null,
            terminationDate: adjustment.terminationDate,
            reason: adjustment.reason,
          },
        });
        contractEvents.push({
          type: ContractEventType.CONTRACT_TERMINATED,
          description: summary,
        });
        effectSummaries.push(summary);
        normalizedAdjustments.push({
          adjustType: adjustment.adjustType,
          effectSummary: summary,
          parameters: {
            effectiveDate: adjustment.effectiveDate,
            previousEndDate: contract.endDate.toISOString(),
            previousStatus: contract.status,
            previousStatusReason: contract.statusReason ?? null,
            previousTerminationDate: contract.terminatedAt?.toISOString() ?? null,
            terminationDate: adjustment.terminationDate,
            reason: adjustment.reason,
          },
        });
        break;
      }
      case AmendmentAdjustmentType.SERVICE_ADDITION: {
        const product = productsById.get(adjustment.productId);

        if (!product) {
          throw new Error("Referenced product not found");
        }

        const summary = `Serviço ${product.name} acrescido à composição contratual.`;
        productLinksToCreate.push(product.id);
        landmarks.push({
          contractId: contract.id,
          type: ContractLandmarkType.SERVICE_ADDED,
          effectiveDate,
          referenceType: ReferenceType.AMENDMENT,
          summary,
          payload: {
            productId: product.id,
            productName: product.name,
            notes: adjustment.notes ?? null,
          },
        });
        contractEvents.push({
          type: ContractEventType.AMENDMENT_APPLIED,
          description: summary,
        });
        effectSummaries.push(summary);
        normalizedAdjustments.push({
          adjustType: adjustment.adjustType,
          effectSummary: summary,
          parameters: {
            effectiveDate: adjustment.effectiveDate,
            productId: product.id,
            productName: product.name,
            notes: adjustment.notes ?? null,
          },
        });
        break;
      }
      case AmendmentAdjustmentType.SERVICE_REMOVAL: {
        const product = productsById.get(adjustment.productId);

        if (!product) {
          throw new Error("Referenced product not found");
        }

        const summary = `Serviço ${product.name} removido da composição contratual.`;
        productLinksToRemove.push(product.id);
        landmarks.push({
          contractId: contract.id,
          type: ContractLandmarkType.SERVICE_REMOVED,
          effectiveDate,
          referenceType: ReferenceType.AMENDMENT,
          summary,
          payload: {
            productId: product.id,
            productName: product.name,
            notes: adjustment.notes ?? null,
          },
        });
        contractEvents.push({
          type: ContractEventType.AMENDMENT_APPLIED,
          description: summary,
        });
        effectSummaries.push(summary);
        normalizedAdjustments.push({
          adjustType: adjustment.adjustType,
          effectSummary: summary,
          parameters: {
            effectiveDate: adjustment.effectiveDate,
            productId: product.id,
            productName: product.name,
            notes: adjustment.notes ?? null,
          },
        });
        break;
      }
      case AmendmentAdjustmentType.SCOPE_CHANGE: {
        const summary = "Escopo contratual atualizado.";
        contractPatch.scopeSummary = adjustment.scopeSummary;
        landmarks.push({
          contractId: contract.id,
          type: ContractLandmarkType.SCOPE_CHANGED,
          effectiveDate,
          referenceType: ReferenceType.AMENDMENT,
          summary,
          payload: {
            previousScopeSummary: contract.scopeSummary ?? null,
            scopeSummary: adjustment.scopeSummary,
          },
        });
        contractEvents.push({
          type: ContractEventType.AMENDMENT_APPLIED,
          description: summary,
        });
        effectSummaries.push(summary);
        normalizedAdjustments.push({
          adjustType: adjustment.adjustType,
          effectSummary: summary,
          parameters: {
            effectiveDate: adjustment.effectiveDate,
            previousScopeSummary: contract.scopeSummary ?? null,
            scopeSummary: adjustment.scopeSummary,
          },
        });
        break;
      }
      case AmendmentAdjustmentType.PAYMENT_TERMS_CHANGE: {
        const summary = "Condições de pagamento atualizadas.";
        contractPatch.paymentTerms = adjustment.paymentTerms;
        landmarks.push({
          contractId: contract.id,
          type: ContractLandmarkType.PAYMENT_TERMS_CHANGED,
          effectiveDate,
          referenceType: ReferenceType.AMENDMENT,
          summary,
          payload: {
            previousPaymentTerms: contract.paymentTerms ?? null,
            paymentTerms: adjustment.paymentTerms,
          },
        });
        contractEvents.push({
          type: ContractEventType.AMENDMENT_APPLIED,
          description: summary,
        });
        effectSummaries.push(summary);
        normalizedAdjustments.push({
          adjustType: adjustment.adjustType,
          effectSummary: summary,
          parameters: {
            effectiveDate: adjustment.effectiveDate,
            previousPaymentTerms: contract.paymentTerms ?? null,
            paymentTerms: adjustment.paymentTerms,
          },
        });
        break;
      }
      case AmendmentAdjustmentType.AUTO_RENEWAL_CHANGE: {
        const summary = `Renovação automática ${adjustment.autoRenewal ? "habilitada" : "desabilitada"}.`;
        contractPatch.autoRenewal = adjustment.autoRenewal;
        landmarks.push({
          contractId: contract.id,
          type: ContractLandmarkType.AUTO_RENEWAL_CHANGED,
          effectiveDate,
          referenceType: ReferenceType.AMENDMENT,
          summary,
          payload: {
            previousAutoRenewal: contract.autoRenewal ?? null,
            autoRenewal: adjustment.autoRenewal,
          },
        });
        contractEvents.push({
          type: ContractEventType.AMENDMENT_APPLIED,
          description: summary,
        });
        effectSummaries.push(summary);
        normalizedAdjustments.push({
          adjustType: adjustment.adjustType,
          effectSummary: summary,
          parameters: {
            effectiveDate: adjustment.effectiveDate,
            previousAutoRenewal: contract.autoRenewal ?? null,
            autoRenewal: adjustment.autoRenewal,
          },
        });
        break;
      }
      case AmendmentAdjustmentType.START_DATE_CHANGE: {
        const newStartDate = toDate(
          adjustment.newStartDate,
          "newStartDate",
        );
        const summary = `Data inicial ajustada para ${formatDate(newStartDate)}.`;
        contractPatch.startDate = newStartDate;
        landmarks.push({
          contractId: contract.id,
          type: ContractLandmarkType.START_DATE_CHANGED,
          effectiveDate,
          referenceType: ReferenceType.AMENDMENT,
          summary,
          payload: {
            previousStartDate: contract.startDate.toISOString(),
            newStartDate: adjustment.newStartDate,
          },
        });
        contractEvents.push({
          type: ContractEventType.AMENDMENT_APPLIED,
          description: summary,
        });
        effectSummaries.push(summary);
        normalizedAdjustments.push({
          adjustType: adjustment.adjustType,
          effectSummary: summary,
          parameters: {
            effectiveDate: adjustment.effectiveDate,
            previousStartDate: contract.startDate.toISOString(),
            newStartDate: adjustment.newStartDate,
          },
        });
        break;
      }
      case AmendmentAdjustmentType.OTHER: {
        const summary = `${adjustment.label}: ${adjustment.details}`;
        landmarks.push({
          contractId: contract.id,
          type: ContractLandmarkType.OTHER,
          effectiveDate,
          referenceType: ReferenceType.AMENDMENT,
          summary,
          payload: {
            label: adjustment.label,
            details: adjustment.details,
          },
        });
        contractEvents.push({
          type: ContractEventType.OTHER,
          description: summary,
        });
        effectSummaries.push(summary);
        normalizedAdjustments.push({
          adjustType: adjustment.adjustType,
          effectSummary: summary,
          parameters: {
            effectiveDate: adjustment.effectiveDate,
            label: adjustment.label,
            details: adjustment.details,
          },
        });
        break;
      }
    }
  }

  validateFinalContractDates(contract, contractPatch);

  return {
    contractPatch,
    landmarks,
    contractEvents,
    effectSummaries,
    productLinksToCreate,
    productLinksToRemove,
    normalizedAdjustments,
  };
}

function buildRollbackPlan(
  contract: ContractRecord,
  storedAdjustments: Array<{
    adjustType: AmendmentAdjustmentType;
    parameters: Record<string, unknown>;
  }>,
) {
  const state = buildMutableContractState(contract);
  const productLinksToCreate: string[] = [];
  const productLinksToRemove: string[] = [];

  for (const adjustment of [...storedAdjustments].reverse()) {
    switch (adjustment.adjustType) {
      case AmendmentAdjustmentType.TERM_EXTENSION: {
        const previousEndDate = asString(adjustment.parameters.previousEndDate);
        if (previousEndDate) {
          state.endDate = toDate(previousEndDate, "previousEndDate");
        }
        break;
      }
      case AmendmentAdjustmentType.PRICE_ADJUSTMENT: {
        const baseCurrentValue = asNumber(adjustment.parameters.baseCurrentValue);
        state.currentValue = baseCurrentValue;
        break;
      }
      case AmendmentAdjustmentType.TERMINATION: {
        const previousTerminationDate = asString(
          adjustment.parameters.previousTerminationDate,
        );
        const previousEndDate = asString(adjustment.parameters.previousEndDate);
        const previousStatus = asString(adjustment.parameters.previousStatus);
        const previousStatusReason = asString(
          adjustment.parameters.previousStatusReason,
        );

        state.terminatedAt = previousTerminationDate
          ? toDate(previousTerminationDate, "previousTerminationDate")
          : null;

        if (previousEndDate) {
          state.endDate = toDate(previousEndDate, "previousEndDate");
        }

        state.status = (previousStatus as ContractStatus | null) ?? ContractStatus.ATIVO;
        state.statusReason = previousStatusReason;
        break;
      }
      case AmendmentAdjustmentType.SERVICE_ADDITION: {
        const productId = asString(adjustment.parameters.productId);
        if (productId) {
          productLinksToRemove.push(productId);
        }
        break;
      }
      case AmendmentAdjustmentType.SERVICE_REMOVAL: {
        const productId = asString(adjustment.parameters.productId);
        if (productId) {
          productLinksToCreate.push(productId);
        }
        break;
      }
      case AmendmentAdjustmentType.SCOPE_CHANGE: {
        state.scopeSummary = asString(adjustment.parameters.previousScopeSummary);
        break;
      }
      case AmendmentAdjustmentType.PAYMENT_TERMS_CHANGE: {
        state.paymentTerms = asString(adjustment.parameters.previousPaymentTerms);
        break;
      }
      case AmendmentAdjustmentType.AUTO_RENEWAL_CHANGE: {
        state.autoRenewal = asBoolean(adjustment.parameters.previousAutoRenewal);
        break;
      }
      case AmendmentAdjustmentType.START_DATE_CHANGE: {
        const previousStartDate = asString(
          adjustment.parameters.previousStartDate,
        );
        if (previousStartDate) {
          state.startDate = toDate(previousStartDate, "previousStartDate");
        }
        break;
      }
      case AmendmentAdjustmentType.OTHER:
        break;
    }
  }

  validateFinalContractDates(contract, buildContractPatchFromState(contract, state));

  return {
    contractPatch: buildContractPatchFromState(contract, state),
    contractAfterRollback: materializeContractRecord(contract, state),
    productLinksToCreate,
    productLinksToRemove,
  };
}

async function ensureServiceAdjustmentIntegrity(
  tx: Prisma.TransactionClient,
  contractId: string,
  productLinksToCreate: string[],
  productLinksToRemove: string[],
) {
  if (productLinksToCreate.length > 0) {
    const existingLinks = await tx.contractProduct.findMany({
      where: {
        contractId,
        productId: {
          in: productLinksToCreate,
        },
      },
      select: {
        productId: true,
      },
    });

    const existingIds = new Set(existingLinks.map((link) => link.productId));

    await tx.contractProduct.createMany({
      data: productLinksToCreate
        .filter((productId) => !existingIds.has(productId))
        .map((productId) => ({
          contractId,
          productId,
        })),
      skipDuplicates: true,
    });
  }

  if (productLinksToRemove.length > 0) {
    const existingLinks = await tx.contractProduct.findMany({
      where: {
        contractId,
        productId: {
          in: productLinksToRemove,
        },
      },
      select: {
        productId: true,
      },
    });

    const existingIds = new Set(existingLinks.map((link) => link.productId));
    const missingIds = productLinksToRemove.filter(
      (productId) => !existingIds.has(productId),
    );

    if (missingIds.length > 0) {
      throw new Error("Referenced product is not linked to the contract");
    }

    await tx.contractProduct.deleteMany({
      where: {
        contractId,
        productId: {
          in: productLinksToRemove,
        },
      },
    });
  }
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

    ensureNoDuplicatedAdjustmentTypes(data.adjustments);

    const productsById = await loadProductsById(data.adjustments);
    const plan = buildApplicationPlan(contract, data.adjustments, productsById);

    const amendment = await prisma.$transaction(async (tx) => {
      const createdAmendment = await tx.amendment.create({
        data: {
          contractId,
          amendmentNumber: data.amendmentNumber,
          signatureDate: new Date(data.signatureDate),
          ...(data.notes !== undefined && { notes: data.notes }),
        },
      });

      await tx.amendmentAdjustment.createMany({
        data: plan.normalizedAdjustments.map((adjustment) => ({
          amendmentId: createdAmendment.id,
          adjustType: adjustment.adjustType,
          parameters: adjustment.parameters,
          ...(adjustment.effectSummary && {
            effectSummary: adjustment.effectSummary,
          }),
        })),
      });

      await ensureServiceAdjustmentIntegrity(
        tx,
        contractId,
        plan.productLinksToCreate,
        plan.productLinksToRemove,
      );

      if (Object.keys(plan.contractPatch).length > 0) {
        await tx.contract.update({
          where: { id: contractId },
          data: plan.contractPatch,
        });
      }

      if (plan.landmarks.length > 0) {
        await tx.contractLandmark.createMany({
          data: plan.landmarks.map((landmark) => ({
            ...landmark,
            referenceId: createdAmendment.id,
          })),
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
          ...plan.contractEvents.map((event) => ({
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
      description: "Aditivo criado e aplicado ao contrato",
      changes: {
        contractId,
        amendmentId: amendment.id,
        amendmentNumber: amendment.amendmentNumber,
        adjustments: amendment.adjustments,
      },
    });

    return presentAmendment(amendment);
  },

  async listByContractId(contractId: string) {
    const contract = await contractRepository.findById(contractId);

    if (!contract) {
      throw new Error("Contract not found");
    }

    const amendments = await contractAmendmentRepository.findAllByContractId(
      contractId,
    );

    return amendments.map(presentAmendment);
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

    return presentAmendment(amendment);
  },

  async update(
    contractId: string,
    amendmentId: string,
    data: UpdateContractAmendmentInput,
    actorUserId: string,
  ) {
    const contract = await contractRepository.findById(contractId);

    if (!contract) {
      throw new Error("Contract not found");
    }

    const amendment = await contractAmendmentRepository.findById(amendmentId);

    if (!amendment || amendment.contractId !== contractId) {
      throw new Error("Contract amendment not found");
    }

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

    if (data.adjustments) {
      ensureNoDuplicatedAdjustmentTypes(data.adjustments);
    }

    const updatedAmendment = await prisma.$transaction(async (tx) => {
      if (!data.adjustments) {
        return contractAmendmentRepository.updateMetadata(amendmentId, data);
      }

      const rollbackPlan = buildRollbackPlan(
        contract,
        amendment.adjustments.map((item) => ({
          adjustType: item.adjustType,
          parameters: item.parameters as Record<string, unknown>,
        })),
      );

      await ensureServiceAdjustmentIntegrity(
        tx,
        contractId,
        rollbackPlan.productLinksToCreate,
        rollbackPlan.productLinksToRemove,
      );

      if (Object.keys(rollbackPlan.contractPatch).length > 0) {
        await tx.contract.update({
          where: { id: contractId },
          data: rollbackPlan.contractPatch,
        });
      }

      await tx.contractLandmark.deleteMany({
        where: {
          contractId,
          referenceType: ReferenceType.AMENDMENT,
          referenceId: amendmentId,
        },
      });

      await tx.contractEvent.deleteMany({
        where: {
          contractId,
          referenceType: ReferenceType.AMENDMENT,
          referenceId: amendmentId,
          type: {
            not: ContractEventType.AMENDMENT_CREATED,
          },
        },
      });

      await tx.amendmentAdjustment.deleteMany({
        where: { amendmentId },
      });

      const productsById = await loadProductsById(data.adjustments);
      const applyPlan = buildApplicationPlan(
        rollbackPlan.contractAfterRollback,
        data.adjustments,
        productsById,
      );

      await ensureServiceAdjustmentIntegrity(
        tx,
        contractId,
        applyPlan.productLinksToCreate,
        applyPlan.productLinksToRemove,
      );

      if (Object.keys(applyPlan.contractPatch).length > 0) {
        await tx.contract.update({
          where: { id: contractId },
          data: applyPlan.contractPatch,
        });
      }

      const updated = await tx.amendment.update({
        where: { id: amendmentId },
        data: {
          ...(data.amendmentNumber !== undefined && {
            amendmentNumber: data.amendmentNumber,
          }),
          ...(data.signatureDate !== undefined && {
            signatureDate: new Date(data.signatureDate),
          }),
          ...(data.notes !== undefined && {
            notes: data.notes,
          }),
          adjustments: {
            createMany: {
              data: applyPlan.normalizedAdjustments.map((adjustment) => ({
                adjustType: adjustment.adjustType,
                parameters: adjustment.parameters,
                ...(adjustment.effectSummary && {
                  effectSummary: adjustment.effectSummary,
                }),
              })),
            },
          },
        },
        include: contractAmendmentRepository.amendmentInclude,
      });

      if (applyPlan.landmarks.length > 0) {
        await tx.contractLandmark.createMany({
          data: applyPlan.landmarks.map((landmark) => ({
            ...landmark,
            referenceId: amendmentId,
          })),
        });
      }

      await tx.contractEvent.createMany({
        data: [
          {
            contractId,
            type: ContractEventType.AMENDMENT_APPLIED,
            referenceType: ReferenceType.AMENDMENT,
            referenceId: amendmentId,
            description: `Aditivo A-${String(
              updated.amendmentNumber,
            ).padStart(3, "0")} reaplicado ao contrato ${
              contract.contractNumber ?? contract.id
            }.`,
          },
          ...applyPlan.contractEvents.map((event) => ({
            contractId,
            type: event.type,
            referenceType: ReferenceType.AMENDMENT,
            referenceId: amendmentId,
            description: event.description,
          })),
        ],
      });

      return updated;
    });

    await auditLogRepository.create({
      entityType: AuditEntityType.AMENDMENT,
      entityId: updatedAmendment.id,
      action: AuditAction.UPDATE,
      userId: actorUserId,
      description: data.adjustments
        ? "Aditivo atualizado com novo conjunto de ajustes"
        : "Metadados do aditivo atualizados",
      changes: {
        previous: presentAmendment(amendment),
        current: presentAmendment(updatedAmendment),
      },
    });

    return presentAmendment(updatedAmendment);
  },
};
