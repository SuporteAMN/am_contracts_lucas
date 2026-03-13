import { z } from "zod";
import { ContractAmendmentType } from "../../generated/prisma/enums.js";

const amendmentDateField = (fieldName: string) =>
  z
    .string()
    .datetime({ message: `${fieldName} must be a valid ISO datetime string` });

export const contractIdParamSchema = z.object({
  id: z.string().cuid("Invalid contract id"),
});

export const contractAmendmentParamsSchema = z.object({
  id: z.string().cuid("Invalid contract id"),
  amendmentId: z.string().cuid("Invalid contract amendment id"),
});

export const createContractAmendmentSchema = z.object({
  amendmentNumber: z.number().int().positive("amendmentNumber must be positive"),
  title: z.string().trim().min(1, "title is required").max(255),
  description: z.string().trim().max(2000).optional(),
  amendmentType: z.nativeEnum(ContractAmendmentType),
  signedAt: amendmentDateField("signedAt").optional(),
  effectiveDate: amendmentDateField("effectiveDate").optional(),
  notes: z.string().trim().max(2000).optional(),
});

export const updateContractAmendmentSchema = z
  .object({
    amendmentNumber: z
      .number()
      .int()
      .positive("amendmentNumber must be positive")
      .optional(),
    title: z.string().trim().min(1, "title cannot be empty").max(255).optional(),
    description: z.string().trim().max(2000).optional(),
    amendmentType: z.nativeEnum(ContractAmendmentType).optional(),
    signedAt: amendmentDateField("signedAt").optional(),
    effectiveDate: amendmentDateField("effectiveDate").optional(),
    notes: z.string().trim().max(2000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "at least one field must be provided",
  });

export type CreateContractAmendmentInput = z.infer<
  typeof createContractAmendmentSchema
>;
export type UpdateContractAmendmentInput = z.infer<
  typeof updateContractAmendmentSchema
>;
