import { z } from "zod";
import {
  AmendmentAdjustType,
  AmendmentType,
} from "../../generated/prisma/enums.js";

const amendmentDateField = (fieldName: string) =>
  z
    .string()
    .datetime({ message: `${fieldName} deve ser uma data válida` });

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
      message: "Informe o valor anterior ou o novo valor do ajuste",
    },
  );

export const contractIdParamSchema = z.object({
  id: z.string().cuid("Identificador de contrato inválido"),
});

export const contractAmendmentParamsSchema = z.object({
  id: z.string().cuid("Identificador de contrato inválido"),
  amendmentId: z.string().cuid("Identificador de aditivo inválido"),
});

export const createContractAmendmentSchema = z.object({
  amendmentNumber: z.number().int().positive("O número do aditivo deve ser positivo"),
  title: z.string().trim().max(255).optional(),
  type: z.nativeEnum(AmendmentType),
  effectiveDate: amendmentDateField("A vigência do aditivo"),
  signatureDate: amendmentDateField("A data de assinatura").optional(),
  description: z.string().trim().min(1, "Informe a descrição do aditivo").max(2000),
  notes: z.string().trim().max(2000).optional(),
  adjusts: z.array(amendmentAdjustSchema).max(20).optional().default([]),
});

export const updateContractAmendmentSchema = z
  .object({
    amendmentNumber: z
      .number()
      .int()
      .positive("O número do aditivo deve ser positivo")
      .optional(),
    title: z.string().trim().max(255).optional(),
    type: z.nativeEnum(AmendmentType).optional(),
    effectiveDate: amendmentDateField("A vigência do aditivo").optional(),
    signatureDate: amendmentDateField("A data de assinatura").optional(),
    description: z.string().trim().min(1, "A descrição do aditivo não pode ficar vazia").max(2000).optional(),
    notes: z.string().trim().max(2000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Informe ao menos um campo para atualizar",
  });

export type CreateContractAmendmentInput = z.infer<
  typeof createContractAmendmentSchema
>;
export type UpdateContractAmendmentInput = z.infer<
  typeof updateContractAmendmentSchema
>;
