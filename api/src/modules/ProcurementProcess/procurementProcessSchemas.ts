import { z } from "zod";
import {
  ProcurementModality,
  ProcurementStatus,
} from "../../generated/prisma/enums.js";

const isoDateTimeField = (fieldName: string) =>
  z
    .string()
    .datetime({ message: `${fieldName} must be a valid ISO datetime string` });

export const procurementProcessIdParamSchema = z.object({
  id: z.string().cuid("Invalid procurement process id"),
});

export const createProcurementProcessSchema = z.object({
  number: z.string().trim().min(1, "number is required").max(100),
  title: z.string().trim().min(1, "title is required").max(255),
  description: z.string().trim().max(2000).optional(),
  modality: z.nativeEnum(ProcurementModality),
  status: z.nativeEnum(ProcurementStatus),
  publishedAt: isoDateTimeField("publishedAt").optional(),
  openedAt: isoDateTimeField("openedAt").optional(),
  homologatedAt: isoDateTimeField("homologatedAt").optional(),
  notes: z.string().trim().max(2000).optional(),
});

export const updateProcurementProcessSchema = z
  .object({
    number: z.string().trim().min(1, "number cannot be empty").max(100).optional(),
    title: z.string().trim().min(1, "title cannot be empty").max(255).optional(),
    description: z.string().trim().max(2000).optional(),
    modality: z.nativeEnum(ProcurementModality).optional(),
    status: z.nativeEnum(ProcurementStatus).optional(),
    publishedAt: isoDateTimeField("publishedAt").optional(),
    openedAt: isoDateTimeField("openedAt").optional(),
    homologatedAt: isoDateTimeField("homologatedAt").optional(),
    notes: z.string().trim().max(2000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "at least one field must be provided",
  });

export type CreateProcurementProcessInput = z.infer<
  typeof createProcurementProcessSchema
>;
export type UpdateProcurementProcessInput = z.infer<
  typeof updateProcurementProcessSchema
>;
