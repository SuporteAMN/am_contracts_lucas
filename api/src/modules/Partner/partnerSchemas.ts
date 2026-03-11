import { z } from "zod";
import { PartnerType } from "../../generated/prisma/enums.js";

export const createPartnerSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(255),
  type: z.nativeEnum(PartnerType),
  contact: z.string().trim().max(255).optional(),
  notes: z.string().trim().max(2000).optional(),
  active: z.boolean().optional(),
});

export const updatePartnerSchema = z
  .object({
    name: z.string().trim().min(1, "name is required").max(255).optional(),
    type: z.nativeEnum(PartnerType).optional(),
    contact: z.string().trim().max(255).optional(),
    notes: z.string().trim().max(2000).optional(),
    active: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "at least one field must be provided",
  });

export const partnerIdParamSchema = z.object({
  id: z.string().cuid("Invalid partner id"),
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
