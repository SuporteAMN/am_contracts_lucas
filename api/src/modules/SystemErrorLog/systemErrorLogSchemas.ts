import { z } from "zod";
import {
  ErrorSeverity,
  ErrorStatus,
  SystemLayer,
  SystemModule,
} from "../../generated/prisma/enums.js";

function emptyStringToUndefined(value: unknown) {
  if (typeof value !== "string") {
    return value;
  }

  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed;
}

const optionalTrimmedString = z.preprocess(
  emptyStringToUndefined,
  z.string().trim().min(1).optional(),
);

const optionalDateString = z.preprocess(
  emptyStringToUndefined,
  z.string().datetime({ message: "Informe uma data ISO valida." }).optional(),
);

const optionalPageNumber = z.preprocess(
  emptyStringToUndefined,
  z.coerce.number().int().min(1).optional(),
);

const optionalPageSize = z.preprocess(
  emptyStringToUndefined,
  z.coerce.number().int().min(1).max(100).optional(),
);

export const systemErrorLogIdParamsSchema = z.object({
  id: z.string().cuid("Informe um id de log valido."),
});

export const listSystemErrorLogsQuerySchema = z.object({
  module: z.preprocess(
    emptyStringToUndefined,
    z.nativeEnum(SystemModule).optional(),
  ),
  layer: z.preprocess(
    emptyStringToUndefined,
    z.nativeEnum(SystemLayer).optional(),
  ),
  severity: z.preprocess(
    emptyStringToUndefined,
    z.nativeEnum(ErrorSeverity).optional(),
  ),
  status: z.preprocess(
    emptyStringToUndefined,
    z.nativeEnum(ErrorStatus).optional(),
  ),
  userId: z.preprocess(
    emptyStringToUndefined,
    z.string().cuid("Informe um userId valido.").optional(),
  ),
  referenceType: optionalTrimmedString.transform((value) =>
    value?.toUpperCase().replace(/\s+/g, "_"),
  ),
  referenceId: optionalTrimmedString,
  message: optionalTrimmedString,
  dateFrom: optionalDateString,
  dateTo: optionalDateString,
  page: optionalPageNumber.default(1),
  pageSize: optionalPageSize.default(25),
});

export const updateSystemErrorLogStatusSchema = z.object({
  status: z.nativeEnum(ErrorStatus),
  resolutionNotes: z.preprocess(
    emptyStringToUndefined,
    z.string().trim().max(4000).optional(),
  ),
});

export type ListSystemErrorLogsQuery = z.infer<
  typeof listSystemErrorLogsQuerySchema
>;
export type UpdateSystemErrorLogStatusInput = z.infer<
  typeof updateSystemErrorLogStatusSchema
>;
