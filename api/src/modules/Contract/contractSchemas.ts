import { z } from "zod";
import { ContractStatus, ContractType } from "../../generated/prisma/enums.js";

export const contractIdParamSchema = z.object({
  id: z.string().cuid("Identificador de contrato inválido."),
});

export const createContractSchema = z.object({
  contractNumber: z.string().trim().min(1, "O número do contrato é obrigatório."),

  title: z.string().trim().min(1, "O título é obrigatório."),

  description: z.string().trim().optional(),

  signatureDate: z
    .string()
    .datetime({ message: "A data de assinatura deve ser uma data ISO válida." })
    .optional(),

  contractType: z.nativeEnum(ContractType),

  startDate: z
    .string()
    .datetime({ message: "A data de início deve ser uma data ISO válida." }),

  endDate: z
    .string()
    .datetime({ message: "A data de fim deve ser uma data ISO válida." }),

  currentValue: z.number().finite().nonnegative().optional(),

  status: z.nativeEnum(ContractStatus).optional(),

  statusReason: z.string().trim().optional(),

  terminatedAt: z
    .string()
    .datetime({ message: "A data de encerramento deve ser uma data ISO válida." })
    .optional(),

  procurementProcessId: z.string().trim().min(1).optional(),

  parentContractId: z
    .string()
    .cuid("Identificador de contrato pai inválido.")
    .optional(),

  autoRenewal: z.boolean().optional(),

  paymentTerms: z.string().trim().optional(),

  scopeSummary: z.string().trim().optional(),

  notes: z.string().trim().optional(),
});

export const updateContractSchema = z.object({
  title: z.string().trim().min(1, "O título não pode ficar vazio.").optional(),

  description: z.string().trim().optional(),

  signatureDate: z
    .string()
    .datetime({ message: "A data de assinatura deve ser uma data ISO válida." })
    .optional(),

  contractType: z.nativeEnum(ContractType).optional(),

  startDate: z
    .string()
    .datetime({ message: "A data de início deve ser uma data ISO válida." })
    .optional(),

  endDate: z
    .string()
    .datetime({ message: "A data de fim deve ser uma data ISO válida." })
    .optional(),

  currentValue: z.number().finite().nonnegative().optional(),

  status: z.nativeEnum(ContractStatus).optional(),

  statusReason: z.string().trim().nullable().optional(),

  terminatedAt: z
    .string()
    .datetime({ message: "A data de encerramento deve ser uma data ISO válida." })
    .nullable()
    .optional(),

  procurementProcessId: z.string().trim().min(1).optional(),

  parentContractId: z
    .string()
    .cuid("Identificador de contrato pai inválido.")
    .optional(),

  autoRenewal: z.boolean().optional(),

  paymentTerms: z.string().trim().optional(),

  scopeSummary: z.string().trim().optional(),

  notes: z.string().trim().optional(),
});
