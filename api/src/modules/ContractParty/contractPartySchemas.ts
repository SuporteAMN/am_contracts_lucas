import { z } from "zod";
import { ContractPartyRole } from "../../generated/prisma/enums.js";

export const createContractPartySchema = z.object({
  partnerId: z.string().cuid("invalid partner id"),
  role: z.nativeEnum(ContractPartyRole),
  isPrimary: z.boolean().optional(),
  signOrder: z
    .number()
    .int("signOrder must be an integer")
    .positive("signOrder must be greater than zero")
    .optional(),
});

export const updateContractPartySchema = z.object({
  partnerId: z.string().cuid("invalid partner id").optional(),
  role: z.nativeEnum(ContractPartyRole).optional(),
  isPrimary: z.boolean().optional(),
  signOrder: z
    .number()
    .int("signOrder must be an integer")
    .positive("signOrder must be greater than zero")
    .nullable()
    .optional(),
});

export const contractIdParamSchema = z.object({
  id: z.string().cuid("invalid contract id"),
});

export const contractPartyParamsSchema = z.object({
  id: z.string().cuid("invalid contract id"),
  partyId: z.string().cuid("invalid contract party id"),
});

export type CreateContractPartyInput = z.infer<
  typeof createContractPartySchema
>;

export type UpdateContractPartyInput = z.infer<
  typeof updateContractPartySchema
>;
