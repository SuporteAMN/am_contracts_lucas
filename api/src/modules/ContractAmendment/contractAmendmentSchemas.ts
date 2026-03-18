import { z } from "zod";
import {
  AmendmentAdjustType,
  AmendmentType,
} from "../../generated/prisma/enums.js";

const amendmentDateField = (fieldName: string) =>
  z
    .string()
    .datetime({ message: `${fieldName} must be a valid ISO datetime string` });

const primitiveAdjustValueSchema = z.union([
  z.string(),
  z.number().finite(),
  z.boolean(),
  z.null(),
]);

const amendmentAdjustSchema = z
  .object({
    adjustType: z.nativeEnum(AmendmentAdjustType),
    previousValue: primitiveAdjustValueSchema.optional(),
    newValue: primitiveAdjustValueSchema.optional(),
    notes: z.string().trim().max(2000).optional(),
  })
  .refine(
    (data) => data.previousValue !== undefined || data.newValue !== undefined,
    {
      message: "at least one of previousValue or newValue must be provided",
    },
  );

export const contractIdParamSchema = z.object({
  id: z.string().cuid("Invalid contract id"),
});

export const contractAmendmentParamsSchema = z.object({
  id: z.string().cuid("Invalid contract id"),
  amendmentId: z.string().cuid("Invalid contract amendment id"),
});

export const createContractAmendmentSchema = z.object({
  amendmentNumber: z.number().int().positive("amendmentNumber must be positive"),
  title: z.string().trim().max(255).optional(),
  type: z.nativeEnum(AmendmentType),
  effectiveDate: amendmentDateField("effectiveDate"),
  signatureDate: amendmentDateField("signatureDate").optional(),
  description: z.string().trim().min(1, "description is required").max(2000),
  notes: z.string().trim().max(2000).optional(),
  adjusts: z.array(amendmentAdjustSchema).max(20).optional().default([]),
});

export const updateContractAmendmentSchema = z
  .object({
    amendmentNumber: z
      .number()
      .int()
      .positive("amendmentNumber must be positive")
      .optional(),
    title: z.string().trim().max(255).optional(),
    type: z.nativeEnum(AmendmentType).optional(),
    effectiveDate: amendmentDateField("effectiveDate").optional(),
    signatureDate: amendmentDateField("signatureDate").optional(),
    description: z.string().trim().min(1, "description cannot be empty").max(2000).optional(),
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
