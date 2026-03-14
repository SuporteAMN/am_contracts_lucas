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
  "Invalid credentials": 401,
  "Current password is invalid": 401,
  "Invalid refresh token": 401,
  "Refresh token expired": 401,
  "User is inactive": 403,
  "Password change required": 403,
  "User not found": 404,
  "New password must be different from the current password": 409,
  "New password must be different from the immediately previous password": 409,
  "Password must be at least 8 characters long and include an uppercase letter, a number, and a special character":
    400,
};

export const authController = {
  async login(req: Request, res: Response) {
    try {
      const parsedBody = loginSchema.parse(req.body);

      const result = await userService.login(
        parsedBody.email,
        parsedBody.password,
      );

      return res.status(200).json(result);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const { statusCode, body } = handleServiceError(error, authErrorMap, 500);

      return res.status(statusCode).json(body);
    }
  },

  async getProfile(req: Request, res: Response) {
    const user = (req as any).user;

    // The profile endpoint is also used by clients to discover whether the
    // current session is still blocked by password expiration rules.
    return res.status(200).json({
      message: "Access granted",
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
          message: "Validation error",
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
          message: "Validation error",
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
      const { currentPassword, newPassword } = changePasswordSchema.parse(
        req.body,
      );

      const session = await userService.changeOwnPassword(
        user.id,
        currentPassword,
        newPassword,
      );

      return res.status(200).json(session);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const { statusCode, body } = handleServiceError(error, authErrorMap, 500);
      return res.status(statusCode).json(body);
    }
  },
};
