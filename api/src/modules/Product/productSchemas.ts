import { z } from "zod";

export const createProductSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "O nome deve ter pelo menos 2 caracteres.")
    .max(150, "O nome deve ter no máximo 150 caracteres."),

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
    .max(1000, "As observações devem ter no máximo 1000 caracteres.")
    .optional(),

  active: z.boolean().optional(),
});

export const updateProductSchema = createProductSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  {
    message: "Informe pelo menos um campo para atualização.",
  },
);

export const productIdParamSchema = z.object({
  id: z.string().cuid("Identificador de serviço inválido."),
});
