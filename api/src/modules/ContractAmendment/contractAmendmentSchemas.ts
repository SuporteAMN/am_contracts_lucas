import { z } from "zod";
import { AmendmentAdjustmentType } from "../../generated/prisma/enums.js";

const isoDateTimeField = (fieldName: string) =>
  z.string().datetime({ message: `${fieldName} deve ser uma data válida` });

const nonEmptyTextField = (fieldName: string, max = 2000) =>
  z.string().trim().min(1, `Informe ${fieldName}`).max(max);

const termExtensionAdjustmentSchema = z.object({
  adjustType: z.literal(AmendmentAdjustmentType.TERM_EXTENSION),
  effectiveDate: isoDateTimeField("A data de produção de efeitos"),
  newEndDate: isoDateTimeField("A nova data final"),
  reason: z.string().trim().max(1000).optional(),
});

const priceAdjustmentSchema = z.object({
  adjustType: z.literal(AmendmentAdjustmentType.PRICE_ADJUSTMENT),
  effectiveDate: isoDateTimeField("A data de aplicação do reajuste"),
  percentage: z.number().finite("Informe um índice percentual válido"),
  notes: z.string().trim().max(1000).optional(),
});

const terminationAdjustmentSchema = z.object({
  adjustType: z.literal(AmendmentAdjustmentType.TERMINATION),
  effectiveDate: isoDateTimeField("A data de produção de efeitos"),
  terminationDate: isoDateTimeField("A data de término"),
  reason: nonEmptyTextField("o motivo da rescisão", 1000),
});

const serviceAdditionAdjustmentSchema = z.object({
  adjustType: z.literal(AmendmentAdjustmentType.SERVICE_ADDITION),
  effectiveDate: isoDateTimeField("A data de produção de efeitos"),
  productId: z.string().cuid("Serviço inválido"),
  notes: z.string().trim().max(1000).optional(),
});

const serviceRemovalAdjustmentSchema = z.object({
  adjustType: z.literal(AmendmentAdjustmentType.SERVICE_REMOVAL),
  effectiveDate: isoDateTimeField("A data de produção de efeitos"),
  productId: z.string().cuid("Serviço inválido"),
  notes: z.string().trim().max(1000).optional(),
});

const scopeChangeAdjustmentSchema = z.object({
  adjustType: z.literal(AmendmentAdjustmentType.SCOPE_CHANGE),
  effectiveDate: isoDateTimeField("A data de produção de efeitos"),
  scopeSummary: nonEmptyTextField("o novo resumo de escopo"),
});

const paymentTermsAdjustmentSchema = z.object({
  adjustType: z.literal(AmendmentAdjustmentType.PAYMENT_TERMS_CHANGE),
  effectiveDate: isoDateTimeField("A data de produção de efeitos"),
  paymentTerms: nonEmptyTextField("as novas condições de pagamento"),
});

const autoRenewalAdjustmentSchema = z.object({
  adjustType: z.literal(AmendmentAdjustmentType.AUTO_RENEWAL_CHANGE),
  effectiveDate: isoDateTimeField("A data de produção de efeitos"),
  autoRenewal: z.boolean({
    message: "Informe se o contrato passa a ter renovação automática",
  }),
});

const startDateChangeAdjustmentSchema = z.object({
  adjustType: z.literal(AmendmentAdjustmentType.START_DATE_CHANGE),
  effectiveDate: isoDateTimeField("A data de produção de efeitos"),
  newStartDate: isoDateTimeField("A nova data inicial"),
});

const otherAdjustmentSchema = z.object({
  adjustType: z.literal(AmendmentAdjustmentType.OTHER),
  effectiveDate: isoDateTimeField("A data de produção de efeitos"),
  label: nonEmptyTextField("o rótulo do ajuste", 255),
  details: nonEmptyTextField("os detalhes do ajuste"),
});

export const amendmentAdjustmentSchema = z.discriminatedUnion("adjustType", [
  termExtensionAdjustmentSchema,
  priceAdjustmentSchema,
  terminationAdjustmentSchema,
  serviceAdditionAdjustmentSchema,
  serviceRemovalAdjustmentSchema,
  scopeChangeAdjustmentSchema,
  paymentTermsAdjustmentSchema,
  autoRenewalAdjustmentSchema,
  startDateChangeAdjustmentSchema,
  otherAdjustmentSchema,
]);

export const contractIdParamSchema = z.object({
  id: z.string().cuid("Identificador de contrato inválido"),
});

export const contractAmendmentParamsSchema = z.object({
  id: z.string().cuid("Identificador de contrato inválido"),
  amendmentId: z.string().cuid("Identificador de aditivo inválido"),
});

export const createContractAmendmentSchema = z.object({
  amendmentNumber: z
    .number()
    .int()
    .positive("O número do aditivo deve ser positivo"),
  signatureDate: isoDateTimeField("A data de assinatura"),
  notes: z.string().trim().max(2000).optional(),
  adjustments: z
    .array(amendmentAdjustmentSchema)
    .min(1, "Informe ao menos um ajuste")
    .max(20, "Informe no máximo 20 ajustes"),
});

export const updateContractAmendmentSchema = z
  .object({
    amendmentNumber: z
      .number()
      .int()
      .positive("O número do aditivo deve ser positivo")
      .optional(),
    signatureDate: isoDateTimeField("A data de assinatura").optional(),
    notes: z.string().trim().max(2000).optional(),
    adjustments: z
      .array(amendmentAdjustmentSchema)
      .min(1, "Informe ao menos um ajuste")
      .max(20, "Informe no máximo 20 ajustes")
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Informe ao menos um campo para atualizar",
  });

export type AmendmentAdjustmentInput = z.infer<typeof amendmentAdjustmentSchema>;
export type CreateContractAmendmentInput = z.infer<
  typeof createContractAmendmentSchema
>;
export type UpdateContractAmendmentInput = z.infer<
  typeof updateContractAmendmentSchema
>;
