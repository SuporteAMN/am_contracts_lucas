import { z } from "zod";
import { DocumentType } from "../../generated/prisma/enums.js";

const pdfMimeType = "application/pdf";

const pdfFileNameSchema = z
  .string()
  .trim()
  .min(1, "fileName is required")
  .refine((value) => value.toLowerCase().endsWith(".pdf"), {
    message: "fileName must end with .pdf",
  });

export const contractDocumentParamsSchema = z.object({
  id: z.string().cuid("Invalid contract id"),
});

export const contractDocumentByIdParamsSchema = z.object({
  id: z.string().cuid("Invalid contract id"),
  documentId: z.string().cuid("Invalid document id"),
});

export const contractAmendmentDocumentParamsSchema = z.object({
  id: z.string().cuid("Invalid contract id"),
  amendmentId: z.string().cuid("Invalid contract amendment id"),
});

export const contractAmendmentDocumentByIdParamsSchema = z.object({
  id: z.string().cuid("Invalid contract id"),
  amendmentId: z.string().cuid("Invalid contract amendment id"),
  documentId: z.string().cuid("Invalid document id"),
});

export const createDocumentSchema = z.object({
  fileUrl: z.string().trim().min(1, "fileUrl is required").url(),
  fileName: pdfFileNameSchema,
  mimeType: z.literal(pdfMimeType, {
    message: "mimeType must be application/pdf",
  }),
  type: z.nativeEnum(DocumentType),
  description: z.string().trim().max(2000).optional(),
});

export const replaceDocumentSchema = z.object({
  fileUrl: z.string().trim().min(1, "fileUrl is required").url(),
  fileName: pdfFileNameSchema,
  mimeType: z.literal(pdfMimeType, {
    message: "mimeType must be application/pdf",
  }),
  description: z.string().trim().max(2000).optional(),
});

export type CreateDocumentInput = z.infer<typeof createDocumentSchema>;
export type ReplaceDocumentInput = z.infer<typeof replaceDocumentSchema>;
