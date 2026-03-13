import { z } from "zod";

export const contractIdParamSchema = z.object({
  id: z.string().cuid("Invalid contract id"),
});

export const addContractProductSchema = z.object({
  productId: z.string().cuid("Invalid product id"),
});

export const removeContractProductParamsSchema = z.object({
  id: z.string().cuid("Invalid contract id"),
  productId: z.string().cuid("Invalid product id"),
});
