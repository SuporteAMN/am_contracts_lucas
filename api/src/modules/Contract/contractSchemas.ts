import { z } from "zod";
import { ContractStatus, ContractType } from "../../generated/prisma/enums.js";

export const contractIdParamSchema = z.object({
  id: z.string().cuid("Invalid contract id"),
});

export const createContractSchema = z.object({
  contractNumber: z.string().trim().min(1, "contractNumber is required"),

  title: z.string().trim().min(1, "title is required"),

  description: z.string().trim().optional(),

  contractType: z.nativeEnum(ContractType),

  startDate: z
    .string()
    .datetime({ message: "startDate must be a valid ISO datetime string" }),

  endDate: z
    .string()
    .datetime({ message: "endDate must be a valid ISO datetime string" }),

  status: z.nativeEnum(ContractStatus).optional(),

  statusReason: z.string().trim().optional(),

  terminatedAt: z
    .string()
    .datetime({ message: "terminatedAt must be a valid ISO datetime string" })
    .optional(),

  procurementProcessId: z.string().trim().min(1).optional(),

  parentContractId: z.string().cuid("Invalid parent contract id").optional(),

  notes: z.string().trim().optional(),
});

export const updateContractSchema = z.object({
  contractNumber: z
    .string()
    .trim()
    .min(1, "contractNumber cannot be empty")
    .optional(),

  title: z.string().trim().min(1, "title cannot be empty").optional(),

  description: z.string().trim().optional(),

  contractType: z.nativeEnum(ContractType).optional(),

  startDate: z
    .string()
    .datetime({ message: "startDate must be a valid ISO datetime string" })
    .optional(),

  endDate: z
    .string()
    .datetime({ message: "endDate must be a valid ISO datetime string" })
    .optional(),

  status: z.nativeEnum(ContractStatus).optional(),

  statusReason: z.string().trim().optional(),

  terminatedAt: z
    .string()
    .datetime({ message: "terminatedAt must be a valid ISO datetime string" })
    .optional(),

  procurementProcessId: z.string().trim().min(1).optional(),

  parentContractId: z.string().cuid("Invalid parent contract id").optional(),

  notes: z.string().trim().optional(),
});
