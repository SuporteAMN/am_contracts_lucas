import { z } from "zod";
import { Role } from "../../generated/prisma/enums.js";

export const createUserSchema = z.object({
  name: z.string().trim().min(1, "name is required"),
  email: z
    .string()
    .trim()
    .min(1, "email is required")
    .email("email must be valid"),
  password: z.string().min(6, "password must be at least 6 characters long"),
  role: z.nativeEnum(Role).optional(),
});
