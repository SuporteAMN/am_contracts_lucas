import { Request, Response } from "express";
import { ZodError } from "zod";
import { userService } from "../User/userService.js";
import {
  changePasswordSchema,
  loginSchema,
  refreshTokenSchema,
} from "./authSchemas.js";
import { formatZodError } from "../../utils/formatZodError.js";
import { handleServiceError } from "../../utils/handleServiceError.js";
import { isPasswordExpired } from "../../utils/passwordPolicy.js";

const authErrorMap = {
  "Credenciais inválidas.": 401,
  "A senha atual está incorreta.": 401,
  "Refresh token inválido.": 401,
  "Refresh token expirado.": 401,
  "Usuário inativo.": 403,
  "Troca de senha obrigatória.": 403,
  "Usuário não encontrado.": 404,
  "A nova senha deve ser diferente da senha atual.": 409,
  "A nova senha deve ser diferente da senha imediatamente anterior.": 409,
  "A senha deve ter pelo menos 8 caracteres e incluir letra maiúscula, número e caractere especial.":
    400,
};

export const authController = {
  async login(req: Request, res: Response) {
    try {
      const parsedBody = loginSchema.parse(req.body);

      const result = await userService.login(parsedBody.email, parsedBody.password);

      return res.status(200).json(result);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Erro de validação",
          errors: formatZodError(error),
        });
      }

      const { statusCode, body } = handleServiceError(error, authErrorMap, 500);

      return res.status(statusCode).json(body);
    }
  },

  async getProfile(req: Request, res: Response) {
    const user = (req as any).user;

    return res.status(200).json({
      message: "Acesso autorizado",
      user,
      passwordExpired: isPasswordExpired(user.passwordChangedAt),
    });
  },

  async refresh(req: Request, res: Response) {
    try {
      const { refreshToken } = refreshTokenSchema.parse(req.body);
      const session = await userService.refreshSession(refreshToken);

      return res.status(200).json(session);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Erro de validação",
          errors: formatZodError(error),
        });
      }

      const { statusCode, body } = handleServiceError(error, authErrorMap, 500);
      return res.status(statusCode).json(body);
    }
  },

  async logout(req: Request, res: Response) {
    try {
      const { refreshToken } = refreshTokenSchema.parse(req.body);
      const result = await userService.logout(refreshToken);

      return res.status(200).json(result);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Erro de validação",
          errors: formatZodError(error),
        });
      }

      const { statusCode, body } = handleServiceError(error, authErrorMap, 500);
      return res.status(statusCode).json(body);
    }
  },

  async changePassword(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);

      const session = await userService.changeOwnPassword(
        user.id,
        currentPassword,
        newPassword,
      );

      return res.status(200).json(session);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Erro de validação",
          errors: formatZodError(error),
        });
      }

      const { statusCode, body } = handleServiceError(error, authErrorMap, 500);
      return res.status(statusCode).json(body);
    }
  },
};
