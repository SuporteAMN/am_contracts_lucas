import { z } from "zod";
import { Role } from "../../generated/prisma/enums.js";

export const createUserSchema = z.object({
  name: z.string().trim().min(1, "name is required"),
  email: z
    .string()
    .trim()
    .min(1, "email is required")
    .email("email must be valid"),
  role: z.nativeEnum(Role).optional(),
});

export const userIdParamsSchema = z.object({
  id: z.string().cuid("id must be a valid cuid"),
});

export const updateUserSchema = z
  .object({
    name: z.string().trim().min(1, "name is required").optional(),
    email: z
      .string()
      .trim()
      .min(1, "email is required")
      .email("email must be valid")
      .optional(),
    role: z.nativeEnum(Role).optional(),
    active: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

export const updateUserPasswordSchema = z.object({
  newPassword: z
    .string()
    .min(8, "password must be at least 8 characters long")
    .regex(
      /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/,
      "password must include an uppercase letter, a number, and a special character",
    ),
});
