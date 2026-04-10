import { Request, Response } from "express";
import { ZodError } from "zod";
import { userService } from "../User/userService.js";
import {
  changePasswordSchema,
  loginSchema,
  requestPasswordResetSchema,
  resetPasswordSchema,
} from "./authSchemas.js";
import { formatZodError } from "../../utils/formatZodError.js";
import { handleServiceError } from "../../utils/handleServiceError.js";
import { isPasswordExpired } from "../../utils/passwordPolicy.js";
import {
  clearRefreshTokenCookie,
  readRefreshTokenFromRequest,
  setRefreshTokenCookie,
} from "../../utils/authCookie.js";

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
  "Token de recuperação inválido.": 401,
  "Token de recuperação expirado.": 401,
  "Serviço de e-mail não configurado.": 503,
  "Configuracao de e-mail incompleta.": 503,
};

export const authController = {
  async login(req: Request, res: Response) {
    try {
      const parsedBody = loginSchema.parse(req.body);

      const result = await userService.login(parsedBody.email, parsedBody.password);
      setRefreshTokenCookie(res, result.refreshToken);

      return res.status(200).json({
        token: result.token,
        accessToken: result.accessToken,
        mustChangePassword: result.mustChangePassword,
        passwordExpired: result.passwordExpired,
      });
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
      const refreshToken =
        typeof req.body?.refreshToken === "string" && req.body.refreshToken.length > 0
          ? req.body.refreshToken
          : readRefreshTokenFromRequest(req);

      if (!refreshToken) {
        return res.status(400).json({
          message: "Erro de validação",
          errors: [
            {
              field: "refreshToken",
              message: "O refresh token é obrigatório.",
            },
          ],
        });
      }

      const session = await userService.refreshSession(refreshToken);
      setRefreshTokenCookie(res, session.refreshToken);

      return res.status(200).json({
        token: session.token,
        accessToken: session.accessToken,
        mustChangePassword: session.mustChangePassword,
        passwordExpired: session.passwordExpired,
      });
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
      const refreshToken =
        typeof req.body?.refreshToken === "string" && req.body.refreshToken.length > 0
          ? req.body.refreshToken
          : readRefreshTokenFromRequest(req);

      if (!refreshToken) {
        clearRefreshTokenCookie(res);
        return res.status(200).json({
          message: "Logout realizado com sucesso.",
        });
      }

      const result = await userService.logout(refreshToken);
      clearRefreshTokenCookie(res);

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
      setRefreshTokenCookie(res, session.refreshToken);

      return res.status(200).json({
        token: session.token,
        accessToken: session.accessToken,
        mustChangePassword: session.mustChangePassword,
        passwordExpired: session.passwordExpired,
      });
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

  async requestPasswordReset(req: Request, res: Response) {
    try {
      const { email } = requestPasswordResetSchema.parse(req.body);
      const result = await userService.requestPasswordReset(email);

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

  async resetPassword(req: Request, res: Response) {
    try {
      const { token, newPassword } = resetPasswordSchema.parse(req.body);
      const result = await userService.resetPasswordWithToken(token, newPassword);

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
};
