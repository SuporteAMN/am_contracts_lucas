import { z } from "zod";
import { DocumentType } from "../../generated/prisma/enums.js";

const createDocumentTypeSchema = z
  .nativeEnum(DocumentType)
  .refine((value) => value !== DocumentType.OTHER, {
    message: "Use a supported document type for uploads",
  });

export const contractDocumentParamsSchema = z.object({
  id: z.string().cuid("Invalid contract id"),
});

const documentIdSchema = z
  .string()
  .refine((value) => z.uuid().safeParse(value).success || z.cuid().safeParse(value).success, {
    message: "Invalid document id",
  });

export const contractDocumentByIdParamsSchema = z.object({
  id: z.string().cuid("Invalid contract id"),
  documentId: documentIdSchema,
});

export const contractAmendmentDocumentParamsSchema = z.object({
  id: z.string().cuid("Invalid contract id"),
  amendmentId: z.string().cuid("Invalid contract amendment id"),
});

export const contractAmendmentDocumentByIdParamsSchema = z.object({
  id: z.string().cuid("Invalid contract id"),
  amendmentId: z.string().cuid("Invalid contract amendment id"),
  documentId: documentIdSchema,
});

export const createDocumentSchema = z.object({
  type: createDocumentTypeSchema,
  notes: z.string().trim().max(2000).optional(),
});

export const replaceDocumentSchema = z.object({
  notes: z.string().trim().max(2000).optional(),
});

export const uploadDocumentFormSchema = z.object({
  type: z.string().trim(),
  notes: z.string().trim().optional(),
});

export type CreateDocumentInput = z.infer<typeof createDocumentSchema>;
export type ReplaceDocumentInput = z.infer<typeof replaceDocumentSchema>;
export type UploadDocumentFormInput = z.infer<typeof uploadDocumentFormSchema>;
