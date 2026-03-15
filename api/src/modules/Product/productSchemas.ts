import { z } from "zod";

export const createProductSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must have at least 2 characters")
    .max(150, "Name must have at most 150 characters"),

  category: z.enum([
    "SAUDE",
    "ODONTO",
    "SEGURO",
    "BENEFICIO",
    "SERVICO",
    "OUTRO",
  ]),

  notes: z
    .string()
    .trim()
    .max(1000, "Notes must have at most 1000 characters")
    .optional(),

  active: z.boolean().optional(),
});

export const updateProductSchema = createProductSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  {
    message: "At least one field must be provided",
  },
);

export const productIdParamSchema = z.object({
  id: z.string().cuid("Invalid product id"),
});
