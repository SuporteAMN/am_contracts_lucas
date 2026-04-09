import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "O e-mail é obrigatório.")
    .email("Informe um e-mail válido."),

  password: z.string().min(1, "A senha é obrigatória."),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, "O refresh token é obrigatório."),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "A senha atual é obrigatória."),
  newPassword: z
    .string()
    .min(8, "A nova senha deve ter pelo menos 8 caracteres.")
    .regex(
      /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/,
      "A nova senha deve incluir letra maiúscula, número e caractere especial.",
    ),
});

export const requestPasswordResetSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "O e-mail é obrigatório.")
    .email("Informe um e-mail válido."),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(1, "O token de recuperação é obrigatório."),
  newPassword: z
    .string()
    .min(8, "A nova senha deve ter pelo menos 8 caracteres.")
    .regex(
      /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/,
      "A nova senha deve incluir letra maiúscula, número e caractere especial.",
    ),
});
