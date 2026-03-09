import { z } from "zod";
import { ContractStatus } from "../generated/prisma/enums.js";

export const createContractSchema = z.object({
  contractNumber: z.string().trim().min(1, "contractNumber is required"),

  title: z.string().trim().min(1, "title is required"),

  description: z.string().trim().optional(),

  provider: z.string().trim().min(1, "provider is required"),

  startDate: z
    .string()
    .datetime({ message: "startDate must be a valid ISO datetime string" }),

  endDate: z
    .string()
    .datetime({ message: "endDate must be a valid ISO datetime string" })
    .optional(),

  status: z.nativeEnum(ContractStatus).optional(),
});

export const updateContractSchema = z.object({
  contractNumber: z
    .string()
    .trim()
    .min(1, "contractNumber cannot be empty")
    .optional(),

  title: z.string().trim().min(1, "title cannot be empty").optional(),

  description: z.string().trim().optional(),

  provider: z.string().trim().min(1, "provider cannot be empty").optional(),

  startDate: z
    .string()
    .datetime({ message: "startDate must be a valid ISO datetime string" })
    .optional(),

  endDate: z
    .string()
    .datetime({ message: "endDate must be a valid ISO datetime string" })
    .optional(),

  status: z.nativeEnum(ContractStatus).optional(),
});
