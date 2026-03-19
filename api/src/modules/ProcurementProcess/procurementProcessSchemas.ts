import { z } from "zod";
import {
  ProcurementModality,
  ProcurementStatus,
} from "../../generated/prisma/enums.js";

const isoDateTimeField = (fieldName: string) =>
  z.string().datetime({
    message: `${fieldName} deve ser uma data ISO válida.`,
  });

export const procurementProcessIdParamSchema = z.object({
  id: z.string().cuid("Identificador de certame inválido."),
});

export const createProcurementProcessSchema = z.object({
  number: z.string().trim().min(1, "O número é obrigatório.").max(100),
  title: z.string().trim().min(1, "O título é obrigatório.").max(255),
  description: z
    .string()
    .trim()
    .max(2000, "A descrição deve ter no máximo 2000 caracteres.")
    .optional(),
  modality: z.nativeEnum(ProcurementModality),
  status: z.nativeEnum(ProcurementStatus),
  publishedAt: isoDateTimeField("publishedAt").optional(),
  openedAt: isoDateTimeField("openedAt").optional(),
  homologatedAt: isoDateTimeField("homologatedAt").optional(),
  notes: z
    .string()
    .trim()
    .max(2000, "As observações devem ter no máximo 2000 caracteres.")
    .optional(),
});

export const updateProcurementProcessSchema = z
  .object({
    number: z
      .string()
      .trim()
      .min(1, "O número não pode ficar vazio.")
      .max(100)
      .optional(),
    title: z
      .string()
      .trim()
      .min(1, "O título não pode ficar vazio.")
      .max(255)
      .optional(),
    description: z
      .string()
      .trim()
      .max(2000, "A descrição deve ter no máximo 2000 caracteres.")
      .optional(),
    modality: z.nativeEnum(ProcurementModality).optional(),
    status: z.nativeEnum(ProcurementStatus).optional(),
    publishedAt: isoDateTimeField("publishedAt").optional(),
    openedAt: isoDateTimeField("openedAt").optional(),
    homologatedAt: isoDateTimeField("homologatedAt").optional(),
    notes: z
      .string()
      .trim()
      .max(2000, "As observações devem ter no máximo 2000 caracteres.")
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Informe pelo menos um campo para atualização.",
  });

export type CreateProcurementProcessInput = z.infer<
  typeof createProcurementProcessSchema
>;
export type UpdateProcurementProcessInput = z.infer<
  typeof updateProcurementProcessSchema
>;
