import { z } from "zod";
import { PartnerType } from "../../generated/prisma/enums.js";
import { isValidCnpj, normalizeCnpj } from "../../utils/cnpj.js";

const cnpjSchema = z
  .string()
  .trim()
  .transform((value) => normalizeCnpj(value))
  .refine((value) => value.length === 14, {
    message: "O CNPJ deve conter 14 dígitos.",
  })
  .refine((value) => isValidCnpj(value), {
    message: "O CNPJ informado é inválido.",
  });

export const createPartnerSchema = z.object({
  name: z.string().trim().min(1, "O nome é obrigatório.").max(255),
  cnpj: cnpjSchema.optional(),
  type: z.nativeEnum(PartnerType),
  contact: z.string().trim().max(255).optional(),
  notes: z.string().trim().max(2000).optional(),
  active: z.boolean().optional(),
});

export const updatePartnerSchema = z
  .object({
    name: z.string().trim().min(1, "O nome é obrigatório.").max(255).optional(),
    cnpj: cnpjSchema.optional(),
    type: z.nativeEnum(PartnerType).optional(),
    contact: z.string().trim().max(255).optional(),
    notes: z.string().trim().max(2000).optional(),
    active: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Informe pelo menos um campo para atualização.",
  });

export const partnerIdParamSchema = z.object({
  id: z.string().cuid("Identificador de parceiro inválido."),
});

export const listPartnersQuerySchema = z.object({
  active: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => {
      if (value === undefined) return undefined;
      return value === "true";
    }),
});

export type CreatePartnerInput = z.infer<typeof createPartnerSchema>;
export type UpdatePartnerInput = z.infer<typeof updatePartnerSchema>;
export type PartnerIdParam = z.infer<typeof partnerIdParamSchema>;
export type ListPartnersQuery = z.infer<typeof listPartnersQuerySchema>;
