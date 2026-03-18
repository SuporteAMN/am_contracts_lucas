import { z } from "zod";

export const contractEventParamsSchema = z.object({
  id: z.string().cuid("Invalid contract id"),
});
